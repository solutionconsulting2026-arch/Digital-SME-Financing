import { CRM_STAGE, syncCrmLead, type CrmDocument } from '../../lib/crm';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { theme } from '../../theme';
import { api, ApiClientError } from '../../lib/api';
import { scorecardFor } from '../../lib/finance';
import { formatDisplayDate, formatRM, maskNRIC } from '../../lib/format';
import { RHB_BRANCHES } from '../../mocks/fixtures';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';

interface ConsentItemConfig {
  key: 'credit' | 'pdpa' | 'declaration' | 'marketing';
  title: string;
  required: boolean;
  summary: string;
  fullText: string;
}

const CONSENT_ITEMS: ConsentItemConfig[] = [
  {
    key: 'credit',
    title: 'Credit checks (CTOS & CCRIS)',
    required: true,
    summary:
      'I authorise RHB Bank to conduct credit bureau checks on the company and its directors/shareholders.',
    fullText:
      'I/We hereby irrevocably authorise RHB Bank Berhad / RHB Islamic Bank Berhad to obtain, verify, and disclose credit information relating to the applicant company, its directors, shareholders, and guarantors from CTOS Data Systems Sdn Bhd, Bank Negara Malaysia CCRIS, RAM Credit Information, and any relevant statutory registries for the purpose of evaluating this financing application.',
  },
  {
    key: 'pdpa',
    title: 'Privacy notice (PDPA 2010)',
    required: true,
    summary:
      'I have read and agree to the RHB Group Personal Data Protection Notice.',
    fullText:
      'In accordance with the Personal Data Protection Act 2010 (PDPA), I/we acknowledge that personal data provided in this application will be processed by RHB Banking Group for application assessment, regulatory compliance, fraud prevention, and ongoing account administration.',
  },
  {
    key: 'declaration',
    title: 'Declaration of truth & authority',
    required: true,
    summary:
      'I declare that all information provided is true and I am authorised to apply on behalf of the business.',
    fullText:
      'I declare that I am an authorised director/representative of the applicant business, that all statements and particulars submitted are true, accurate, and complete to the best of my knowledge, and that the business is not currently wound up or subject to insolvency proceedings.',
  },
  {
    key: 'marketing',
    title: 'Marketing communications (Optional)',
    required: false,
    summary:
      'I agree to receive updates on RHB SME banking solutions, privileges, and events.',
    fullText:
      'You may occasionally receive tailored business banking promotions, cash management insights, and SME event invitations from RHB Banking Group via email or SMS. You can opt out at any time.',
  },
];

export function ConsentStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const updateConsents = useDraftStore((s) => s.updateConsents);
  const setDirectorMyKad = useDraftStore((s) => s.setDirectorMyKad);
  const setPreferredBranchId = useDraftStore((s) => s.setPreferredBranchId);
  const markSubmitted = useDraftStore((s) => s.markSubmitted);

  const [summaryOpen, setSummaryOpen] = useState(true);
  const [expandedConsents, setExpandedConsents] = useState<Record<string, boolean>>({});
  const [selectedState, setSelectedState] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const states = useMemo(
    () => Array.from(new Set(RHB_BRANCHES.map((b) => b.state))),
    []
  );
  const cities = useMemo(
    () =>
      Array.from(
        new Set(
          RHB_BRANCHES.filter((b) => !selectedState || b.state === selectedState).map(
            (b) => b.city
          )
        )
      ),
    [selectedState]
  );
  const branches = useMemo(
    () =>
      RHB_BRANCHES.filter(
        (b) =>
          (!selectedState || b.state === selectedState) &&
          (!selectedCity || b.city === selectedCity)
      ),
    [selectedState, selectedCity]
  );

  const primaryDirectorId = draft.contactDirectorId || draft.directors[0]?.id;
  const primaryMyKad = primaryDirectorId ? draft.mykadUploads?.[primaryDirectorId] : undefined;
  const primaryMyKadReady =
    draft.directors.length === 0 ||
    (!!primaryMyKad?.frontFileName && !!primaryMyKad?.backFileName);

  const allRequiredChecked =
    draft.consents.credit && draft.consents.pdpa && draft.consents.declaration;
  const canSubmit = allRequiredChecked && primaryMyKadReady;

  const product = theme.products[draft.productId];
  const productName = product.defaultName;

  const handleMyKadFile = (
    directorId: string,
    side: 'front' | 'back',
    file: File | undefined
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : undefined;
      if (side === 'front') {
        setDirectorMyKad(directorId, { frontFileName: file.name, frontDataUrl: dataUrl });
      } else {
        setDirectorMyKad(directorId, { backFileName: file.name, backDataUrl: dataUrl });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUseSampleMyKad = (directorId: string, name: string) => {
    const mkSvg = (side: string) =>
      `data:image/svg+xml;base64,${btoa(
        `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="100%" height="100%" rx="12" fill="#E6F0FA"/><rect x="12" y="12" width="296" height="176" rx="8" fill="#FFFFFF" stroke="#0057A8" stroke-width="2"/><text x="24" y="48" font-family="sans-serif" font-size="14" font-weight="bold" fill="#0057A8">MYKAD ${side}</text><text x="24" y="88" font-family="sans-serif" font-size="13" fill="#1D1F24">${name}</text></svg>`
      )}`;
    setDirectorMyKad(directorId, {
      frontFileName: `${name.toLowerCase().replace(/\s+/g, '_')}_mykad_front.jpg`,
      frontDataUrl: mkSvg('FRONT'),
      backFileName: `${name.toLowerCase().replace(/\s+/g, '_')}_mykad_back.jpg`,
      backDataUrl: mkSvg('BACK'),
    });
  };

  const toggleConsentExpand = (key: string) => {
    setExpandedConsents((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  /** MyKad photos to attach to the CRM lead, one file per side per director. */
  const myKadDocuments = (): CrmDocument[] =>
    draft.directors.flatMap((dir) => {
      const up = draft.mykadUploads?.[dir.id];
      const base = dir.name.trim().replace(/[^A-Za-z0-9]+/g, '_') || dir.id;
      const ext = (name?: string) => name?.match(/\.[A-Za-z0-9]+$/)?.[0] || '.jpg';
      const docs: CrmDocument[] = [];
      if (up?.frontDataUrl) {
        docs.push({
          key: `${dir.id}-front`,
          fileName: `${base}_MyKad_Front${ext(up.frontFileName)}`,
          dataUrl: up.frontDataUrl,
        });
      }
      if (up?.backDataUrl) {
        docs.push({
          key: `${dir.id}-back`,
          fileName: `${base}_MyKad_Back${ext(up.backFileName)}`,
          dataUrl: up.backDataUrl,
        });
      }
      return docs;
    });

  const handleSubmitApplication = async () => {
    if (!allRequiredChecked) {
      setSubmitError('Please accept all required consents before submitting.');
      return;
    }
    if (!primaryMyKadReady) {
      setSubmitError(
        'Please upload MyKad front and back for the primary contact director before submitting.'
      );
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      const scorecard = scorecardFor(draft.financing.amount);
      const res = await api.submitApplication({
        ...draft,
        scorecard,
      });
      await syncCrmLead(CRM_STAGE.CREDIT_APPROVAL, myKadDocuments());
      markSubmitted(res.ref, res.assignedRm);
      navigate(`/apply/done/${res.ref}`);
    } catch (err) {
      setSubmitError(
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
        <Button
          fullWidth
          size="lg"
          loading={submitting}
          disabled={!canSubmit}
          onClick={handleSubmitApplication}
        >
          Submit application
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Summary Accordion of Steps 1-2 */}
        <section className="rounded-card border border-line bg-surface overflow-hidden">
          <button
            type="button"
            aria-expanded={summaryOpen}
            onClick={() => setSummaryOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-bg/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          >
            <div>
              <h1 className="text-22 font-semibold text-ink">Review &amp; consent</h1>
              <p className="text-12 text-muted mt-0.5">
                Check your details below, then confirm the required declarations to submit.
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
                  <h2 className="font-semibold text-ink">3. Supporting documents</h2>
                  <Link
                    to="/apply/documents"
                    className="text-12 font-medium text-primary hover:underline"
                  >
                    Edit
                  </Link>
                </div>
                <div className="rounded-xl bg-bg p-3.5">
                  {(draft.documents || []).length > 0 ? (
                    <ul className="space-y-1 text-12">
                      {(draft.documents || []).map((doc) => (
                        <li key={doc.id} className="flex items-center justify-between gap-2">
                          <span className="font-medium text-ink truncate">{doc.fileName}</span>
                          <span className="text-success shrink-0">Uploaded</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-12 text-muted">
                      Deferred — will be uploaded in the application tracker.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Individual MyKad Upload */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line pb-3.5">
            <div className="flex items-start gap-2.5">
              <CreditCard className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-16 font-semibold text-ink">
                  Individual MyKad upload
                </h2>
                <p className="text-12 text-muted mt-0.5">
                  Upload clear front and back images (or PDF) of MyKad for the contact person (required) and co-directors.
                </p>
              </div>
            </div>
            <Badge tone={primaryMyKadReady ? 'success' : 'warning'}>
              {primaryMyKadReady ? 'Primary ready' : 'Front & back required'}
            </Badge>
          </div>

          <div className="space-y-4">
            {draft.directors.map((dir) => {
              const isPrimary = dir.id === primaryDirectorId;
              const upload = draft.mykadUploads?.[dir.id];
              const bothUploaded = !!upload?.frontFileName && !!upload?.backFileName;

              return (
                <div
                  key={dir.id}
                  className="rounded-xl border border-line bg-bg/40 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-14 font-semibold text-ink">
                        {dir.name}{' '}
                        {isPrimary && (
                          <span className="text-12 font-medium text-primary">
                            (Primary contact · Required)
                          </span>
                        )}
                      </p>
                      <p className="text-12 text-muted tabular-nums">
                        {maskNRIC(dir.nric)} · {dir.role}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {import.meta.env.VITE_DEMO_MODE === 'true' && !bothUploaded && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleUseSampleMyKad(dir.id, dir.name)}
                        >
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Use sample MyKad
                        </Button>
                      )}
                      <Badge tone={bothUploaded ? 'success' : isPrimary ? 'warning' : 'neutral'}>
                        {bothUploaded ? 'Uploaded' : isPrimary ? 'Required' : 'Optional'}
                      </Badge>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Front */}
                    <div className="rounded-xl border border-line bg-surface p-3 space-y-2">
                      <span className="text-12 font-medium text-ink block">
                        MyKad Front {isPrimary && <span className="text-danger">*</span>}
                      </span>
                      {upload?.frontFileName ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                            <span className="truncate text-12 font-medium text-ink">
                              {upload.frontFileName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDirectorMyKad(dir.id, {
                                frontFileName: undefined,
                                frontDataUrl: undefined,
                              })
                            }
                            aria-label={`Remove MyKad front for ${dir.name}`}
                            className="p-1.5 text-muted hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <label className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-bg/60 px-3 text-12 font-medium text-primary hover:border-primary">
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Upload front</span>
                          <input
                            type="file"
                            accept="image/*,application/pdf,.pdf"
                            capture="environment"
                            aria-label={`MyKad front for ${dir.name}`}
                            className="sr-only"
                            onChange={(e) => {
                              handleMyKadFile(dir.id, 'front', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {/* Back */}
                    <div className="rounded-xl border border-line bg-surface p-3 space-y-2">
                      <span className="text-12 font-medium text-ink block">
                        MyKad Back {isPrimary && <span className="text-danger">*</span>}
                      </span>
                      {upload?.backFileName ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 className="h-4 w-4 text-success shrink-0" aria-hidden="true" />
                            <span className="truncate text-12 font-medium text-ink">
                              {upload.backFileName}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDirectorMyKad(dir.id, {
                                backFileName: undefined,
                                backDataUrl: undefined,
                              })
                            }
                            aria-label={`Remove MyKad back for ${dir.name}`}
                            className="p-1.5 text-muted hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <label className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-bg/60 px-3 text-12 font-medium text-primary hover:border-primary">
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Upload back</span>
                          <input
                            type="file"
                            accept="image/*,application/pdf,.pdf"
                            capture="environment"
                            aria-label={`MyKad back for ${dir.name}`}
                            className="sr-only"
                            onChange={(e) => {
                              handleMyKadFile(dir.id, 'back', e.target.files?.[0]);
                              e.target.value = '';
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Required Consents */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-16 font-semibold text-ink">Consents &amp; declarations</h2>
          </div>

          <div className="space-y-3">
            {CONSENT_ITEMS.map((item) => {
              const checked = draft.consents[item.key];
              const expanded = !!expandedConsents[item.key];

              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-line bg-bg/40 p-4 space-y-2"
                >
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        updateConsents({ [item.key]: e.target.checked })
                      }
                      className="mt-1 h-4 w-4 rounded border-line text-primary focus:ring-primary"
                    />
                    <div className="flex-1">
                      <span className="text-14 font-semibold text-ink">
                        {item.title}
                        {item.required && (
                          <span className="text-danger ml-1" aria-hidden="true">
                            *
                          </span>
                        )}
                      </span>
                      <p className="mt-0.5 text-14 text-muted">{item.summary}</p>
                    </div>
                  </label>

                  <div className="pl-7">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() => toggleConsentExpand(item.key)}
                      className="text-12 font-medium text-primary hover:underline"
                    >
                      {expanded ? 'Hide full text' : 'Read full text'}
                    </button>
                    {expanded && (
                      <p className="mt-2 rounded-lg border border-line bg-surface p-3 text-12 text-muted leading-relaxed">
                        {item.fullText}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Optional Preferred Branch */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-16 font-semibold text-ink">Preferred RHB branch (optional)</h2>
              <p className="text-12 text-muted">
                Choose a convenient branch if you prefer in-person signing later.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field id="branch-state" label="State">
              <select
                id="branch-state"
                value={selectedState}
                onChange={(e) => {
                  setSelectedState(e.target.value);
                  setSelectedCity('');
                  setPreferredBranchId(undefined);
                }}
                className={inputBaseClass}
              >
                <option value="">All states</option>
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </Field>

            <Field id="branch-city" label="City">
              <select
                id="branch-city"
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setPreferredBranchId(undefined);
                }}
                className={inputBaseClass}
              >
                <option value="">All cities</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>

            <Field id="branch-select" label="Branch">
              <select
                id="branch-select"
                value={draft.preferredBranchId || ''}
                onChange={(e) => setPreferredBranchId(e.target.value || undefined)}
                className={inputBaseClass}
              >
                <option value="">No preference</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        {submitError && (
          <p role="alert" className="text-14 font-medium text-danger">
            {submitError}
          </p>
        )}

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/documents')}>
            Back
          </Button>
          <Button
            size="lg"
            loading={submitting}
            disabled={!canSubmit}
            onClick={handleSubmitApplication}
          >
            Submit application
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
