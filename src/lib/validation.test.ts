import { describe, expect, it } from 'vitest';
import { calcInstalment, scorecardFor } from './finance';
import { formatMYPhone, formatRM, formatRMDecimal, maskNRIC } from './format';
import { isValidBRN, isValidMYMobile, isValidNRIC } from './validation';

describe('validation utilities', () => {
  it('validates Malaysian 12-digit SSM BRNs', () => {
    expect(isValidBRN('201901031904')).toBe(true);
    expect(isValidBRN('195006000001')).toBe(true);
    expect(isValidBRN('194901000001')).toBe(false); // year < 1950
    expect(isValidBRN('209901000001')).toBe(false); // future year
    expect(isValidBRN('201909031904')).toBe(false); // invalid entity code 09
    expect(isValidBRN('20190103190')).toBe(false); // 11 digits
  });

  it('validates Malaysian NRIC format, calendar date, and PB range', () => {
    expect(isValidNRIC('850312-10-5482')).toBe(true);
    expect(isValidNRIC('880515-14-5678')).toBe(true);
    expect(isValidNRIC('850230-10-5482')).toBe(false); // Feb 30 invalid
    expect(isValidNRIC('850312-18-5482')).toBe(false); // PB 18 invalid
    expect(isValidNRIC('850312-10-548')).toBe(false);
  });

  it('validates and formats Malaysian mobile numbers', () => {
    expect(isValidMYMobile('+60 12-345 6789')).toBe(true);
    expect(isValidMYMobile('+60 11-2345 6789')).toBe(true);
    expect(isValidMYMobile('+60 12-345')).toBe(false);
    expect(formatMYPhone('0123456789')).toBe('+60 12-345 6789');
    expect(formatMYPhone('601123456789')).toBe('+60 11-2345 6789');
  });

  it('formats RM amounts and masks NRIC', () => {
    expect(formatRM(1234567)).toBe('RM 1,234,567');
    expect(formatRMDecimal(9550.5)).toBe('RM 9,550.50');
    expect(maskNRIC('850312-10-5482')).toBe('850312-••-••82');
  });
});

describe('finance utilities', () => {
  it('calculates annuity monthly instalment accurately', () => {
    // RM 500,000 at 5.5% p.a. over 60 months
    const instalment = calcInstalment(500000, 5.5, 60);
    expect(instalment).toBeCloseTo(9550.58, 2);
    expect(calcInstalment(120000, 0, 12)).toBe(10000);
  });

  it('routes scorecard correctly based on amount threshold', () => {
    expect(scorecardFor(50000)).toBe('SME_FAST_200K');
    expect(scorecardFor(200000)).toBe('SME_FAST_200K');
    expect(scorecardFor(200001)).toBe('IPINTAS');
    expect(scorecardFor(500000)).toBe('IPINTAS');
  });
});
