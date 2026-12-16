import { describe, expect, it } from 'vitest';
import { useDraftStore } from '../store/draftStore';
import { leadFields } from './crm';

describe('CRM lead fields', () => {
  it('sends sector, sub-industry, place, financials and rate', () => {
    const s = useDraftStore.getState();
    s.updateCompany({
      msic: { code: '71102', description: 'Engineering activities and related technical consultancy' },
      registeredAddress: 'No. 12, Jalan Maju Jaya, Taman Maju Jaya, 55100 Kuala Lumpur',
      operatingAddress: '',
      financialYear: '2025',
      totalAssets: '2950000',
      annualTurnover: '3615000',
    });
    const f = leadFields();
    expect(f).toMatchObject({
      industry: 'Professional, Scientific & Technical Activities',
      businessSector: 'Professional, Scientific & Technical Activities',
      subIndustry: 'Engineering activities and related technical consultancy',
      financialYear: '2025',
      totalAssets: 2950000,
      turnover: 3615000,
      city: 'Kuala Lumpur',
      state: 'W.P. Kuala Lumpur',
      zipCode: '55100',
      country: 'Malaysia',
      interestRate: 5.5,
    });
  });
});
