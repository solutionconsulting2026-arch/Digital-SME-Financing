import { useEffect, useMemo, useState } from 'react';
import { Lightbulb, Sparkles } from 'lucide-react';
import { theme } from '../../theme';
import { useDraftStore } from '../../store/draftStore';
import { REQUIREMENT_EXAMPLES, recommendProduct } from '../../lib/productAdvisor';
import { inputBaseClass } from '../../components/Field';

/**
 * The customer describes the need in their own words; the AI advisor picks the
 * facility. There is no product picker: the recommendation is saved to the draft
 * and goes to the CRM lead.
 */
export function AiProductAdvisor() {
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
    }, 650);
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

  const hasInput = debounced.trim().length >= 8;

  useEffect(() => {
    if (!hasInput) return;
    if (draft.productId !== rec.productId || draft.concept !== rec.concept) {
      setProductAndConcept(rec.productId, rec.concept);
    }
    const patch: Record<string, number> = {};
    if (draft.financing.aiConfidence !== rec.confidence) patch.aiConfidence = rec.confidence;
    if (draft.financing.tenureMonths !== rec.suggestedTenureMonths) patch.tenureMonths = rec.suggestedTenureMonths;
    if (Object.keys(patch).length) updateFinancing(patch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInput, rec]);

  const product = theme.products[rec.productId];
  const name = rec.concept === 'ISLAMIC' ? product.islamicName : product.defaultName;

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="requirement" className="block text-14 font-medium text-ink">
          Tell us what you need the financing for <span className="text-primary">*</span>
        </label>
        <p className="mt-0.5 text-12 text-muted">
          In your own words. Our AI advisor reads it with your SSM and CTOS profile and recommends the right facility.
        </p>
        <textarea
          id="requirement"
          rows={3}
          maxLength={400}
          value={requirement}
          onChange={(e) => updateFinancing({ requirement: e.target.value })}
          placeholder="e.g. We won a 6-month supply contract and need to buy raw materials before the customer pays"
          className={`${inputBaseClass} mt-2 min-h-[88px] py-2.5`}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {REQUIREMENT_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => updateFinancing({ requirement: ex })}
              className="rounded-full border border-line bg-bg px-3 py-1.5 text-12 text-ink hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <div
        data-testid="ai-recommendation"
        aria-live="polite"
        className="rounded-xl border border-primary/25 bg-gradient-to-br from-primary-soft/60 to-surface p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-12 font-semibold uppercase tracking-wide text-primary">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            AI product recommendation
          </span>
          {hasInput && !thinking && (
            <span className="rounded-full bg-surface px-2.5 py-1 text-12 font-semibold text-primary tabular-nums border border-primary/20">
              {rec.confidence}% match
            </span>
          )}
        </div>

        {!hasInput ? (
          <p className="mt-3 text-14 text-muted">
            Describe your need above and we will recommend a facility. You do not need to choose a product.
          </p>
        ) : thinking ? (
          <div className="mt-3 space-y-2" aria-label="Analysing your need">
            <p className="text-14 text-muted">Reading your need, SSM sector and CTOS profile…</p>
            <div className="h-2 w-2/3 animate-pulse rounded bg-primary/15" />
            <div className="h-2 w-1/2 animate-pulse rounded bg-primary/15" />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div>
              <p className="text-22 font-bold text-ink" data-testid="ai-product-name">{name}</p>
              <p className="text-14 text-muted">
                {product.summary} From <span className="font-semibold text-primary">{product.ratePct}% p.a.</span>
              </p>
            </div>
            {rec.signals.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {rec.signals.map((s) => (
                  <span
                    key={s.label}
                    className={`rounded-full px-2.5 py-1 text-12 font-medium ${
                      s.product === rec.productId ? 'bg-primary text-white' : 'bg-bg text-muted border border-line'
                    }`}
                  >
                    {s.label}
                  </span>
                ))}
              </div>
            )}
            <ul className="space-y-1.5 text-14 text-ink">
              {rec.reasons.map((r) => (
                <li key={r} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            {rec.alternative && (
              <p className="flex gap-2 rounded-lg bg-surface/80 p-2.5 text-12 text-muted border border-line">
                <Lightbulb className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                {rec.alternative.why}
              </p>
            )}
            <p className="text-12 text-muted">
              Indicative only. Your Relationship Manager confirms the final facility after credit assessment.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
