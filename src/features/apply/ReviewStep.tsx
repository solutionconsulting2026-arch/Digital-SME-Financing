import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileUp, Send, ShieldCheck, UserCheck } from 'lucide-react';
import { CRM_STAGE, consentRequired, syncCrmLead } from '../../lib/crm';
import { api, ApiClientError } from '../../lib/api';
import { scorecardFor } from '../../lib/finance';
import { propertySummary } from '../../lib/property';
import { formatDisplayDate, formatRM, maskNRIC } from '../../lib/format';
import { theme } from '../../theme';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Button } from '../../components/Button';
import { PreferredBranch } from './PreferredBranch';

const DECLARATIONS = [
  {
    key: 'declaration',
    title: 'Declaration of truth & authority',
    text: 'I declare that I am authorised to apply on behalf of the business, that all information provided is true, accurate and complete, and that the business is not wound up or subject to insolvency proceedings.',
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

/** After submission, consent and documents are collected through links the RM sends from the CRM. */
const NEXT_STEPS = [
  { icon: Send, title: 'Submit', desc: 'Application recorded in CRM' },
  { icon: UserCheck, title: 'Owner consent', desc: 'RM sends each director a consent link' },
  { icon: FileUp, title: 'Documents', desc: 'RM sends you a document upload link' },
] as const;

export function ReviewStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const updateConsents = useDraftStore((s) => s.updateConsents);
  const markSubmitted = useDraftStore((s) => s.markSubmitted);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applicantId = draft.contactDirectorId || draft.directors[0]?.id;
  const productName = theme.products[draft.productId].defaultName;
  const declared = !!(draft.consents.declaration && draft.consents.pds && draft.consents.tnc);
  const owners = draft.directors.filter((d) => consentRequired(d, applicantId));

  const handleSubmit = async () => {
    if (!declared) {
      setError('Please accept the declaration, Product Disclosure Sheet and Terms & Conditions.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const current = useDraftStore.getState().draft;
      const res = await api.submitApplication({ ...current, scorecard: scorecardFor(current.financing.amount) });
      // Close the application: create the CRM lead and move it to Pending Consent, where the
      // RM sends the consent links. The lead state is kept on the application record so the
      // consent and document links can move the lead on from any device.
      const crm = await syncCrmLead(CRM_STAGE.PENDING_CONSENT);
      if (crm.leadId) await api.saveApplicationCrm(res.ref, crm).catch(() => {});
      markSubmitted(res.ref, res.assignedRm);
      navigate(`/apply/done/${res.ref}`);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to submit your application right now. Please try again.'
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
        <Button fullWidth size="lg" loading={submitting} disabled={!declared} onClick={handleSubmit}>
          Submit application
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div>
            <h1 className="text-22 font-semibold text-ink">Review &amp; submit</h1>
            <p className="mt-1 text-14 text-muted">Confirm your details and submit. Consent and documents come next.</p>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2" aria-label="What happens after you submit">
            {NEXT_STEPS.map(({ icon: Icon, title, desc }, idx) => (
              <li key={title} className="flex items-start gap-2.5 rounded-xl bg-bg p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-14 font-semibold text-ink">
                    {idx + 1}. {title}
                  </span>
                  <span className="block text-12 text-muted">{desc}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* Business */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-3">
          <SectionHeader title="Business" to="/apply/business" />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-14">
            <Item label="Company" value={draft.company.name} />
            <Item label="BRN" value={draft.business.brn} />
            <Item label="Incorporation date" value={formatDisplayDate(draft.business.incorporationDate)} />
            <Item label="Mobile" value={draft.business.mobile} />
            <Item label="Email" value={draft.business.email} />
          </dl>
        </section>

        {/* Financing */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-3">
          <SectionHeader title="Financing" to="/apply/need" />
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-14">
            <Item label="Facility (AI recommended)" value={productName} />
            <Item
              label="Amount & tenure"
              value={`${formatRM(draft.financing.amount)} · ${draft.financing.tenureMonths} months`}
              strong
            />
            <Item
              label="Purpose"
              value={draft.financing.purpose === 'Other' ? draft.financing.purposeOther : draft.financing.purpose}
            />
            {draft.productId === 'PROPERTY' && draft.financing.property && (
              <Item label="Property" value={propertySummary(draft.financing.property, draft.financing.amount)} />
            )}
          </dl>
        </section>

        {/* Directors */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-3">
          <SectionHeader title={`Directors (${draft.directors.length})`} to="/apply/details" />
          <ul className="divide-y divide-line rounded-xl border border-line text-14">
            {draft.directors.map((d) => {
              const needsConsent = consentRequired(d, applicantId);
              return (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                  <span>
                    <span className="font-medium text-ink">{d.name}</span>
                    {d.id === applicantId && <span className="ml-1 text-12 text-primary">(You)</span>}
                    <span className="block text-12 text-muted tabular-nums">
                      {maskNRIC(d.nric)} · {d.sharePct}%
                    </span>
                  </span>
                  <span className={`text-12 ${needsConsent ? 'text-primary font-medium' : 'text-muted'}`}>
                    {needsConsent ? 'Consent link after submit' : 'No consent needed (<25%)'}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-12 text-muted">
            {owners.length} business owner{owners.length === 1 ? '' : 's'} will receive a consent link by SMS.
          </p>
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

        {error && (
          <p role="alert" className="text-14 font-medium text-danger">
            {error}
          </p>
        )}

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/need')}>
            Back
          </Button>
          <Button size="lg" loading={submitting} disabled={!declared} onClick={handleSubmit}>
            Submit application
          </Button>
        </div>
      </div>
    </AppShell>
  );
}

function SectionHeader({ title, to }: { title: string; to: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line pb-3">
      <h2 className="text-16 font-semibold text-ink">{title}</h2>
      <Link to={to} className="text-12 font-medium text-primary hover:underline">
        Edit
      </Link>
    </div>
  );
}

function Item({ label, value, strong }: { label: string; value?: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-12 text-muted">{label}</dt>
      <dd className={`${strong ? 'font-semibold text-primary' : 'font-medium text-ink'} tabular-nums break-words`}>
        {value || '—'}
      </dd>
    </div>
  );
}
