import type { PropertyDetails } from '../types/api';

export const PROPERTY_TYPES = [
  'Shop office',
  'Office unit (strata)',
  'Factory (detached / semi-detached)',
  'Terrace factory',
  'Warehouse',
  'Industrial land',
];

export const TITLE_TYPES = ['Individual title', 'Strata title', 'Master title'];

/** Maximum margin of financing on business premises. */
export const MAX_LTV_PCT = 90;

export function emptyProperty(): PropertyDetails {
  return { type: '', address: '', purchasePrice: 0, titleType: '', tenure: 'Freehold' };
}

/** Loan-to-value in %, one decimal; undefined until a price is given. */
export function ltvPct(amount: number, price: number) {
  return price > 0 ? Math.round((amount / price) * 1000) / 10 : undefined;
}

/** Largest financing amount within the margin, rounded down to RM 1,000. */
export function maxFinancing(price: number) {
  return Math.floor((price * MAX_LTV_PCT) / 100 / 1000) * 1000;
}

export function propertyComplete(p?: PropertyDetails) {
  return !!p && !!p.type && p.address.trim().length >= 10 && p.purchasePrice > 0 && !!p.titleType;
}

/** One line for the CRM and the review screen. */
export function propertySummary(p: PropertyDetails, amount: number) {
  const ltv = ltvPct(amount, p.purchasePrice);
  return `${p.type}, ${p.titleType} (${p.tenure}), price RM${p.purchasePrice.toLocaleString('en-MY')}${
    ltv !== undefined ? `, LTV ${ltv}%` : ''
  }, ${p.address}`;
}
