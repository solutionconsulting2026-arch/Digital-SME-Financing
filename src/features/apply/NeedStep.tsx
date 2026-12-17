import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Target } from 'lucide-react';
import { theme } from '../../theme';
import { api } from '../../lib/api';
import { useDraftStore } from '../../store/draftStore';
import { AppShell } from '../../app/AppShell';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { MoneySlider } from '../../components/MoneySlider';
import { MIN_REQUIREMENT, RecommendationPanel, RequirementField, useAiRecommendation } from './AiProductAdvisor';
import { CompareProducts } from './CompareProducts';
import { PropertySection } from './PropertySection';
import { MAX_LTV_PCT, ltvPct, propertyComplete } from '../../lib/property';

const PURPOSES = ['Working capital', 'Purchase of equipment', 'Purchase of property', 'Business expansion', 'Refinancing', 'Other'];

/**
 * Step 3: the customer says how much, for how long and what for. The AI advisor
 * ranks the facilities on the same screen and the applicant selects one.
 */
export function NeedStep() {
  const navigate = useNavigate();
  const draft = useDraftStore((s) => s.draft);
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  const setStep = useDraftStore((s) => s.setStep);
  const [saving, setSaving] = useState(false);
  const { rec, hasInput, thinking, ready } = useAiRecommendation();

  const product = theme.products[draft.productId];
  const isPurposeValid =
    draft.financing.purpose !== 'Other' || (draft.financing.purposeOther || '').trim().length > 0;
  const isProperty = draft.productId === 'PROPERTY';
  const ltv = ltvPct(draft.financing.amount, draft.financing.property?.purchasePrice || 0);
  const isPropertyValid = !isProperty || (propertyComplete(draft.financing.property) && (ltv ?? 0) <= MAX_LTV_PCT);
  const canContinue =
    isPurposeValid &&
    isPropertyValid && (draft.financing.requirement || '').trim().length >= MIN_REQUIREMENT && ready;

  const handleContinue = async () => {
    if (!canContinue) return;
    setSaving(true);
    setStep('review');
    await api.saveDraft(useDraftStore.getState().draft).catch(() => {});
    setSaving(false);
    navigate('/apply/review');
  };

  const continueButton = (fullWidth?: boolean) => (
    <Button size="lg" fullWidth={fullWidth} loading={saving} disabled={!canContinue} onClick={handleContinue}>
      Continue with selected facility
      <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Button>
  );

  return (
    <AppShell showStepper currentStepIndex={2} stickyMobileCta={continueButton(true)}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="flex items-center gap-2 text-28 font-bold text-ink">
            <Target className="h-6 w-6 text-primary" aria-hidden="true" />
            What do you need?
          </h1>
          <p className="mt-1 text-16 text-muted">
            Tell us the amount and what it is for. Our AI ranks the facilities that fit; pick the one you want.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7 space-y-6">
          <section className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-5">
            <RequirementField />

            <MoneySlider
              id="financing-amount"
              label="Financing amount"
              value={draft.financing.amount}
              min={product.minAmount}
              max={product.maxAmount}
              step={10000}
              onChange={(amount) => updateFinancing({ amount })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field id="tenure" label="Preferred tenure" required>
                <select
                  id="tenure"
                  value={draft.financing.tenureMonths}
                  onChange={(e) => updateFinancing({ tenureMonths: Number(e.target.value) })}
                  className={inputBaseClass}
                >
                  {(product.tenures as readonly number[]).map((m) => (
                    <option key={m} value={m}>
                      {m} months ({m / 12} {m === 12 ? 'year' : 'years'})
                    </option>
                  ))}
                </select>
              </Field>
              <Field id="purpose" label="Purpose of financing" required>
                <select
                  id="purpose"
                  value={draft.financing.purpose}
                  onChange={(e) => updateFinancing({ purpose: e.target.value })}
                  className={inputBaseClass}
                >
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {draft.financing.purpose === 'Other' && (
              <Field id="purpose-other" label="Please specify purpose" required>
                <input
                  id="purpose-other"
                  type="text"
                  value={draft.financing.purposeOther || ''}
                  onChange={(e) => updateFinancing({ purposeOther: e.target.value })}
                  placeholder="Describe how the financing will be used"
                  className={inputBaseClass}
                />
              </Field>
            )}
          </section>

          {isProperty && <PropertySection />}
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-4">
            <RecommendationPanel
              rec={rec}
              hasInput={hasInput}
              thinking={thinking}
              amount={draft.financing.amount}
              tenureMonths={draft.financing.tenureMonths}
              selectedId={draft.productId}
              onSelect={(id) => updateFinancing({ chosenProductId: id === rec.productId ? undefined : id })}
            />
            <CompareProducts
              rec={rec}
              hasRecommendation={ready}
              amount={draft.financing.amount}
              tenureMonths={draft.financing.tenureMonths}
              selectedId={draft.productId}
              onSelect={(id) => updateFinancing({ chosenProductId: id === rec.productId ? undefined : id })}
            />
          </div>
        </div>

        <div className="hidden sm:flex items-center justify-between pt-2">
          <Button variant="ghost" onClick={() => navigate('/apply/details')}>
            Back
          </Button>
          {continueButton()}
        </div>
      </div>
    </AppShell>
  );
}
