import { describe, expect, it } from 'vitest';
import { recommendProduct } from './productAdvisor';

const base = { purpose: 'Working capital', amount: 500000, tenureMonths: 60, incorporationDate: '2019-03-14' };

describe('recommendProduct', () => {
  it('recommends the revolving line for stock and receivables', () => {
    const r = recommendProduct({ ...base, tenureMonths: 24, requirement: 'Buy raw materials for a new contract, paid in 90 days by invoice' });
    expect(r.productId).toBe('WC_LINE');
    expect(r.signals.map((s) => s.label)).toContain('Stock / inventory');
  });

  it('recommends the BNM fund for automation and solar', () => {
    const r = recommendProduct({ ...base, purpose: 'Purchase of equipment', requirement: 'Install a CNC machine and solar panels at our factory' });
    expect(r.productId).toBe('TL_BNM');
    expect(r.confidence).toBeGreaterThanOrEqual(62);
  });

  it('recommends the term loan for expansion and picks Islamic when asked', () => {
    const r = recommendProduct({ ...base, purpose: 'Business expansion', requirement: 'Open a second outlet and renovate it, shariah compliant please' });
    expect(r.productId).toBe('TL_ONLINE');
    expect(r.concept).toBe('ISLAMIC');
  });

  it('keeps the tenure within the recommended product', () => {
    const r = recommendProduct({ ...base, tenureMonths: 84, requirement: 'Revolving line for supplier payments and payroll' });
    expect(r.productId).toBe('WC_LINE');
    expect(r.suggestedTenureMonths).toBe(60);
  });

  it('ranks all four facilities, best match first', () => {
    const r = recommendProduct({ ...base, purpose: 'Purchase of equipment', requirement: 'Install a CNC machine and solar panels at our factory' });
    expect(r.ranked.map((o) => o.productId)[0]).toBe('TL_BNM');
    expect(new Set(r.ranked.map((o) => o.productId)).size).toBe(4);
    expect(r.ranked[0].matchPct).toBe(r.confidence);
    expect(r.ranked[1].matchPct).toBeLessThan(r.ranked[0].matchPct);
    expect(r.ranked[2].matchPct).toBeLessThanOrEqual(r.ranked[1].matchPct);
  });
  it('recommends property financing for buying premises', () => {
    const r = recommendProduct({ ...base, requirement: 'Buy a shop office instead of renting', purpose: 'Purchase of property', tenureMonths: 180 });
    expect(r.productId).toBe('PROPERTY');
  });
});
