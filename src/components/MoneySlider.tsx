import { formatRM } from '../lib/format';

interface MoneySliderProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
}

export function MoneySlider({
  id,
  label,
  value,
  min = 50000,
  max = 1000000,
  step = 10000,
  onChange,
}: MoneySliderProps) {
  const clampAndStep = (raw: number) => {
    if (Number.isNaN(raw)) return min;
    const clamped = Math.min(max, Math.max(min, raw));
    return Math.round(clamped / step) * step;
  };

  const pct = ((value - min) / (max - min)) * 100;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-14 font-medium text-ink">
          {label}
        </label>
        <div className="text-28 font-bold text-primary tabular-nums" aria-live="polite">
          {formatRM(value)}
        </div>
      </div>

      <div className="relative flex items-center py-2">
        <input
          id={`${id}-range`}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={`${label} slider`}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{
            background: `linear-gradient(to right, #0057A8 ${pct}%, #E3E5EA ${pct}%)`,
          }}
          className="h-2 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 accent-primary"
        />
      </div>

      <div className="flex items-center justify-between text-12 text-muted tabular-nums">
        <span>{formatRM(min)}</span>
        <span>{formatRM(max)}</span>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <label htmlFor={id} className="text-12 font-medium text-muted whitespace-nowrap">
          Exact amount (RM):
        </label>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const val = Number(e.target.value);
            if (!Number.isNaN(val)) {
              onChange(val);
            }
          }}
          onBlur={(e) => onChange(clampAndStep(Number(e.target.value)))}
          className="w-40 min-h-[44px] rounded-xl border border-line bg-surface px-3 py-2 text-16 font-medium tabular-nums text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>
    </div>
  );
}
