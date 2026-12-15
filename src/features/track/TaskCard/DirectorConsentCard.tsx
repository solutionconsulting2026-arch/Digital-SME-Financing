import { consentLink } from '../../../lib/links';
import { CheckCircle2, ExternalLink, MessageSquareText, UserCheck } from 'lucide-react';
import type { ApplicationTask, TrackedDirector } from '../../../types/api';
import { formatDisplayDate } from '../../../lib/format';
import { Badge } from '../../../components/Badge';

const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
const consented = (d: TrackedDirector) => d.consent?.status === 'CONSENTED' || d.consent?.status === 'MANUAL';

/** Consent links the RM sent from the CRM: one per business owner (applicant, or 25% or more). */
export function DirectorConsentCard({
  appRef,
  task,
  directors,
}: {
  appRef: string;
  task: ApplicationTask;
  directors: TrackedDirector[];
}) {
  const owners = directors.filter((d) => d.consentRequired);
  const done = owners.filter(consented).length;
  const complete = task.status !== 'OPEN' || done === owners.length;

  return (
    <div className="rounded-card border border-line bg-surface p-5 space-y-4" data-testid="consent-task">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <UserCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Business owner consent</h3>
            <p className="text-14 text-muted mt-0.5">Each owner consents through the SMS link from your RM.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.dueDate && !complete && <span className="text-12 text-muted">Due {formatDisplayDate(task.dueDate)}</span>}
          <Badge tone={complete ? 'success' : 'warning'}>
            {done} of {owners.length} consented
          </Badge>
        </div>
      </div>

      <ul className="divide-y divide-line rounded-xl border border-line">
        {owners.map((d) => (
          <li key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5">
            <div>
              <p className="text-14 font-semibold text-ink">
                {d.name} {d.isApplicant && <span className="text-12 font-medium text-primary">(You)</span>}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-12 text-muted">
                <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
                {d.sharePct}% · SMS to {d.consent?.mobile || '—'}
              </p>
            </div>
            {consented(d) ? (
              <span className="inline-flex items-center gap-1.5 text-14 font-medium text-success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {d.consent?.status === 'MANUAL' ? 'Manual consent' : 'Consented'}
              </span>
            ) : d.isApplicant || DEMO_MODE ? (
              <a
                href={consentLink(appRef, d.id)}
                data-testid={`consent-link-${d.id}`}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-14 font-medium text-white hover:bg-primary-hover"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {d.isApplicant ? 'Give my consent' : 'Open SMS link (demo)'}
              </a>
            ) : (
              <Badge tone="primary">Waiting</Badge>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
