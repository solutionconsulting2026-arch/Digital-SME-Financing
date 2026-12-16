import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import { theme, type ProductId } from '../../theme';
import { formatRMDecimal } from '../../lib/format';
import { calcInstalment } from '../../lib/finance';
import { useDraftStore } from '../../store/draftStore';
import { NEED_OPTIONS, recommendProduct, snapTenure, type Recommendation } from '../../lib/productAdvisor';
import { inputBaseClass } from '../../components/Field';

export const MIN_REQUIREMENT = 8;

/**
 * Runs the AI advisor on the draft. The best match is preselected; the applicant
 * can choose another of the ranked facilities. Their choice is what is applied for,
 * and the CRM lead also records the AI's best match.
 */
export function useAiRecommendation() {
  const draft = useDraftStore((s) => s.draft);
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  const setProductAndConcept = useDraftStore((s) => s.setProductAndConcept);

  const requirement = draft.financing.requirement || '';
  const [thinking, setThinking] = useState(false);
  const [debounced, setDebounced] = useState(requirement);

  useEffect(() => {
    setThinking(true);
    const t = setTimeout(() => {
      setDebounced(requirement);
      setThinking(false);
    }, 700);
    return () => clearTimeout(t);
  }, [requirement, draft.financing.purpose, draft.financing.amount, draft.financing.tenureMonths]);

  const rec = useMemo(
    () =>
      recommendProduct({
        requirement: debounced,
        purpose: draft.financing.purpose,
        amount: draft.financing.amount,
        tenureMonths: draft.financing.tenureMonths,
        msicDescription: draft.company.msic?.description,
        incorporationDate: draft.company.incorporationDate || draft.business.incorporationDate,
      }),
    [debounced, draft.financing.purpose, draft.financing.amount, draft.financing.tenureMonths, draft.company.msic?.description, draft.company.incorporationDate, draft.business.incorporationDate]
  );

  const hasInput = debounced.trim().length >= MIN_REQUIREMENT;

  useEffect(() => {
    if (!hasInput) {
      // No need described (or it was cleared): no recommendation stands.
      if (draft.financing.aiConfidence && !thinking) updateFinancing({ aiConfidence: undefined });
      return;
    }
    const chosen = draft.financing.chosenProductId;
    const selected = rec.ranked.find((o) => o.productId === chosen) ?? rec.ranked[0];
    if (draft.productId !== selected.productId || draft.concept !== rec.concept) setProductAndConcept(selected.productId, rec.concept);
    const patch: Record<string, unknown> = {};
    if (draft.financing.aiConfidence !== selected.matchPct) patch.aiConfidence = selected.matchPct;
    if (draft.financing.aiBestProductId !== rec.productId) patch.aiBestProductId = rec.productId;
    const tenure = selected.productId === rec.productId ? rec.suggestedTenureMonths : snapTenure(selected.productId, draft.financing.tenureMonths);
    if (draft.financing.tenureMonths !== tenure) patch.tenureMonths = tenure;
    if (Object.keys(patch).length) updateFinancing(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInput, rec, thinking, draft.financing.chosenProductId]);

  return { rec, hasInput, thinking, ready: hasInput && !thinking };
}

const OTHER = '__other__';
const ALL_NEEDS = NEED_OPTIONS.flatMap((g) => g.options.map((o) => ({ option: o, purpose: g.purpose })));

/** What the financing is for: a dropdown of common needs, or the customer's own words. */
export function RequirementField() {
  const requirement = useDraftStore((s) => s.draft.financing.requirement) || '';
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  const known = ALL_NEEDS.find((n) => n.option === requirement);
  // "Something else" stays open while the customer types, even before they have typed anything.
  const [other, setOther] = useState(!!requirement && !known);
  const value = known ? known.option : other ? OTHER : '';

  return (
    <div>
      <label htmlFor="requirement" className="block text-14 font-medium text-ink">
        What do you need the financing for? <span className="text-primary">*</span>
      </label>
      <p className="mt-0.5 text-12 text-muted">Pick the closest match. Our AI recommends the facility from it.</p>
      <select
        id="requirement"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === OTHER) {
            setOther(true);
            updateFinancing({ requirement: '', chosenProductId: undefined });
            return;
          }
          setOther(false);
          const need = ALL_NEEDS.find((n) => n.option === v);
          updateFinancing({
            requirement: v,
            chosenProductId: undefined,
            ...(need ? { purpose: need.purpose } : {}),
          });
        }}
        className={`${inputBaseClass} mt-2`}
      >
        <option value="" disabled>
          Select what the financing is for
        </option>
        {NEED_OPTIONS.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.options.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={OTHER}>Something else (describe it)</option>
      </select>

      {value === OTHER && (
        <div className="mt-3">
          <label htmlFor="requirement-other" className="block text-14 font-medium text-ink">
            Describe your need <span className="text-primary">*</span>
          </label>
          <textarea
            id="requirement-other"
            rows={3}
            maxLength={400}
            value={requirement}
            onChange={(e) => updateFinancing({ requirement: e.target.value, chosenProductId: undefined })}
            placeholder="e.g. We won a 6-month supply contract and need to buy raw materials before the customer pays"
            className={`${inputBaseClass} mt-1.5 min-h-[90px] py-2.5`}
          />
        </div>
      )}
    </div>
  );
}

/** The AI's ranked facilities; the best match is preselected and the applicant chooses one. */
export function RecommendationPanel({
  rec,
  hasInput,
  thinking,
  amount,
  tenureMonths,
  selectedId,
  onSelect,
}: {
  rec: Recommendation;
  hasInput: boolean;
  thinking: boolean;
  amount: number;
  tenureMonths: number;
  selectedId: ProductId;
  onSelect: (id: ProductId) => void;
}) {
  const nameOf = (id: ProductId) =>
    rec.concept === 'ISLAMIC' ? theme.products[id].islamicName : theme.products[id].defaultName;
  const selected = rec.ranked.find((o) => o.productId === selectedId) ?? rec.ranked[0];

  return (
    <section
      data-testid="ai-recommendation"
      aria-live="polite"
      className="overflow-hidden rounded-card border border-primary/25 bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 bg-primary px-5 py-3 text-white">
        <span className="inline-flex items-center gap-1.5 text-12 font-semibold uppercase tracking-wide">
          <Sparkles className="h-4 w-4" aria-hidden="true" /> AI recommendations
        </span>
        {hasInput && !thinking && (
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-12 font-semibold tabular-nums">
            {selected.matchPct}% match
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5">
        {!hasInput ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-16 font-semibold text-ink">Your best-fit facilities appear here</p>
            <p className="mt-1 text-14 text-muted">
              Choose what the financing is for and our AI ranks our facilities against it, your SSM sector and CTOS profile.
            </p>
          </div>
        ) : thinking ? (
          <div className="space-y-3 py-4" aria-label="Analysing your need">
            <p className="text-14 text-muted">Reading your need, SSM sector and CTOS profile…</p>
            {[0, 1, 2].map((k) => (
              <div key={k} className="h-16 w-full animate-pulse rounded-xl bg-primary/10" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {rec.signals.length > 0 && (
              <div>
                <p className="text-12 font-medium text-muted">What we picked up</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {rec.signals.map((s) => (
                    <span
                      key={s.label}
                      className={`rounded-full px-2.5 py-1 text-12 font-medium ${
                        s.product === rec.productId ? 'bg-primary text-white' : 'border border-line bg-bg text-muted'
                      }`}
                    >
                      {s.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div role="radiogroup" aria-label="Recommended facilities" className="space-y-2.5">
              {rec.ranked.map((o, i) => {
                const product = theme.products[o.productId];
                const isSel = o.productId === selected.productId;
                const months = isSel ? tenureMonths : snapTenure(o.productId, tenureMonths);
                const instalment = calcInstalment(amount, product.ratePct, months);
                return (
                  <button
                    key={o.productId}
                    type="button"
                    role="radio"
                    aria-checked={isSel}
                    onClick={() => onSelect(o.productId)}
                    data-testid={`ai-option-${o.productId}`}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      isSel ? 'border-primary bg-primary-soft/40 ring-1 ring-primary' : 'border-line bg-surface hover:border-primary/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          isSel ? 'border-primary' : 'border-line'
                        }`}
                        aria-hidden="true"
                      >
                        {isSel && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {i === 0 && (
                            <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
                              Best match
                            </span>
                          )}
                          <span className="text-12 font-semibold tabular-nums text-primary">{o.matchPct}% match</span>
                        </span>
                        <span
                          className="mt-1 block text-16 font-bold text-ink"
                          {...(isSel ? { 'data-testid': 'ai-product-name' } : {})}
                        >
                          {nameOf(o.productId)}
                        </span>
                        <span className="mt-0.5 block text-12 text-muted">{o.fit}</span>
                        <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-12">
                          <span className="text-muted">
                            from <span className="font-semibold text-ink tabular-nums">{product.ratePct}% p.a.</span>
                          </span>
                          <span className="text-muted">
                            est. <span className="font-semibold text-ink tabular-nums">{formatRMDecimal(instalment)}</span>/month
                          </span>
                        </span>
                      </span>
                    </div>
                    {isSel && i === 0 && rec.reasons.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-primary/15 pt-3 text-12 text-ink">
                        {rec.reasons.map((r) => (
                          <li key={r} className="flex gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="text-12 text-muted">
              Indicative only. Your Relationship Manager confirms the facility after credit assessment.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
