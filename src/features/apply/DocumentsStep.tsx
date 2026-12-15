import { CRM_STAGE, consentRequired, syncCrmLead, type CrmDocument } from '../../lib/crm';
import { docFiles } from '../../lib/docFiles';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ReceiptText,
  ShieldCheck,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api, ApiClientError } from '../../lib/api';
import { scorecardFor } from '../../lib/finance';
import { formatDisplayDate, formatRM, maskNRIC } from '../../lib/format';
import { theme } from '../../theme';
import { PreferredBranch } from './PreferredBranch';
import { MALAYSIAN_BANKS } from '../../mocks/fixtures';
import { useDraftStore } from '../../store/draftStore';
import type { UploadedDraftDocument } from '../../types/api';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';

const DECLARATIONS = [
  {
    key: 'declaration',
    title: 'Declaration of truth & authority',
    text: 'I declare that I am authorised to apply on behalf of the business, that all information and documents provided are true, accurate and complete, and that the business is not wound up or subject to insolvency proceedings.',
  },
  {
    key: 'pds',
    title: 'I have read and understood the Product Disclosure Sheet',
    text: 'The Product Disclosure Sheet sets out the profit/interest rate, fees and charges, and my obligations for this facility.',
  },
  {
    key: 'tnc',
    title: 'I agree to the Terms & Conditions',
    text: 'The Terms & Conditions of RHB SME Online Financing apply to this application and, if approved, to the facility.',
  },
] as const;

const TIN_PATTERN = /^[A-Z]{1,2}\d{8,11}$/i;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentsStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const addDraftDocument = useDraftStore((s) => s.addDraftDocument);
  const removeDraftDocumentInStore = useDraftStore((s) => s.removeDraftDocument);
  const removeDraftDocument = (id: string) => {
    docFiles.delete(id);
    removeDraftDocumentInStore(id);
  };
  const setDeferDocuments = useDraftStore((s) => s.setDeferDocuments);
  const updateConsents = useDraftStore((s) => s.updateConsents);
  const setEinvoice = useDraftStore((s) => s.setEinvoice);
  const markSubmitted = useDraftStore((s) => s.markSubmitted);

  const [bank, setBank] = useState('RHB Bank');
  const [fromMonth, setFromMonth] = useState('2026-06');
  const [toMonth, setToMonth] = useState('2026-11');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);

  const applicantId = draft.contactDirectorId || draft.directors[0]?.id;
  const productName = theme.products[draft.productId].defaultName;
  const einvoice = draft.einvoice || {};
  const tinOk = TIN_PATTERN.test((einvoice.tin || '').trim());
  const einvoiceOk = !!einvoice.registered && tinOk;
  const declared = !!(draft.consents.declaration && draft.consents.pds && draft.consents.tnc);

  const docs = draft.documents || [];
  const bankDocs = docs.filter((d) => d.category === 'BANK_STATEMENT');
  const ssmDocs = docs.filter((d) => d.category === 'SSM_DOCS');
  const financialDocs = docs.filter((d) => d.category === 'FINANCIALS');

  const docsReady = (bankDocs.length > 0 && ssmDocs.length > 0) || !!draft.deferDocuments;
  const canSubmit = docsReady && einvoiceOk && declared;

  const handleFilePick = (
    category: UploadedDraftDocument['category'],
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    setUploadError(null);

    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        setUploadError(`"${file.name}" exceeds the 10 MB file size limit.`);
        return;
      }
      const id = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      docFiles.set(id, file);
      addDraftDocument({
        id,
        category,
        fileName: file.name,
        sizeBytes: file.size,
        ...(category === 'BANK_STATEMENT' ? { bank, fromMonth, toMonth } : {}),
        uploadedAt: new Date().toISOString(),
      });
    }
  };

  const handleUseSampleDocuments = () => {
    setUploadError(null);
    if (bankDocs.length === 0) {
      addDraftDocument({
        id: `doc-bs-${Date.now()}`,
        category: 'BANK_STATEMENT',
        fileName: 'RHB_Operating_Account_Jun_Nov_2026.pdf',
        sizeBytes: 428500,
        bank,
        fromMonth,
        toMonth,
        uploadedAt: new Date().toISOString(),
      });
    }
    if (!draft.einvoice?.tin) setEinvoice({ registered: 'YES', tin: 'C25174510090' });
    if (ssmDocs.length === 0) {
      addDraftDocument({
        id: `doc-ssm-${Date.now()}`,
        category: 'SSM_DOCS',
        fileName: 'SSM_Company_Profile_Section14_58.pdf',
        sizeBytes: 312000,
        uploadedAt: new Date().toISOString(),
      });
    }
  };

  /** Files picked on this step, to attach to the CRM lead (sample docs have no file). */
  const crmDocuments = (): CrmDocument[] =>
    (useDraftStore.getState().draft.documents || []).flatMap((d) => {
      const file = docFiles.get(d.id);
      return file ? [{ key: d.id, fileName: d.fileName, blob: file }] : [];
    });

  const handleSubmit = async () => {
    if (!docsReady) {
      setUploadError('Please upload your bank statements and SSM documents, or tick "Upload later".');
      return;
    }
    if (!einvoiceOk) {
      setUploadError('Please answer the e-Invoice question and enter a valid Tax Identification Number (TIN).');
      return;
    }
    if (!declared) {
      setUploadError('Please accept the declaration, Product Disclosure Sheet and Terms & Conditions.');
      return;
    }
    setUploadError(null);
    setSubmitting(true);
    try {
      const current = useDraftStore.getState().draft;
      const res = await api.submitApplication({ ...current, scorecard: scorecardFor(current.financing.amount) });
      await syncCrmLead(CRM_STAGE.CREDIT_APPROVAL, crmDocuments());
      markSubmitted(res.ref, res.assignedRm);
      navigate(`/apply/done/${res.ref}`);
    } catch (err) {
      setUploadError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to submit your application right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      showStepper
      currentStepIndex={3}
      showSummaryRail
      stickyMobileCta={
        <Button fullWidth size="lg" loading={submitting} disabled={!canSubmit} onClick={handleSubmit}>
          Submit application
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-22 font-semibold text-ink">Documents &amp; submit</h1>
              <p className="mt-1 text-14 text-muted">
                All business owners have consented. Upload your supporting documents, confirm the declaration and
                submit for credit assessment.
              </p>
            </div>
            {import.meta.env.VITE_DEMO_MODE === 'true' && (
              <Button variant="secondary" size="sm" onClick={handleUseSampleDocuments}>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Use sample documents
              </Button>
            )}
          </div>
        </div>

        {/* 1. Business Bank Statements */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-start gap-2.5">
              <FileSpreadsheet className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-ink">
                  6 months business bank statements
                </h2>
                <p className="text-12 text-muted mt-0.5">
                  Latest 6 consecutive months of your primary operating account (PDF, max 10 MB).
                </p>
              </div>
            </div>
            <Badge tone={bankDocs.length > 0 ? 'success' : 'warning'}>
              {bankDocs.length > 0 ? `${bankDocs.length} uploaded` : 'Required'}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="doc-bank" label="Bank">
              <select
                id="doc-bank"
                value={bank}
                onChange={(e) => setBank(e.target.value)}
                className={inputBaseClass}
              >
                {MALAYSIAN_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="doc-from" label="From month">
              <input
                id="doc-from"
                type="month"
                value={fromMonth}
                onChange={(e) => setFromMonth(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field id="doc-to" label="To month">
              <input
                id="doc-to"
                type="month"
                value={toMonth}
                onChange={(e) => setToMonth(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
          </div>

          <DocumentDropInput
            id="upload-bank-statements"
            accept="application/pdf,.pdf"
            label="Upload bank statement PDF(s)"
            onFiles={(files) => handleFilePick('BANK_STATEMENT', files)}
          />

          <UploadedDocList items={bankDocs} onRemove={removeDraftDocument} />
        </section>

        {/* 2. SSM Company Documents */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-start gap-2.5">
              <FolderCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-ink">
                  SSM registration documents
                </h2>
                <p className="text-12 text-muted mt-0.5">
                  SSM Corporate Profile / Section 14, 17, 58 or Forms 9, 24 &amp; 49 (PDF or image).
                </p>
              </div>
            </div>
            <Badge tone={ssmDocs.length > 0 ? 'success' : 'warning'}>
              {ssmDocs.length > 0 ? `${ssmDocs.length} uploaded` : 'Required'}
            </Badge>
          </div>

          <DocumentDropInput
            id="upload-ssm-docs"
            accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png"
            label="Upload SSM document(s)"
            onFiles={(files) => handleFilePick('SSM_DOCS', files)}
          />

          <UploadedDocList items={ssmDocs} onRemove={removeDraftDocument} />
        </section>

        {/* 3. Management Accounts / Financial Statements (Optional) */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-start gap-2.5">
              <FileText className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-ink">
                  Latest financial / management accounts
                </h2>
                <p className="text-12 text-muted mt-0.5">
                  Optional — audited accounts or latest FY management accounts if available.
                </p>
              </div>
            </div>
            <Badge tone={financialDocs.length > 0 ? 'success' : 'neutral'}>
              {financialDocs.length > 0 ? `${financialDocs.length} uploaded` : 'Optional'}
            </Badge>
          </div>

          <DocumentDropInput
            id="upload-financials"
            accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png"
            label="Upload financial accounts (optional)"
            onFiles={(files) => handleFilePick('FINANCIALS', files)}
          />

          <UploadedDocList items={financialDocs} onRemove={removeDraftDocument} />
        </section>

        {/* Defer Option */}
        <div className="rounded-card border border-line bg-surface p-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={!!draft.deferDocuments}
              onChange={(e) => setDeferDocuments(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
            />
            <span className="text-14 text-ink">
              I don&apos;t have all documents handy right now — I&apos;ll upload them later in my application tracker.
            </span>
          </label>
        </div>

        {/* e-Invoice & TIN */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-start gap-2.5">
              <ReceiptText className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-ink">e-Invoice &amp; tax identification</h2>
                <p className="text-12 text-muted mt-0.5">
                  Required by LHDN for business financing. Your TIN is on your MyTax profile.
                </p>
              </div>
            </div>
            <Badge tone={einvoiceOk ? 'success' : 'warning'}>{einvoiceOk ? 'Complete' : 'Required'}</Badge>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-14 font-medium text-ink">
              Is the business registered for e-Invoice (MyInvois)?
            </legend>
            <div className="flex gap-3">
              {(['YES', 'NO'] as const).map((v) => (
                <label
                  key={v}
                  className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-4 cursor-pointer text-14 ${
                    einvoice.registered === v ? 'border-primary bg-primary/5 text-primary' : 'border-line text-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="einvoice-registered"
                    value={v}
                    checked={einvoice.registered === v}
                    onChange={() => setEinvoice({ registered: v })}
                    className="h-4 w-4 text-primary focus:ring-primary"
                  />
                  {v === 'YES' ? 'Yes' : 'Not yet'}
                </label>
              ))}
            </div>
          </fieldset>
          <Field
            id="tin"
            label="Tax Identification Number (TIN)"
            hint="For a company, C followed by 10 to 11 digits, e.g. C2517451009"
            error={einvoice.tin && !tinOk ? 'Enter a valid TIN, e.g. C2517451009.' : undefined}
          >
            <input
              id="tin"
              value={einvoice.tin || ''}
              onChange={(e) => setEinvoice({ tin: e.target.value.toUpperCase().replace(/\s/g, '') })}
              className={`${inputBaseClass} max-w-xs uppercase tabular-nums`}
              placeholder="C2517451009"
            />
          </Field>
        </section>

        {/* Review */}
        {/* Summary Accordion of Steps 1-2 */}
        <section className="rounded-card border border-line bg-surface overflow-hidden">
          <button
            type="button"
            aria-expanded={summaryOpen}
            onClick={() => setSummaryOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-bg/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            <div>
              <h2 className="text-16 font-semibold text-ink">Review your application</h2>
              <p className="text-12 text-muted mt-0.5">
                Check the details below before you accept the declaration and submit.
              </p>
            </div>
            {summaryOpen ? (
              <ChevronUp className="h-5 w-5 text-muted shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-5 w-5 text-muted shrink-0" aria-hidden="true" />
            )}
          </button>

          {summaryOpen && (
            <div className="border-t border-line px-5 py-4 space-y-5 text-14">
              {/* Step 1 Summary */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink">1. Business verification</h2>
                  <Link
                    to="/apply/business"
                    className="text-12 font-medium text-primary hover:underline"
                  >
                    Edit
                  </Link>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-xl bg-bg p-3.5 text-14">
                  <div>
                    <span className="text-12 text-muted block">BRN</span>
                    <span className="font-medium tabular-nums">{draft.business.brn}</span>
                  </div>
                  <div>
                    <span className="text-12 text-muted block">Incorporation date</span>
                    <span className="font-medium tabular-nums">
                      {formatDisplayDate(draft.business.incorporationDate)}
                    </span>
                  </div>
                  <div>
                    <span className="text-12 text-muted block">Mobile</span>
                    <span className="font-medium tabular-nums">{draft.business.mobile}</span>
                  </div>
                  <div>
                    <span className="text-12 text-muted block">Email</span>
                    <span className="font-medium break-all">{draft.business.email}</span>
                  </div>
                </div>
              </div>

              {/* Step 2 Summary */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink">2. Company, directors &amp; financing</h2>
                  <Link
                    to="/apply/details"
                    className="text-12 font-medium text-primary hover:underline"
                  >
                    Edit
                  </Link>
                </div>
                <div className="rounded-xl bg-bg p-3.5 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="text-12 text-muted block">Company</span>
                      <span className="font-medium text-ink">{draft.company.name}</span>
                    </div>
                    <div>
                      <span className="text-12 text-muted block">Facility</span>
                      <span className="font-medium text-ink">{productName}</span>
                    </div>
                    <div>
                      <span className="text-12 text-muted block">Amount &amp; tenure</span>
                      <span className="font-semibold text-primary tabular-nums">
                        {formatRM(draft.financing.amount)} · {draft.financing.tenureMonths} months
                      </span>
                    </div>
                    <div>
                      <span className="text-12 text-muted block">Purpose</span>
                      <span className="font-medium text-ink">
                        {draft.financing.purpose === 'Other'
                          ? draft.financing.purposeOther
                          : draft.financing.purpose}
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-line pt-2.5">
                    <span className="text-12 text-muted block mb-1">
                      Directors ({draft.directors.length})
                    </span>
                    <ul className="space-y-1 text-12">
                      {draft.directors.map((d) => (
                        <li key={d.id} className="flex justify-between gap-2">
                          <span className="font-medium text-ink">
                            {d.name}{' '}
                            {draft.contactDirectorId === d.id && (
                              <span className="text-primary">(Contact)</span>
                            )}
                          </span>
                          <span className="text-muted tabular-nums">
                            {maskNRIC(d.nric)} · {d.sharePct}%
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Step 3 Summary */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-ink">3. Business owner consent</h2>
                  <Link
                    to="/apply/consent"
                    className="text-12 font-medium text-primary hover:underline"
                  >
                    View
                  </Link>
                </div>
                <ul className="rounded-xl bg-bg p-3.5 space-y-1 text-12">
                  {draft.directors.map((d) => {
                    const st = draft.directorConsents?.[d.id]?.status;
                    const label =
                      st === 'CONSENTED'
                        ? 'Consented'
                        : st === 'MANUAL'
                          ? 'Manual consent'
                          : consentRequired(d, applicantId)
                            ? 'Pending'
                            : 'Not required (<25%)';
                    return (
                      <li key={d.id} className="flex justify-between gap-2">
                        <span className="font-medium text-ink">{d.name}</span>
                        <span
                          className={
                            st === 'CONSENTED' || st === 'MANUAL' ? 'text-success' : 'text-muted'
                          }
                        >
                          {label}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </section>


        {/* Declaration */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-16 font-semibold text-ink">Declaration</h2>
          </div>
          <div className="space-y-3">
            {DECLARATIONS.map((item) => (
              <label
                key={item.key}
                htmlFor={`decl-${item.key}`}
                className="flex items-start gap-3 rounded-xl border border-line bg-bg/40 p-4 cursor-pointer"
              >
                <input
                  id={`decl-${item.key}`}
                  type="checkbox"
                  checked={!!draft.consents[item.key]}
                  onChange={(e) => updateConsents({ [item.key]: e.target.checked })}
                  className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
                />
                <span>
                  <span className="text-14 font-semibold text-ink">
                    {item.title}
                    <span className="text-danger ml-1" aria-hidden="true">
                      *
                    </span>
                  </span>
                  <span className="block mt-0.5 text-12 text-muted">{item.text}</span>
                </span>
              </label>
            ))}
            <label
              htmlFor="decl-marketing"
              className="flex items-start gap-3 rounded-xl border border-line bg-bg/40 p-4 cursor-pointer"
            >
              <input
                id="decl-marketing"
                type="checkbox"
                checked={draft.consents.marketing}
                onChange={(e) => updateConsents({ marketing: e.target.checked })}
                className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
              />
              <span>
                <span className="text-14 font-semibold text-ink">Marketing communications (optional)</span>
                <span className="block mt-0.5 text-12 text-muted">
                  I agree to receive updates on RHB SME banking solutions, privileges and events.
                </span>
              </span>
            </label>
          </div>
        </section>

        <PreferredBranch />

        {uploadError && (
          <p role="alert" className="text-14 font-medium text-danger">
            {uploadError}
          </p>
        )}

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/consent')}>
            Back
          </Button>
          <Button size="lg" loading={submitting} disabled={!canSubmit} onClick={handleSubmit}>
            Submit application
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

function DocumentDropInput({
  id,
  accept,
  label,
  onFiles,
}: {
  id: string;
  accept: string;
  label: string;
  onFiles: (files: FileList | null) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-bg/60 p-4 text-center cursor-pointer hover:border-primary transition-colors"
    >
      <UploadCloud className="h-6 w-6 text-primary" aria-hidden="true" />
      <span className="mt-1.5 text-14 font-medium text-primary underline underline-offset-2">
        {label}
      </span>
      <span className="mt-0.5 text-12 text-muted">PDF, JPG or PNG · max 10 MB</span>
      <input
        id={id}
        type="file"
        accept={accept}
        multiple
        className="sr-only"
        onChange={(e) => {
          onFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}

function UploadedDocList({
  items,
  onRemove,
}: {
  items: UploadedDraftDocument[];
  onRemove: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((doc) => (
        <li
          key={doc.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/50 px-3.5 py-2.5"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-14 font-medium text-ink">{doc.fileName}</p>
              <p className="text-12 text-muted">
                {formatFileSize(doc.sizeBytes)}
                {doc.bank ? ` · ${doc.bank} (${doc.fromMonth} to ${doc.toMonth})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRemove(doc.id)}
            aria-label={`Remove ${doc.fileName}`}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-muted hover:text-danger"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
