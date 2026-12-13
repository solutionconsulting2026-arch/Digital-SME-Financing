import { CRM_STAGE, syncCrmLead, type CrmDocument } from '../../lib/crm';
import { docFiles } from '../../lib/docFiles';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  FolderCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { api } from '../../lib/api';
import { MALAYSIAN_BANKS } from '../../mocks/fixtures';
import { useDraftStore } from '../../store/draftStore';
import type { UploadedDraftDocument } from '../../types/api';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';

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
  const setStep = useDraftStore((s) => s.setStep);

  const [bank, setBank] = useState('RHB Bank');
  const [fromMonth, setFromMonth] = useState('2026-06');
  const [toMonth, setToMonth] = useState('2026-11');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const docs = draft.documents || [];
  const bankDocs = docs.filter((d) => d.category === 'BANK_STATEMENT');
  const ssmDocs = docs.filter((d) => d.category === 'SSM_DOCS');
  const financialDocs = docs.filter((d) => d.category === 'FINANCIALS');

  const canContinue =
    (bankDocs.length > 0 && ssmDocs.length > 0) || !!draft.deferDocuments;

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

  const handleContinue = async () => {
    if (!canContinue) {
      setUploadError(
        'Please upload your bank statements and SSM documents, or tick "Upload later" below.'
      );
      return;
    }
    setSaving(true);
    setStep('consent');
    await Promise.all([
      api.saveDraft(useDraftStore.getState().draft).catch(() => {}),
      syncCrmLead(CRM_STAGE.PENDING_CONSENT, crmDocuments()),
    ]);
    setSaving(false);
    navigate('/apply/consent');
  };

  return (
    <AppShell
      showStepper
      currentStepIndex={2}
      showSummaryRail
      stickyMobileCta={
        <Button
          fullWidth
          size="lg"
          loading={saving}
          disabled={!canContinue}
          onClick={handleContinue}
        >
          Continue
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      }
    >
      <div className="space-y-6">
        <div className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-22 font-semibold text-ink">Document upload</h1>
              <p className="mt-1 text-14 text-muted">
                Upload your supporting business documents so we can fast-track your credit assessment.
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

        {uploadError && (
          <p role="alert" className="text-14 font-medium text-danger">
            {uploadError}
          </p>
        )}

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/details')}>
            Back
          </Button>
          <Button size="lg" loading={saving} disabled={!canContinue} onClick={handleContinue}>
            Continue
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
