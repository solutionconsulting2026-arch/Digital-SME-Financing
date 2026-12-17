import { Building2 } from 'lucide-react';
import { useDraftStore } from '../../store/draftStore';
import { Field, inputBaseClass } from '../../components/Field';
import { formatRM } from '../../lib/format';
import { MAX_LTV_PCT, PROPERTY_TYPES, TITLE_TYPES, emptyProperty, ltvPct, maxFinancing } from '../../lib/property';
import type { PropertyDetails } from '../../types/api';

/** Premises being financed: shown on step 3 when SME Property Financing is selected. */
export function PropertySection() {
  const draft = useDraftStore((s) => s.draft);
  const updateFinancing = useDraftStore((s) => s.updateFinancing);
  const p = draft.financing.property || emptyProperty();
  const set = (patch: Partial<PropertyDetails>) => updateFinancing({ property: { ...p, ...patch } });

  const ltv = ltvPct(draft.financing.amount, p.purchasePrice);
  const cap = p.purchasePrice > 0 ? maxFinancing(p.purchasePrice) : undefined;
  const over = ltv !== undefined && ltv > MAX_LTV_PCT;

  return (
    <section
      data-testid="property-section"
      className="rounded-card border border-line bg-surface p-5 sm:p-6 space-y-4"
      aria-labelledby="property-heading"
    >
      <h2 id="property-heading" className="flex items-center gap-2 text-18 font-semibold text-ink">
        <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
        Property to be financed
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field id="property-type" label="Property type" required>
          <select id="property-type" value={p.type} onChange={(e) => set({ type: e.target.value })} className={inputBaseClass}>
            <option value="">Select</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field id="property-title" label="Title type" required>
          <select id="property-title" value={p.titleType} onChange={(e) => set({ titleType: e.target.value })} className={inputBaseClass}>
            <option value="">Select</option>
            {TITLE_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
      </div>

      <Field id="property-address" label="Property address" required>
        <textarea
          id="property-address"
          rows={2}
          value={p.address}
          onChange={(e) => set({ address: e.target.value })}
          placeholder="Lot / unit, street, postcode, city, state"
          className={inputBaseClass}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field id="property-price" label="Purchase price (RM)" required>
          <input
            id="property-price"
            inputMode="numeric"
            value={p.purchasePrice ? p.purchasePrice.toLocaleString('en-MY') : ''}
            onChange={(e) => set({ purchasePrice: Number(e.target.value.replace(/[^\d]/g, '')) || 0 })}
            placeholder="e.g. 1,500,000"
            className={inputBaseClass}
          />
        </Field>
        <Field id="property-tenure" label="Land tenure" required>
          <select
            id="property-tenure"
            value={p.tenure}
            onChange={(e) => set({ tenure: e.target.value as PropertyDetails['tenure'] })}
            className={inputBaseClass}
          >
            <option>Freehold</option>
            <option>Leasehold</option>
          </select>
        </Field>
        <Field id="property-sqft" label="Built-up area (sq ft)">
          <input
            id="property-sqft"
            inputMode="numeric"
            value={p.builtUpSqft ? String(p.builtUpSqft) : ''}
            onChange={(e) => set({ builtUpSqft: Number(e.target.value.replace(/[^\d]/g, '')) || undefined })}
            className={inputBaseClass}
          />
        </Field>
      </div>

      <div
        data-testid="property-ltv"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-14 ${
          over ? 'bg-red-50 text-red-800' : 'bg-primary-50 text-ink'
        }`}
      >
        <span>
          Loan-to-value: <strong>{ltv !== undefined ? `${ltv}%` : '–'}</strong> (maximum {MAX_LTV_PCT}%)
          {cap !== undefined && <> · Max financing {formatRM(cap)}</>}
        </span>
        {cap !== undefined && draft.financing.amount !== Math.min(cap, 5000000) && (
          <button
            type="button"
            className="font-semibold text-primary underline"
            onClick={() => updateFinancing({ amount: Math.max(100000, Math.min(cap, 5000000)) })}
          >
            Use {MAX_LTV_PCT}% margin
          </button>
        )}
      </div>
      {over && <p className="text-13 text-red-700">Reduce the financing amount to {MAX_LTV_PCT}% of the purchase price or less.</p>}
      <p className="text-13 text-muted">The bank will appoint a panel valuer; the final margin is based on the lower of price and market value.</p>
    </section>
  );
}
