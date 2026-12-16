import { describe, expect, it } from 'vitest';
import { businessSector, parseAddress } from './companyMeta';
import { NEED_OPTIONS, recommendProduct } from './productAdvisor';

describe('company meta for the CRM lead', () => {
  it('maps MSIC codes to business sectors', () => {
    expect(businessSector('71102')).toBe('Professional, Scientific & Technical Activities');
    expect(businessSector('46310')).toBe('Wholesale & Retail Trade');
    expect(businessSector('10750')).toBe('Manufacturing');
    expect(businessSector('')).toBeUndefined();
  });

  it('reads city, state and postcode from an address', () => {
    expect(parseAddress('No. 12, Jalan Maju Jaya, Taman Maju Jaya, 55100 Kuala Lumpur')).toEqual({
      city: 'Kuala Lumpur', state: 'W.P. Kuala Lumpur', zipCode: '55100', country: 'Malaysia',
    });
    expect(parseAddress('Lot 5, Jalan SS 2/55, 47300 Petaling Jaya, Selangor')).toEqual({
      city: 'Petaling Jaya', state: 'Selangor', zipCode: '47300', country: 'Malaysia',
    });
    expect(parseAddress('')).toEqual({});
  });
});

describe('need dropdown', () => {
  const base = { purpose: '', amount: 300000, tenureMonths: 60 };
  it('every option is understood by the AI advisor', () => {
    for (const g of NEED_OPTIONS) {
      for (const o of g.options) {
        const r = recommendProduct({ ...base, purpose: g.purpose, requirement: o });
        expect(r.signals.length, o).toBeGreaterThan(0);
      }
    }
  });
  it('routes typical needs to the expected facility', () => {
    const pick = (o: string, purpose: string, tenureMonths = 60) => recommendProduct({ ...base, purpose, tenureMonths, requirement: o }).productId;
    expect(pick('Bridge cash flow while customers pay their invoices', 'Working capital', 24)).toBe('WC_LINE');
    expect(pick('Install solar panels or energy-efficient equipment', 'Purchase of equipment')).toBe('TL_BNM');
    expect(pick('Open a new branch, outlet or factory', 'Business expansion')).toBe('TL_ONLINE');
    expect(pick('Refinance or consolidate existing loans', 'Refinancing')).toBe('TL_ONLINE');
  });
});
