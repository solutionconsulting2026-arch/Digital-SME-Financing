import { useState, type ReactNode } from 'react';
import { Check, Scale } from 'lucide-react';
import { theme, type ProductId } from '../../theme';
import { calcInstalment } from '../../lib/finance';
import { formatRM, formatRMDecimal } from '../../lib/format';
import { snapTenure, type Recommendation } from '../../lib/productAdvisor';
import { SheetModal } from '../../components/SheetModal';

const DETAILS: Record<ProductId, { repayment: string; bestFor: string; drawdown: string }> = {
  TL_ONLINE: {
    repayment: 'Fixed monthly instalments',
    bestFor: 'Expansion, renovation, vehicles, refinancing',
    drawdown: 'Full amount at once',
  },
  WC_LINE: {
    repayment: 'Interest on amount used; limit revolves',
    bestFor: 'Stock, receivables, payroll, seasonal cash flow',
    drawdown: 'Draw and repay as needed',
  },
  TL_BNM: {
    repayment: 'Fixed monthly instalments',
    bestFor: 'Automation, digitalisation, green investment',
    drawdown: 'Full amount at once',
  },
  PROPERTY: {
    repayment: 'Fixed monthly instalments, up to 25 years',
    bestFor: 'Buying or refinancing shop office, factory, warehouse',
    drawdown: 'To the vendor or developer on completion',
  },
};

/** Side-by-side comparison of the facilities, at the customer's amount and tenure. */
export function CompareProducts({
  rec,
  hasRecommendation,
  amount,
  tenureMonths,
  selectedId,
  onSelect,
}: {
  rec?: Recommendation;
  hasRecommendation: boolean;
  amount: number;
  tenureMonths: number;
  selectedId: ProductId;
  onSelect: (id: ProductId) => void;
}) {
  const [open, setOpen] = useState(false);
  const order: ProductId[] =
    hasRecommendation && rec ? rec.ranked.map((o) => o.productId) : (Object.keys(theme.products) as ProductId[]);
  const islamic = rec?.concept === 'ISLAMIC';

  const cols = order.map((id) => {
    const p = theme.products[id];
    const months = snapTenure(id, tenureMonths);
    const inst = calcInstalment(amount, p.ratePct, months);
    return {
      id,
      p,
      name: islamic ? p.islamicName : p.defaultName,
      months,
      inst,
      total: inst * months,
      match: hasRecommendation ? rec?.ranked.find((o) => o.productId === id)?.matchPct : undefined,
    };
  });
  const lowest = Math.min(...cols.map((c) => c.inst));

  const rows: { label: string; cell: (c: (typeof cols)[number]) => ReactNode }[] = [
    ...(hasRecommendation ? [{ label: 'AI match', cell: (c: (typeof cols)[number]) => <span className="font-semibold text-primary">{c.match}%</span> }] : []),
    { label: 'Rate from', cell: (c) => <span className="font-semibold">{c.p.ratePct}% p.a.</span> },
    { label: 'Est. monthly instalment', cell: (c) => (
      <span className={`font-semibold tabular-nums ${c.inst === lowest ? 'text-success' : ''}`}>
        {formatRMDecimal(c.inst)}
        {c.inst === lowest && <span className="ml-1 text-12 font-medium">lowest</span>}
      </span>
    ) },
    { label: 'Total repayment', cell: (c) => <span className="tabular-nums">{formatRM(Math.round(c.total))}</span> },
    { label: 'Total interest / profit', cell: (c) => <span className="tabular-nums">{formatRM(Math.round(c.total - amount))}</span> },
    { label: 'Tenure used', cell: (c) => `${c.months} months` },
    { label: 'Tenure options', cell: (c) => `${(c.p.tenures as readonly number[]).join(', ')} months` },
    { label: 'Amount', cell: (c) => `${formatRM(c.p.minAmount)} – ${formatRM(c.p.maxAmount)}` },
    { label: 'Repayment', cell: (c) => DETAILS[c.id].repayment },
    { label: 'Drawdown', cell: (c) => DETAILS[c.id].drawdown },
    { label: 'Best for', cell: (c) => DETAILS[c.id].bestFor },
    { label: 'Islamic option', cell: (c) => c.p.islamicName },
  ];

  return (
    <>
      <button
        type="button"
        data-testid="compare-open"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-surface px-4 text-14 font-semibold text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Scale className="h-4 w-4" aria-hidden="true" /> Compare facilities
      </button>

      <SheetModal
        open={open}
        onClose={() => setOpen(false)}
        title="Compare facilities"
        description={`At ${formatRM(amount)} over about ${tenureMonths} months. Indicative figures; your offer confirms the final terms.`}
        maxWidthClass="sm:max-w-4xl"
      >
        <div className="-mx-1 overflow-x-auto" data-testid="compare-table">
          <table className="w-full min-w-[640px] border-collapse text-14">
            <thead>
              <tr>
                <th className="w-40 p-2" />
                {cols.map((c, i) => (
                  <th
                    key={c.id}
                    className={`p-2 text-left align-bottom ${c.id === selectedId ? 'rounded-t-xl bg-primary-soft/60' : ''}`}
                  >
                    {hasRecommendation && i === 0 && (
                      <span className="mb-1 inline-block rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                        Best match
                      </span>
                    )}
                    <span className="block text-14 font-bold leading-snug text-ink">{c.name}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-line">
                  <th scope="row" className="p-2 text-left text-12 font-medium text-muted">
                    {r.label}
                  </th>
                  {cols.map((c) => (
                    <td key={c.id} className={`p-2 align-top text-ink ${c.id === selectedId ? 'bg-primary-soft/60' : ''}`}>
                      {r.cell(c)}
                    </td>
                  ))}
                </tr>
              ))}
              <tr className="border-t border-line">
                <td className="p-2" />
                {cols.map((c) => (
                  <td key={c.id} className={`p-2 ${c.id === selectedId ? 'rounded-b-xl bg-primary-soft/60' : ''}`}>
                    {c.id === selectedId ? (
                      <span className="inline-flex min-h-[40px] items-center gap-1.5 text-14 font-semibold text-primary">
                        <Check className="h-4 w-4" aria-hidden="true" /> Selected
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`compare-select-${c.id}`}
                        disabled={!hasRecommendation}
                        onClick={() => {
                          onSelect(c.id);
                          setOpen(false);
                        }}
                        className="min-h-[40px] rounded-xl bg-primary px-4 text-14 font-semibold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Select
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {!hasRecommendation && (
          <p className="mt-3 text-12 text-muted">Choose what the financing is for to see your AI match and select a facility.</p>
        )}
      </SheetModal>
    </>
  );
}
