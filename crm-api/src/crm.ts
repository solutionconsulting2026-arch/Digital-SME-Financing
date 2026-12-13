/**
 * CRMNEXT lead proxy (served by the crm-api Vercel service, see src/index.ts).
 *
 * Every call logs in first (POST /oauth2/token) to get a new access token,
 * then calls POST /crmWebApi/saveObject with that token. The browser never
 * sees the CRM credentials or the token.
 *
 * Request body:
 *   { "action": "create", "lead": { "leadName": "...", "lastName": "..." } }
 *   { "action": "update", "leadId": "8389" }
 *
 * Each "update" moves the lead to the next status in the CRM process:
 *   New Lead -> Document Collection Pending -> Pending Consent -> Credit Approval in Progress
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
 *   CRMNEXT_DOC_OBJECT_TYPE  default 6 (Lead) for document uploads
 *
 * Document upload (multipart/form-data to /api/crm/document):
 *   leadId, file  ->  POST {root}/api/v1/document/{objectType}/{leadId}
 *   with relatedobjectid, relatedobjecttype and file.
 */

declare const process: { env: Record<string, string | undefined> };

const env = (key: string, fallback?: string) => process.env[key] || fallback || '';

const ROOT_URL = () =>
  env('CRMNEXT_ROOT_URL', 'https://presales.businessbywire.com/restapimeadg').replace(/\/+$/, '');
const LAYOUT_ID = () => Number(env('CRMNEXT_LAYOUT_ID', '103047'));
const PROCESS_ID = () => Number(env('CRMNEXT_PROCESS_ID', '10000974'));

const TIMEOUT_MS = 20000;

/** Digital journey product (first screen) -> CRMNEXT Lead "Product" lookup value. */
const PRODUCT_MAP: Record<string, string> = {
  TL_ONLINE: 'Term Loan', // Term Loan – SME Online Financing
  WC_LINE: 'Working Capital Loan', // Working Capital Line / Cash Line-i
  TL_BNM: 'Medium/Long-Term Loan', // Term Loan – BNM Fund (up to 84 months)
};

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
    return json({ ok: true, leadId, fileId: first.FileId ?? first.fileId, message: first.Message });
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
      const result = await saveObject(token, [
        {
          ItemId: '0',
          ItemType: 'Lead',
          ProcessMode: 'Create',
          OutputFieldList: ['LeadId', 'ItemId'],
          ObjectData: {
            LayoutID: LAYOUT_ID(),
            ProcessID: PROCESS_ID(),
            LeadName: leadName,
            Rating: env('CRMNEXT_RATING', 'Hot'),
            Product: PRODUCT_MAP[clean(body.lead?.productId, 30)] || env('CRMNEXT_PRODUCT', 'Term Loan'),
            LastName: lastName,
            AssignTo: env('CRMNEXT_ASSIGN_TO', 'Mr. James Thomas'),
          },
        },
      ]);
      const leadId = extractLeadId(result);
      if (!leadId) throw new CrmError('Lead created but no LeadId returned', 502, result);
      return json({ ok: true, leadId, message: result.Message, result: result.Result });
    }

    if (body?.action === 'update') {
      const leadId = clean(body.leadId, 30);
      if (!/^\d+$/.test(leadId)) return json({ ok: false, message: 'Numeric leadId is required' }, 400);

      const token = await login();
      const result = await saveObject(token, [
        {
          ItemId: leadId,
          ItemType: 'Lead',
          ProcessMode: 'Update',
          OutputFieldList: ['LeadId', 'StatusCode'],
          ObjectData: {
            LayoutID: LAYOUT_ID(),
            ProcessID: PROCESS_ID(),
          },
        },
      ]);
      return json({ ok: true, leadId, message: result.Message, result: result.Result });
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
