/**
 * CRMNEXT lead proxy (served by the crm-api Vercel service, see src/index.ts).
 *
 * Every call logs in first (POST /oauth2/token) to get a new access token,
 * then calls POST /crmWebApi/saveObject with that token. The browser never
 * sees the CRM credentials or the token.
 *
 * Request body:
 *   { "action": "create", "lead": { "leadName": "...", "lastName": "..." }, "fields": { ... } }
 *   { "action": "update", "leadId": "8389", "fields": { ... } }
 *
 * "fields" carries the application data; FIELD_MAP below turns each key into its CRM
 * field name. Empty values are left out, so an update never blanks a field.
 *
 * Each "update" moves the lead to the next status in the CRM process:
 *   New Lead -> Pending Consent -> Document Collection Pending -> Credit Approval in Progress
 * (configure the CRM process in this order; the response's Result.StatusCode names the
 * status the lead actually reached).
 *
 * Environment variables (set in Vercel > Project > Settings > Environment Variables):
 *   CRMNEXT_ROOT_URL    default https://presales.businessbywire.com/restapimeadg
 *   CRMNEXT_USER        required
 *   CRMNEXT_PASSWORD    required
 *   CRMNEXT_LAYOUT_ID   default 103047
 *   CRMNEXT_PROCESS_ID  default 10000974
 *   CRMNEXT_PRODUCT     fallback product when the app's product isn't mapped (default "Term Loan")
 *   CRMNEXT_RATING      default "Hot"
 *   CRMNEXT_ASSIGN_TO   default "Mr. James Thomas"
 *   CRMNEXT_LEAD_SOURCE lead source on new leads (default "Website")
 *   CRMNEXT_DOC_OBJECT_TYPE  default 6 (Lead) for document uploads
 *
 * Document upload (multipart/form-data to /api/crm/document):
 *   leadId, file  ->  POST {root}/api/v1/document/{objectType}/{leadId}
 *   with relatedobjectid, relatedobjecttype and file. Returns { ok, fileId }: send that
 *   file ID in a later update (e.g. mykadFileId -> Lea_ex11_19) to map the document to a field.
 */

declare const process: { env: Record<string, string | undefined> };

const env = (key: string, fallback?: string) => process.env[key] || fallback || '';

const ROOT_URL = () =>
  env('CRMNEXT_ROOT_URL', 'https://presales.businessbywire.com/restapimeadg').replace(/\/+$/, '');
const LAYOUT_ID = () => Number(env('CRMNEXT_LAYOUT_ID', '103047'));
const PROCESS_ID = () => Number(env('CRMNEXT_PROCESS_ID', '10000974'));
/** Related Account (CompanyName) every demo lead is linked to: account 00002517, MAJU JAYA ENGINEERING SDN. BHD. */
const ACCOUNT_ID = () => Number(env('CRMNEXT_ACCOUNT_ID', '2517'));

const TIMEOUT_MS = 20000;

/** Digital journey product (first screen) -> CRMNEXT Lead "Product" lookup value. */
const PRODUCT_MAP: Record<string, string> = {
  TL_ONLINE: 'Term Loan', // Term Loan – SME Online Financing
  WC_LINE: 'Working Capital Loan', // Working Capital Line / Cash Line-i
  TL_BNM: 'Medium/Long-Term Loan', // Term Loan – BNM Fund (up to 84 months)
  // SME Property Financing: set CRMNEXT_PRODUCT_PROPERTY once the CRM has a property product.
  PROPERTY: process.env.CRMNEXT_PRODUCT_PROPERTY || 'Medium/Long-Term Loan',
};

/** Application field -> CRMNEXT Lead field (API name). LeadName carries the company name. */
export const FIELD_MAP = {
  brn: 'Lea_ex11_6', // BRN number
  financingPurpose: 'Lea_ex10_200',
  tenureYears: 'Lea_ex10_25',
  amount: 'Amount',
  estimatedInstalment: 'Lea_ex1_10',
  email: ['Email', 'SecondaryEmail'],
  mobile: 'MobilePhone',
  entityType: 'Lea_ex11_43',
  incorporationDate: 'Lea_ex5_35', // Date of incorporation
  msicCode: 'lea_ex11_2',
  address: ['Address', 'Lea_ex4_75'],
  paidUpCapital: 'Lea_ex4_65',
  turnover: ['Lea_ex3_42', 'Lea_ex11_50'], // Yearly revenue turnover (MYR)
  employees: 'Lea_ex2_82', // No. of employees
  directorName: 'Lea_ex7_2',
  mykadNumber: 'Lea_ex9_186',
  ekyc: 'Lea_ex7_81',
  contactNumber: 'Lea_ex3_54',
  secondaryEmail: 'SecondaryEmail', // business owner's email (consent link)
  mykadFileId: 'Lea_ex11_19', // DMS file ID of the uploaded MyKad
  selfieFileId: 'Lea_ex11_22', // DMS file ID of the uploaded selfie
  bankStatementFileId: 'Lea_ex11_28', // DMS file ID of the bank statements
  ssmFileId: 'Lea_ex11_30', // DMS file ID of the SSM documents
  managementAccountsFileId: 'Lea_ex11_31', // DMS file ID of the management account statements
  valuationReportFileId: 'Lea_ex11_57', // DMS file ID of the property valuation report (third-party; defaulted on document updates)
  industry: 'Industry',
  leadSource: 'LeadSource',
  businessSector: 'Lea_ex11_44', // Business Sector (MSIC section)
  subIndustry: 'Lea_ex11_45', // Sub-Business Industry (MSIC description)
  financialYear: 'Lea_ex11_48',
  totalAssets: 'Lea_ex11_49', // Total company assets (MYR)
  city: 'City',
  state: 'State',
  country: 'Country',
  zipCode: 'ZipCode',
  interestRate: 'Lea_ex9_152',
} as const;

/** The CRM field(s) a key is written to; a key can feed more than one field. */
const targets = (f: string | readonly string[]): readonly string[] => (typeof f === 'string' ? [f] : f);
/** First (main) CRM field of a key, for error matching. */
const main = (k: FieldKey) => targets(FIELD_MAP[k])[0];

type FieldKey = keyof typeof FIELD_MAP;

/** CRM phone fields hold at most 12 characters: send digits only, e.g. "+60 12-345 6789" -> "60123456789". */
const PHONE_FIELDS = new Set<string>([main('mobile'), main('contactNumber')]);
function phone(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits.length > 12 ? digits.slice(-12) : digits;
}

/** Keeps known keys with a non-empty value and renames them to CRM field names. */
function mapFields(input: unknown): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!input || typeof input !== 'object') return out;
  for (const [key, fields] of Object.entries(FIELD_MAP) as [FieldKey, string | readonly string[]][]) {
    const value = (input as Record<string, unknown>)[key];
    for (const crmField of targets(fields)) {
      if (typeof value === 'number' && Number.isFinite(value)) out[crmField] = value;
      else if (typeof value === 'string' && value.trim()) {
        const v = PHONE_FIELDS.has(crmField) ? phone(value) : value.trim().slice(0, 500);
        if (v) out[crmField] = v;
      }
    }
  }
  return out;
}

/** CRM screen labels, as they appear in its validation messages, for each mapped field. */
const FIELD_LABELS: [RegExp, string | readonly string[]][] = [
  [/contact number/i, FIELD_MAP.contactNumber],
  [/mobile/i, FIELD_MAP.mobile],
  [/secondary/i, FIELD_MAP.secondaryEmail],
  [/selfie/i, FIELD_MAP.selfieFileId],
  [/bank statement/i, FIELD_MAP.bankStatementFileId],
  [/ssm/i, FIELD_MAP.ssmFileId],
  [/management account/i, FIELD_MAP.managementAccountsFileId],
  [/valuation/i, FIELD_MAP.valuationReportFileId],
  [/mykad.*(upload|document|copy|file|image)|(upload|document|copy|file|image).*mykad/i, FIELD_MAP.mykadFileId],
  [/e-?mail/i, 'Email'],
  [/brn/i, FIELD_MAP.brn],
  [/lead ?source/i, FIELD_MAP.leadSource],
  [/sub.?business|sub.?industry/i, FIELD_MAP.subIndustry],
  [/business sector|sector/i, FIELD_MAP.businessSector],
  [/industry/i, FIELD_MAP.industry],
  [/financial year/i, FIELD_MAP.financialYear],
  [/total (company )?assets|assets/i, FIELD_MAP.totalAssets],
  [/interest/i, FIELD_MAP.interestRate],
  [/zip|post ?code/i, FIELD_MAP.zipCode],
  [/country/i, FIELD_MAP.country],
  [/\bstate\b/i, FIELD_MAP.state],
  [/\bcity\b/i, FIELD_MAP.city],
  [/company|account/i, 'CompanyName'],
  [/financing purpose|purpose/i, FIELD_MAP.financingPurpose],
  [/tenure/i, FIELD_MAP.tenureYears],
  [/instal?ment/i, FIELD_MAP.estimatedInstalment],
  [/financing amount|\bamount\b/i, FIELD_MAP.amount],
  [/entity/i, FIELD_MAP.entityType],
  [/incorporation/i, FIELD_MAP.incorporationDate],
  [/msic/i, FIELD_MAP.msicCode],
  [/address/i, FIELD_MAP.address],
  [/paid.?up|capital/i, FIELD_MAP.paidUpCapital],
  [/revenue|turnover/i, FIELD_MAP.turnover],
  [/employee/i, FIELD_MAP.employees],
  [/director/i, FIELD_MAP.directorName],
  [/mykad|ic number|nric/i, FIELD_MAP.mykadNumber],
  [/ekyc|e-kyc/i, FIELD_MAP.ekyc],
];

/** The mapped fields a CRM rejection message names, if they are ones we sent. */
function fieldInError(message: string, fields: Record<string, unknown>): string[] {
  for (const [re, f] of FIELD_LABELS) {
    const sent = targets(f).filter((x) => x in fields);
    if (re.test(message) && sent.length) return sent;
  }
  if (/date/i.test(message) && main('incorporationDate') in fields) return [main('incorporationDate')];
  return [];
}

/**
 * Sends the object with the mapped fields. When the CRM rejects one field, only that field is
 * dropped and the rest are sent again, so one bad value never empties the whole lead. If the
 * message names no field we sent, the lead is still saved without the mapped fields.
 */
async function saveWithFields(
  token: string,
  build: (extra: Record<string, string | number>) => unknown,
  fields: Record<string, string | number>
): Promise<{ result: SaveObjectResult; fieldsSaved: boolean; fieldsError?: string }> {
  let current = { ...fields };
  const errors: string[] = [];
  for (let attempt = 0; attempt < 12 && Object.keys(current).length > 0; attempt++) {
    try {
      const result = await saveObject(token, [build(current)]);
      return { result, fieldsSaved: true, fieldsError: errors.length ? errors.join(' | ') : undefined };
    } catch (err) {
      const message = (err instanceof Error ? err.message : String(err)).trim();
      const bad = fieldInError(message, current);
      console.warn('[crm] rejected with mapped fields:', message, bad.length ? `-> dropping ${bad.join(', ')}` : '-> dropping all');
      errors.push(bad.length ? `${bad.join(', ')} not saved: ${message}` : message);
      if (!bad.length) break;
      for (const f of bad) delete current[f];
    }
  }
  const result = await saveObject(token, [build({})]);
  return { result, fieldsSaved: false, fieldsError: errors.join(' | ') };
}

type SaveObjectResult = {
  ObjectKey?: string | number;
  Result?: Record<string, unknown>;
  IsSuccess?: boolean | string;
  isSuccess?: boolean | string;
  Message?: string;
};

class CrmError extends Error {
  status: number;
  detail?: unknown;
  constructor(message: string, status = 502, detail?: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function readJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function login(): Promise<string> {
  const userName = env('CRMNEXT_USER');
  const password = env('CRMNEXT_PASSWORD');
  if (!userName || !password) {
    throw new CrmError('CRMNEXT_USER / CRMNEXT_PASSWORD are not configured', 500);
  }

  const res = await fetch(`${ROOT_URL()}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userName, password }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await readJson(res);
  const token = typeof data === 'object' && data ? data.access_token : undefined;
  console.log('[crm] login', res.status, token ? 'token received' : JSON.stringify(data));
  if (!res.ok || !token) {
    throw new CrmError(`CRM login failed (HTTP ${res.status})`, 502, data);
  }
  return token as string;
}

async function saveObject(token: string, payload: unknown[]): Promise<SaveObjectResult> {
  console.log('[crm] saveObject request', JSON.stringify(payload));
  const res = await fetch(`${ROOT_URL()}/crmWebApi/saveObject`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await readJson(res);
  console.log('[crm] saveObject response', res.status, JSON.stringify(data));

  const first: SaveObjectResult | undefined = Array.isArray(data) ? data[0] : data;
  const ok = first && String(first.IsSuccess ?? first.isSuccess).toLowerCase() === 'true';
  if (!res.ok || !ok) {
    throw new CrmError(first?.Message || `saveObject failed (HTTP ${res.status})`, 502, data);
  }
  return first!;
}

function extractLeadId(result: SaveObjectResult): string | undefined {
  const fromResult = result.Result?.LeadId ?? result.Result?.LeadID ?? result.Result?.ItemId;
  const value = Array.isArray(fromResult) ? fromResult[0] : fromResult;
  const id = value ?? result.ObjectKey;
  return id !== undefined && id !== null && String(id) !== '' ? String(id) : undefined;
}

function clean(value: unknown, max = 100) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

/**
 * The DMS file ID in a document upload response. The CRM names it FileId, but it may sit
 * under Result / Data or come as an array; the first numeric ID found is used.
 */
function findFileId(data: unknown, depth = 0): number | string | undefined {
  if (!data || typeof data !== 'object' || depth > 4) return undefined;
  if (Array.isArray(data)) {
    for (const item of data) {
      const id = findFileId(item, depth + 1);
      if (id !== undefined) return id;
    }
    return undefined;
  }
  const entries = Object.entries(data as Record<string, unknown>);
  const asId = (v: unknown) => {
    const one = Array.isArray(v) ? v[0] : v;
    if (typeof one === 'number' && Number.isFinite(one) && one > 0) return one;
    if (typeof one === 'string' && /^\d+$/.test(one.trim())) return Number(one.trim());
    return undefined;
  };
  for (const re of [/^file_?id$/i, /^(document|doc|dms|attachment)_?id$/i, /^id$/i]) {
    for (const [k, v] of entries) if (re.test(k) && asId(v) !== undefined) return asId(v);
  }
  for (const [, v] of entries) {
    const id = findFileId(v, depth + 1);
    if (id !== undefined) return id;
  }
  return undefined;
}

const MAX_DOC_BYTES = 4 * 1024 * 1024;

export async function handleDocument(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, message: 'Expected multipart/form-data' }, 400);
  }
  const leadId = clean(form.get('leadId'), 30);
  const file = form.get('file');
  if (!/^\d+$/.test(leadId)) return json({ ok: false, message: 'Numeric leadId is required' }, 400);
  if (!(file instanceof Blob) || file.size === 0) {
    return json({ ok: false, message: 'file is required' }, 400);
  }
  if (file.size > MAX_DOC_BYTES) return json({ ok: false, message: 'File is larger than 4 MB' }, 413);

  const fileName = clean((file as File).name, 120) || 'document.jpg';
  const objectType = env('CRMNEXT_DOC_OBJECT_TYPE', '6');

  try {
    const token = await login();
    const body = new FormData();
    body.append('relatedobjectid', leadId);
    body.append('file', file, fileName);
    body.append('relatedobjecttype', objectType);

    const url = `${ROOT_URL()}/api/v1/document/${encodeURIComponent(objectType)}/${leadId}`;
    console.log('[crm] document upload', url, fileName, file.size, 'bytes');
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await readJson(res);
    console.log('[crm] document response', res.status, JSON.stringify(data));

    const first = Array.isArray(data) ? data[0] : data;
    const ok = first && String(first.IsSuccess ?? first.isSuccess).toLowerCase() === 'true';
    if (!res.ok || !ok) {
      throw new CrmError(first?.Message || `Document upload failed (HTTP ${res.status})`, 502, data);
    }
    const fileId = findFileId(first);
    if (!fileId) console.warn('[crm] document uploaded but no file ID found in the response');
    return json({ ok: true, leadId, fileId, message: first.Message });
  } catch (err) {
    const status = err instanceof CrmError ? err.status : 502;
    const message = err instanceof Error ? err.message : 'Document upload failed';
    console.error('[crm] document error', message, err instanceof CrmError ? JSON.stringify(err.detail) : '');
    return json({ ok: false, message, detail: err instanceof CrmError ? err.detail : undefined }, status);
  }
}

/** Login only: confirms credentials and connectivity without writing any data. */
export async function handleHealth() {
  try {
    await login();
    return json({ ok: true, login: 'ok', root: ROOT_URL() });
  } catch (err) {
    const status = err instanceof CrmError ? err.status : 502;
    return json({ ok: false, login: 'failed', message: err instanceof Error ? err.message : String(err) }, status);
  }
}

/** Document file-ID fields the document upload link sends in its update. */
const DOCUMENT_FIELDS = [main('bankStatementFileId'), main('ssmFileId'), main('managementAccountsFileId')];

/**
 * The property valuation report comes from the third-party valuer, not the customer.
 * Whenever a document upload maps its files to the lead, the valuation report field is
 * set to the valuation report's DMS file ID (CRMNEXT_VALUATION_FILE_ID, default 3235)
 * unless the update already carries one.
 */
function withDefaultValuationReport(fields: Record<string, string | number>) {
  const field = main('valuationReportFileId');
  if (field in fields || !DOCUMENT_FIELDS.some((f) => f in fields)) return fields;
  const raw = env('CRMNEXT_VALUATION_FILE_ID', '3235').trim();
  const id = /^\d+$/.test(raw) ? Number(raw) : raw;
  return id === '' ? fields : { ...fields, [field]: id };
}

export async function handleLead(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, message: 'Invalid JSON body' }, 400);
  }

  try {
    if (body?.action === 'create') {
      const leadName = clean(body.lead?.leadName);
      const lastName = clean(body.lead?.lastName) || leadName;
      if (!leadName) return json({ ok: false, message: 'lead.leadName is required' }, 400);

      const token = await login();
      const productName =
        PRODUCT_MAP[clean(body.lead?.productId, 30)] || env('CRMNEXT_PRODUCT', 'Term Loan');
      const { result, fieldsSaved, fieldsError } = await saveWithFields(
        token,
        (extra) => ({
          ItemId: '0',
          ItemType: 'Lead',
          ProcessMode: 'Create',
          OutputFieldList: ['LeadId', 'ItemId'],
          ObjectData: {
            LayoutID: LAYOUT_ID(),
            ProcessID: PROCESS_ID(),
            ...extra,
            LeadName: leadName,
            Rating: env('CRMNEXT_RATING', 'Hot'),
            Product: productName,
            LastName: lastName,
            AssignTo: env('CRMNEXT_ASSIGN_TO', 'Mr. James Thomas'),
          },
        }),
        { CompanyName: ACCOUNT_ID(), LeadSource: env('CRMNEXT_LEAD_SOURCE', 'Website'), ...mapFields(body.fields) }
      );
      const leadId = extractLeadId(result);
      if (!leadId) throw new CrmError('Lead created but no LeadId returned', 502, result);
      return json({ ok: true, leadId, fieldsSaved, fieldsError, message: result.Message, result: result.Result });
    }

    if (body?.action === 'update') {
      const leadId = clean(body.leadId, 30);
      if (!/^\d+$/.test(leadId)) return json({ ok: false, message: 'Numeric leadId is required' }, 400);

      const token = await login();
      const { result, fieldsSaved, fieldsError } = await saveWithFields(
        token,
        (extra) => ({
          ItemId: leadId,
          ItemType: 'Lead',
          ProcessMode: 'Update',
          OutputFieldList: ['LeadId', 'StatusCode'],
          ObjectData: { LayoutID: LAYOUT_ID(), ProcessID: PROCESS_ID(), ...extra },
        }),
        withDefaultValuationReport(mapFields(body.fields))
      );
      return json({ ok: true, leadId, fieldsSaved, fieldsError, message: result.Message, result: result.Result });
    }

    return json({ ok: false, message: 'action must be "create" or "update"' }, 400);
  } catch (err) {
    const status = err instanceof CrmError ? err.status : 502;
    const message = err instanceof Error ? err.message : 'CRM call failed';
    console.error('[crm] error', message, err instanceof CrmError ? JSON.stringify(err.detail) : '');
    return json(
      { ok: false, message, detail: err instanceof CrmError ? err.detail : undefined },
      status
    );
  }
}
