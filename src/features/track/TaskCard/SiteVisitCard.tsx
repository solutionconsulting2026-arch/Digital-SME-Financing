import { useState } from 'react';
import { CalendarClock, CheckCircle2 } from 'lucide-react';
import { api, ApiClientError } from '../../../lib/api';
import { formatDisplayDate } from '../../../lib/format';
import type { ApplicationTask, TrackedApplication } from '../../../types/api';
import { Badge } from '../../../components/Badge';
import { Button } from '../../../components/Button';
import { Field, inputBaseClass } from '../../../components/Field';

interface SiteVisitCardProps {
  appRef: string;
  task: ApplicationTask;
  onUpdated: (app: TrackedApplication) => void;
  locked?: boolean;
}

export function SiteVisitCard({
  appRef,
  task,
  onUpdated,
  locked = false,
}: SiteVisitCardProps) {
  const proposedDate = task.payload?.proposedDate || '2026-12-12';
  const proposedTime = task.payload?.proposedTime || '10:30 am';
  const proposedSlot = `${formatDisplayDate(proposedDate)} at ${proposedTime}`;

  const [rescheduling, setRescheduling] = useState(false);
  const [altDate, setAltDate] = useState(proposedDate);
  const [altTime, setAltTime] = useState('10:30');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDone = task.status === 'DONE' || task.status === 'DONE_BY_RM';

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const updated = await api.confirmSiteVisit(appRef, proposedSlot, 'CONFIRM');
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to confirm slot.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleProposeSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const [hh, mm] = altTime.split(':').map(Number);
      const ampm = hh >= 12 ? 'pm' : 'am';
      const h12 = hh % 12 || 12;
      const formattedTime = `${h12}:${String(mm).padStart(2, '0')} ${ampm}`;
      const slot = `${formatDisplayDate(altDate)} at ${formattedTime}`;
      const updated = await api.confirmSiteVisit(appRef, slot, 'RESCHEDULE');
      setRescheduling(false);
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send slot.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-card border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <CalendarClock className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Business premise site visit</h3>
            <p className="text-14 text-muted mt-0.5">
              Proposed slot: <strong className="text-ink">{proposedSlot}</strong>
            </p>
          </div>
        </div>
        <Badge tone={isDone ? 'success' : 'warning'}>
          {task.status === 'DONE_BY_RM'
            ? 'Completed by your RM'
            : isDone
              ? 'Scheduled'
              : 'Action needed'}
        </Badge>
      </div>

      {isDone ? (
        <div className="flex items-center gap-2 rounded-xl bg-success-soft p-3 text-14 text-success font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {task.status === 'DONE_BY_RM'
              ? 'Completed by your RM'
              : `Slot confirmed: ${task.payload?.confirmedSlot || proposedSlot}`}
          </span>
        </div>
      ) : !rescheduling ? (
        <div className="space-y-3">
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5">
            <Button loading={submitting} disabled={locked} onClick={handleConfirm}>
              Confirm slot
            </Button>
            <Button
              variant="outline"
              disabled={locked || submitting}
              onClick={() => setRescheduling(true)}
            >
              Propose another slot
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleProposeSlot} className="space-y-4 border-t border-line pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field id={`sv-date-${task.id}`} label="Preferred date" required>
              <input
                id={`sv-date-${task.id}`}
                type="date"
                required
                value={altDate}
                onChange={(e) => setAltDate(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
            <Field id={`sv-time-${task.id}`} label="Preferred time" required>
              <input
                id={`sv-time-${task.id}`}
                type="time"
                required
                value={altTime}
                onChange={(e) => setAltTime(e.target.value)}
                className={inputBaseClass}
              />
            </Field>
          </div>
          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" loading={submitting} disabled={locked}>
              Send preferred slot
            </Button>
            <Button variant="ghost" onClick={() => setRescheduling(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
