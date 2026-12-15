import { Check, X } from 'lucide-react';
import type { CrmStage } from '../../types/api';

const TRACKER_STEPS = [
  { id: 'SUBMITTED', label: 'Application submitted' },
  { id: 'VERIFICATION', label: 'Owner consent & documents' },
  { id: 'ASSESSMENT', label: 'Assessment' },
  { id: 'AIP', label: 'Offer in principle' },
  { id: 'SITE_VISIT', label: 'Site visit' },
  { id: 'FINAL', label: 'Final approval' },
  { id: 'OUTCOME', label: 'Decision' },
];

export function mapStageToIndex(stage: CrmStage): number {
  switch (stage) {
    case 'LEAD_RECEIVED':
      return 0;
    case 'PENDING_CONSENT':
    case 'PENDING_DOCUMENTS':
      return 1;
    case 'APPLICATION_RECEIVED':
      return 2;
    case 'PENDING_AIP_ACCEPTANCE':
      return 3;
    case 'PENDING_SITE_VISIT':
      return 4;
    case 'RMTL_CONCURRENCE':
    case 'PENDING_CREDIT_ASSESSMENT':
      return 5;
    case 'APPROVED':
    case 'DECLINED':
      return 6;
    default:
      return 0;
  }
}

interface StatusStepperProps {
  stage: CrmStage;
}

export function StatusStepper({ stage }: StatusStepperProps) {
  const activeIdx = mapStageToIndex(stage);
  const isApproved = stage === 'APPROVED';
  const isDeclined = stage === 'DECLINED';

  return (
    <section
      aria-label="Application progress"
      className="rounded-card border border-line bg-surface p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-16 font-semibold text-ink">Application status</h2>
        <span className="text-12 font-medium text-muted tabular-nums">
          Stage {activeIdx + 1} of {TRACKER_STEPS.length}
        </span>
      </div>

      <ol className="space-y-3">
        {TRACKER_STEPS.map((step, idx) => {
          const isLast = idx === TRACKER_STEPS.length - 1;
          const label = isLast
            ? isApproved
              ? 'Approved'
              : isDeclined
                ? 'Not approved'
                : 'Approved / Decision'
            : step.label;

          const isDone = idx < activeIdx || (isLast && isApproved);
          const isCurrent = idx === activeIdx && !isApproved && !isDeclined;
          const isFailed = isLast && isDeclined;

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-start gap-3"
            >
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-12 font-semibold ${
                    isFailed
                      ? 'bg-danger text-white'
                      : isDone
                        ? 'bg-success text-white'
                        : isCurrent
                          ? 'bg-primary text-white ring-4 ring-primary-soft'
                          : 'border border-line bg-bg text-muted'
                  }`}
                >
                  {isFailed ? (
                    <X className="h-4 w-4" aria-hidden="true" />
                  ) : isDone ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    idx + 1
                  )}
                </span>
                {!isLast && (
                  <span
                    className={`mt-1 h-4 w-[1px] ${isDone ? 'bg-success' : 'bg-line'}`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="pt-0.5">
                <p
                  className={`text-14 ${
                    isCurrent || isDone || isFailed
                      ? 'font-semibold text-ink'
                      : 'text-muted'
                  }`}
                >
                  {label}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
