import { describe, expect, it } from 'vitest';
import { ltvPct, maxFinancing, propertyComplete } from './property';

describe('property financing', () => {
  it('computes LTV and the 90% cap', () => {
    expect(ltvPct(1_350_000, 1_500_000)).toBe(90);
    expect(ltvPct(500_000, 0)).toBeUndefined();
    expect(maxFinancing(1_500_000)).toBe(1_350_000);
  });
  it('needs type, address, price and title', () => {
    expect(propertyComplete({ type: 'Shop office', address: 'No. 1, Jalan Maju', purchasePrice: 1, titleType: 'Strata title', tenure: 'Freehold' })).toBe(true);
    expect(propertyComplete({ type: '', address: '', purchasePrice: 0, titleType: '', tenure: 'Freehold' })).toBe(false);
  });
});
