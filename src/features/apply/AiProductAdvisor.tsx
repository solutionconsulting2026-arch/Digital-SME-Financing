import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lightbulb, Sparkles } from 'lucide-react';
import { theme } from '../../theme';
import { formatRMDecimal } from '../../lib/format';
import { calcInstalment } from '../../lib/finance';
import { useDraftStore } from '../../store/draftStore';
import { REQUIREMENT_EXAMPLES, recommendProduct, type Recommendation } from '../../lib/productAdvisor';
import { inputBaseClass } from '../../components/Field';

export const MIN_REQUIREMENT = 8;

/**
 * Runs the AI advisor on the draft and saves its pick. The customer never picks a
 * product: the recommendation is what goes to the CRM lead.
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
    if (draft.productId !== rec.productId || draft.concept !== rec.concept) setProductAndConcept(rec.productId, rec.concept);
    const patch: Record<string, number> = {};
    if (draft.financing.aiConfidence !== rec.confidence) patch.aiConfidence = rec.confidence;
    if (draft.financing.tenureMonths !== rec.suggestedTenureMonths) patch.tenureMonths = rec.suggestedTenureMonths;
    if (Object.keys(patch).length) updateFinancing(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInput, rec, thinking]);

  return { rec, hasInput, thinking, ready: hasInput && !thinking };
}

/** The customer's own words about the need, with example prompts. */
export function RequirementField() {
  const requirement = useDraftStore((s) => s.draft.financing.requirement) || '';
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  return (
    <div>
      <label htmlFor="requirement" className="block text-14 font-medium text-ink">
        Tell us what you need the financing for <span className="text-primary">*</span>
      </label>
      <p className="mt-0.5 text-12 text-muted">In your own words. No need to know our product names.</p>
      <textarea
        id="requirement"
        rows={4}
        maxLength={400}
        value={requirement}
        onChange={(e) => updateFinancing({ requirement: e.target.value })}
        placeholder="e.g. We won a 6-month supply contract and need to buy raw materials before the customer pays"
        className={`${inputBaseClass} mt-2 min-h-[110px] py-2.5`}
      />
      <p className="mt-2 text-12 text-muted">Try an example:</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {REQUIREMENT_EXAMPLES.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => updateFinancing({ requirement: ex })}
            className="rounded-full border border-line bg-bg px-3 py-1.5 text-left text-12 text-ink hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {ex}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The recommendation, given a screen's worth of room. */
export function RecommendationPanel({
  rec,
  hasInput,
  thinking,
  amount,
  tenureMonths,
}: {
  rec: Recommendation;
  hasInput: boolean;
  thinking: boolean;
  amount: number;
  tenureMonths: number;
}) {
  const product = theme.products[rec.productId];
  const name = rec.concept === 'ISLAMIC' ? product.islamicName : product.defaultName;
  const instalment = calcInstalment(amount, product.ratePct, tenureMonths);

  return (
    <section
      data-testid="ai-recommendation"
      aria-live="polite"
      className="overflow-hidden rounded-card border border-primary/25 bg-surface shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 bg-primary px-5 py-3 text-white">
        <span className="inline-flex items-center gap-1.5 text-12 font-semibold uppercase tracking-wide">
          <Sparkles className="h-4 w-4" aria-hidden="true" /> AI recommendation
        </span>
        {hasInput && !thinking && (
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-12 font-semibold tabular-nums">
            {rec.confidence}% match
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6">
        {!hasInput ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Sparkles className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-16 font-semibold text-ink">Your facility appears here</p>
            <p className="mt-1 text-14 text-muted">
              Describe your need and our AI matches it with your SSM sector and CTOS profile.
            </p>
          </div>
        ) : thinking ? (
          <div className="space-y-3 py-4" aria-label="Analysing your need">
            <p className="text-14 text-muted">Reading your need, SSM sector and CTOS profile…</p>
            <div className="h-6 w-3/4 animate-pulse rounded bg-primary/10" />
            <div className="h-3 w-full animate-pulse rounded bg-primary/10" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-primary/10" />
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-12 text-muted">Recommended for you</p>
              <p className="mt-0.5 text-22 font-bold text-ink" data-testid="ai-product-name">{name}</p>
              <p className="mt-1 text-14 text-muted">{product.summary}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-bg p-3.5">
              <div>
                <p className="text-12 text-muted">Indicative rate</p>
                <p className="text-16 font-bold text-primary tabular-nums">from {product.ratePct}% p.a.</p>
              </div>
              <div>
                <p className="text-12 text-muted">Est. monthly</p>
                <p className="text-16 font-bold text-ink tabular-nums">{formatRMDecimal(instalment)}</p>
              </div>
            </div>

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

            <ul className="space-y-2 text-14 text-ink">
              {rec.reasons.map((r) => (
                <li key={r} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>

            {rec.alternative && (
              <p className="flex gap-2 rounded-lg border border-line bg-bg p-3 text-12 text-muted">
                <Lightbulb className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                {rec.alternative.why}
              </p>
            )}
            <p className="text-12 text-muted">
              Indicative only. Your Relationship Manager confirms the facility after credit assessment.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
