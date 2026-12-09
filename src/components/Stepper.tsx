import { Check } from 'lucide-react';

export interface StepItem {
  id: string;
  label: string;
}

interface StepperProps {
  steps: StepItem[];
  currentIndex: number; // 0-based
}

export function Stepper({ steps, currentIndex }: StepperProps) {
  const total = steps.length;
  const currentStep = Math.min(Math.max(currentIndex + 1, 1), total);
  const pct = Math.round((currentStep / total) * 100);

  return (
    <nav aria-label="Application progress" className="w-full">
      {/* Mobile (< 640px): compact bar */}
      <div className="sm:hidden space-y-1.5">
        <div className="flex items-center justify-between text-12">
          <span className="font-semibold text-primary">
            Step {currentStep} of {total}
          </span>
          <span className="font-medium text-ink">{steps[currentIndex]?.label}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-primary transition-all duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Tablet / Desktop (>= 640px): horizontal stepper with labels */}
      <ol className="hidden sm:flex items-center justify-between gap-2">
        {steps.map((step, idx) => {
          const isCompleted = idx < currentIndex;
          const isCurrent = idx === currentIndex;
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex flex-1 items-center gap-2.5 last:flex-none"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-12 font-semibold transition-colors ${
                    isCompleted
                      ? 'bg-success text-white'
                      : isCurrent
                        ? 'bg-primary text-white ring-4 ring-primary-soft'
                        : 'border border-line bg-surface text-muted'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : idx + 1}
                </span>
                <span
                  className={`text-14 whitespace-nowrap ${
                    isCurrent
                      ? 'font-semibold text-ink'
                      : isCompleted
                        ? 'font-medium text-ink'
                        : 'text-muted'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`h-[1px] flex-1 mx-2 ${
                    isCompleted ? 'bg-success' : 'bg-line'
                  }`}
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
