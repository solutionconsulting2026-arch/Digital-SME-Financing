import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  PartyPopper,
  Phone,
  Search,
  UserCheck,
} from 'lucide-react';
import { theme } from '../../theme';
import { api, ApiClientError } from '../../lib/api';
import { formatRM } from '../../lib/format';
import { useDraftStore } from '../../store/draftStore';
import { useTrackerStore } from '../../store/trackerStore';
import { AppShell } from '../../app/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { SheetModal } from '../../components/SheetModal';
import { StatusStepper } from './StatusStepper';
import { ActivityFeed } from './ActivityFeed';
import { DirectorEkycCard } from './TaskCard/DirectorEkycCard';
import { DirectorConsentCard } from './TaskCard/DirectorConsentCard';
import { DocumentUploadCard } from './TaskCard/DocumentUploadCard';
import { BankStatementsCard } from './TaskCard/BankStatementsCard';
import { SupportingDocCard } from './TaskCard/SupportingDocCard';
import { AipOfferCard } from './TaskCard/AipOfferCard';
import { SiteVisitCard } from './TaskCard/SiteVisitCard';

export function Tracker() {
  const { ref } = useParams<{ ref?: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const lastSubmittedRef = useDraftStore((s) => s.lastSubmittedRef);
  const application = useTrackerStore((s) => s.application);
  const loading = useTrackerStore((s) => s.loading);
  const error = useTrackerStore((s) => s.error);
  const setApplication = useTrackerStore((s) => s.setApplication);
  const setLoading = useTrackerStore((s) => s.setLoading);
  const setError = useTrackerStore((s) => s.setError);

  const [lookupRef, setLookupRef] = useState(lastSubmittedRef || 'APP-2026-01781');
  const [contactOpen, setContactOpen] = useState(false);

  const fetchApp = useCallback(
    async (targetRef: string, isInitial = false) => {
      if (isInitial) setLoading(true);
      try {
        const data = await api.getApplication(targetRef);
        setApplication(data, !isInitial);
      } catch (err) {
        if (isInitial) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to load application details.'
          );
        }
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [setApplication, setError, setLoading]
  );

  useEffect(() => {
    if (!ref) return;
    fetchApp(ref, true);

    const interval = window.setInterval(() => {
      fetchApp(ref, false);
    }, 5000);

    const handleFocus = () => {
      fetchApp(ref, false);
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [ref, fetchApp]);

  // Lookup view when visiting /track without :ref
  if (!ref) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-card border border-line bg-surface p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="text-22 font-semibold text-ink">{t('tracker.title')}</h1>
            <p className="mt-1 text-14 text-muted">
              Enter your application reference number to view your status and pending tasks.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (lookupRef.trim()) {
                navigate(`/track/${lookupRef.trim().toUpperCase()}`);
              }
            }}
            className="space-y-4"
          >
            <Field
              id="lookup-ref"
              label="Application reference"
              hint="Example: APP-2026-01781"
              required
            >
              <input
                id="lookup-ref"
                type="text"
                value={lookupRef}
                onChange={(e) => setLookupRef(e.target.value.toUpperCase())}
                placeholder="APP-2026-01801"
                className={`${inputBaseClass} tabular-nums uppercase`}
              />
            </Field>
            <Button type="submit" fullWidth>
              <Search className="h-4 w-4" aria-hidden="true" />
              View application
            </Button>
          </form>

          <div className="border-t border-line pt-4 flex items-center justify-between text-14">
            <span className="text-muted">Haven&apos;t applied yet?</span>
            <Link to="/apply" className="font-medium text-primary hover:underline">
              Start new application
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  if (loading && !application) {
    return (
      <AppShell>
        <div className="mx-auto max-w-3xl rounded-card border border-line bg-surface p-8 text-center space-y-2">
          <p className="text-16 font-semibold text-ink">Loading application {ref}...</p>
          <p className="text-14 text-muted">Fetching latest status from RHB SME Financing.</p>
        </div>
      </AppShell>
    );
  }

  if (error || !application) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg rounded-card border border-line bg-surface p-6 sm:p-8 space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-danger shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="text-22 font-semibold text-ink">Application not found</h1>
              <p className="mt-1 text-14 text-muted">
                {error || `No application matched reference ${ref}.`}
              </p>
            </div>
          </div>
          <Button onClick={() => navigate('/track')}>Search another reference</Button>
        </div>
      </AppShell>
    );
  }

  const prod = theme.products[application.product];
  const productLabel =
    application.concept === 'ISLAMIC' ? prod.islamicName : prod.defaultName;
  const isTakenOver = !!application.takenOverBy;
  const hasTasks = application.tasks.length > 0;
  const openTasksCount = application.tasks.filter((tk) => tk.status === 'OPEN').length;

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header Card */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" className="tabular-nums">
                  {application.ref}
                </Badge>
                <Badge tone="neutral">
                  {application.concept === 'ISLAMIC' ? 'Islamic' : 'Conventional'}
                </Badge>
              </div>
              <h1 className="text-22 sm:text-28 font-bold text-ink">{application.companyName}</h1>
              <p className="text-14 text-muted">
                {productLabel} ·{' '}
                <span className="font-semibold text-ink tabular-nums">
                  {formatRM(application.amount)}
                </span>{' '}
                over {application.tenureMonths} months
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2 border-t sm:border-t-0 border-line pt-3 sm:pt-0">
              <p className="text-12 text-muted">
                RM: <span className="font-semibold text-ink">{application.assignedRm.name}</span>
              </p>
              <Button variant="outline" size="sm" onClick={() => setContactOpen(true)}>
                <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                Contact RM
              </Button>
            </div>
          </div>
        </section>

        {/* RM Take-Over Lock Banner */}
        {isTakenOver && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-card border border-warning/40 bg-warning-soft p-4"
          >
            <Lock className="h-5 w-5 text-warning shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-14 font-semibold text-ink">
                Your RM {application.takenOverBy} is completing this application with you.
              </p>
              <p className="text-12 text-muted mt-0.5">
                Self-service edits are temporarily locked while your Relationship Manager updates your submission.
              </p>
            </div>
          </div>
        )}

        {/* Final State Banners */}
        {application.stage === 'APPROVED' && (
          <section className="rounded-card border-2 border-success bg-success-soft/60 p-6 space-y-4 animate-celebrate">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-success text-white">
                <PartyPopper className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-22 font-bold text-ink">
                  Congratulations! Your financing is approved
                </h2>
                <p className="mt-1 text-14 text-ink">
                  Your {productLabel} facility of{' '}
                  <strong className="tabular-nums">{formatRM(application.amount)}</strong> has
                  received final approval.
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-success/20 bg-surface p-4 space-y-2">
              <p className="text-14 font-semibold text-ink">Next steps for signing &amp; disbursement</p>
              <ul className="space-y-1.5 text-14 text-muted list-disc pl-5">
                <li>Your RM {application.assignedRm.name} will schedule Letter of Offer signing.</li>
                <li>Prepare company stamp and directors&apos; MyKad for execution.</li>
                <li>Funds are typically disbursed within 2–3 business days after perfection of documents.</li>
              </ul>
            </div>
          </section>
        )}

        {application.stage === 'DECLINED' && (
          <section className="rounded-card border border-danger/30 bg-danger-soft/60 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-6 w-6 text-danger shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-22 font-semibold text-ink">
                  We aren&apos;t able to approve this application right now
                </h2>
                <p className="mt-1 text-14 text-ink">
                  {application.declineCategory ||
                    'Based on our credit assessment criteria, this facility could not proceed at this time.'}
                </p>
                <p className="mt-1 text-14 text-muted">
                  Your Relationship Manager can walk you through alternative options or next steps.
                </p>
              </div>
            </div>
            <Button variant="outline" onClick={() => setContactOpen(true)}>
              Talk to your RM
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </section>
        )}

        {/* Main Tracker Grid: mobile puts Tasks ABOVE Stepper; desktop puts Stepper + Activity in side/left */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Tasks Column (first on mobile <640px, right/main 7 cols on desktop) */}
          <div className="lg:col-span-7 lg:order-2 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="text-22 font-semibold text-ink">Your tasks</h2>
              {openTasksCount > 0 && (
                <Badge tone="warning">{openTasksCount} action needed</Badge>
              )}
            </div>

            {application.aip && (
              <AipOfferCard
                appRef={application.ref}
                aip={application.aip}
                concept={application.concept}
                onUpdated={(updated) => setApplication(updated, false)}
                locked={isTakenOver}
              />
            )}

            {!hasTasks && !application.aip ? (
              <div className="rounded-card border border-line bg-surface p-6 text-center space-y-2">
                <CheckCircle2 className="mx-auto h-8 w-8 text-success" aria-hidden="true" />
                <p className="text-16 font-semibold text-ink">{t('tracker.emptyTitle')}</p>
                <p className="text-14 text-muted max-w-md mx-auto">
                  {t('tracker.emptyBody')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {application.tasks.map((task) => {
                  if (task.type === 'DIRECTOR_CONSENT') {
                    return (
                      <DirectorConsentCard
                        key={task.id}
                        appRef={application.ref}
                        task={task}
                        directors={application.directors}
                      />
                    );
                  }
                  if (task.type === 'DOCUMENT_UPLOAD') {
                    return (
                      <DocumentUploadCard key={task.id} appRef={application.ref} task={task} locked={isTakenOver} />
                    );
                  }
                  if (task.type === 'DIRECTOR_EKYC') {
                    return (
                      <DirectorEkycCard
                        key={task.id}
                        appRef={application.ref}
                        task={task}
                        directors={application.directors}
                        locked={isTakenOver}
                      />
                    );
                  }
                  if (task.type === 'UPLOAD_BANK_STATEMENTS') {
                    return (
                      <BankStatementsCard
                        key={task.id}
                        appRef={application.ref}
                        task={task}
                        onUpdated={(updated) => setApplication(updated, false)}
                        locked={isTakenOver}
                      />
                    );
                  }
                  if (task.type === 'UPLOAD_SUPPORTING_DOC') {
                    return (
                      <SupportingDocCard
                        key={task.id}
                        appRef={application.ref}
                        task={task}
                        onUpdated={(updated) => setApplication(updated, false)}
                        locked={isTakenOver}
                      />
                    );
                  }
                  if (task.type === 'SITE_VISIT_SCHEDULE') {
                    return (
                      <SiteVisitCard
                        key={task.id}
                        appRef={application.ref}
                        task={task}
                        onUpdated={(updated) => setApplication(updated, false)}
                        locked={isTakenOver}
                      />
                    );
                  }
                  return null;
                })}
              </div>
            )}
          </div>

          {/* Stepper & Activity Feed (second on mobile, left 5 cols on desktop) */}
          <div className="lg:col-span-5 lg:order-1 space-y-5">
            <StatusStepper stage={application.stage} />
            <ActivityFeed items={application.activity} />
          </div>
        </div>
      </div>

      {/* Contact RM Sheet */}
      <SheetModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title="Contact your Relationship Manager"
        description="Reach out anytime with questions about your application."
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl bg-bg p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-primary">
              <UserCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-16 font-semibold text-ink">{application.assignedRm.name}</p>
              <p className="text-12 text-muted">RHB SME Relationship Manager</p>
            </div>
          </div>

          <div className="space-y-3 text-14">
            <div className="flex items-center justify-between rounded-xl border border-line p-3.5">
              <span className="text-muted">Phone</span>
              <a
                href={`tel:${application.assignedRm.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline tabular-nums"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                {application.assignedRm.phone}
              </a>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-line p-3.5">
              <span className="text-muted">Email</span>
              <a
                href={`mailto:${application.assignedRm.email}`}
                className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline break-all"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                {application.assignedRm.email}
              </a>
            </div>
          </div>
        </div>
      </SheetModal>
    </AppShell>
  );
}
