import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import type { ApplicationTask, TrackedDirector } from '../../../types/api';
import { formatDisplayDate } from '../../../lib/format';
import { Badge } from '../../../components/Badge';

interface DirectorEkycCardProps {
  appRef: string;
  task: ApplicationTask;
  directors: TrackedDirector[];
  locked?: boolean;
}

export function DirectorEkycCard({
  appRef,
  task,
  directors,
  locked = false,
}: DirectorEkycCardProps) {
  const doneByRm = task.status === 'DONE_BY_RM';
  const allDone = task.status === 'DONE' || doneByRm;

  return (
    <div className="rounded-card border border-line bg-surface p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <UserCheck className="h-5 w-5 text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h3 className="text-16 font-semibold text-ink">Director identity verification</h3>
            <p className="text-14 text-muted mt-0.5">
              Each director needs to verify their MyKad and take a quick selfie.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {task.dueDate && !allDone && (
            <span className="text-12 text-muted">Due {formatDisplayDate(task.dueDate)}</span>
          )}
          <Badge tone={allDone ? 'success' : 'warning'}>
            {doneByRm ? 'Completed by your RM' : allDone ? 'Completed' : 'Action needed'}
          </Badge>
        </div>
      </div>

      {doneByRm ? (
        <div className="flex items-center gap-2 rounded-xl bg-success-soft p-3 text-14 text-success font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Completed by your RM</span>
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {directors.map((d) => {
            const isVerified = d.kycStatus === 'VERIFIED';
            const isMismatch = d.kycStatus === 'MISMATCH';
            const kycUrl = `/kyc/${appRef}/${d.id}#token=${d.kycToken || 'demo-token'}`;

            return (
              <li
                key={d.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5"
              >
                <div>
                  <p className="text-14 font-semibold text-ink">{d.name}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <Badge
                      tone={
                        isVerified
                          ? 'success'
                          : isMismatch
                            ? 'danger'
                            : d.kycStatus === 'LINK_SENT'
                              ? 'primary'
                              : 'neutral'
                      }
                    >
                      {isVerified
                        ? 'Verified'
                        : isMismatch
                          ? 'Needs review'
                          : d.kycStatus === 'LINK_SENT'
                            ? 'Ready to verify'
                            : 'Pending'}
                    </Badge>
                  </div>
                </div>

                {!isVerified && !locked && (
                  <Link
                    to={kycUrl}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-14 font-medium text-white hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Verify now
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
