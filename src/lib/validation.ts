const VALID_ENTITY_CODES = new Set(['01', '02', '03', '04', '05', '06']);

/**
 * Validates the new 12-digit Malaysian SSM BRN format: YYYYEENNNNNN
 * - 12 digits
 * - First 4 digits: plausible year between 1950 and the current year
 * - Digits 5–6: entity code in {01, 02, 03, 04, 05, 06}
 */
export function isValidBRN(brn: string): boolean {
  const cleaned = brn.replace(/\s|-/g, '');
  if (!/^\d{12}$/.test(cleaned)) return false;

  const year = Number(cleaned.slice(0, 4));
  const currentYear = new Date().getFullYear();
  if (year < 1950 || year > currentYear) return false;

  const entityCode = cleaned.slice(4, 6);
  if (!VALID_ENTITY_CODES.has(entityCode)) return false;

  return true;
}

export function extractBRNYear(brn: string): number | null {
  const cleaned = brn.replace(/\s|-/g, '');
  if (!/^\d{4}/.test(cleaned)) return null;
  return Number(cleaned.slice(0, 4));
}

function isValidPBCode(pb: number): boolean {
  if (pb >= 1 && pb <= 16) return true;
  if (pb >= 21 && pb <= 59) return true;
  if (pb >= 60 && pb <= 68) return true;
  if (pb === 71 || pb === 72) return true;
  if (pb >= 74 && pb <= 79) return true;
  if (pb >= 82 && pb <= 93) return true;
  if (pb === 98 || pb === 99) return true;
  return false;
}

function isValidYYMMDD(yymmdd: string): boolean {
  if (!/^\d{6}$/.test(yymmdd)) return false;
  const yy = Number(yymmdd.slice(0, 2));
  const mm = Number(yymmdd.slice(2, 4));
  const dd = Number(yymmdd.slice(4, 6));
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;

  // Determine century heuristically (1900s vs 2000s)
  const currentTwoDigitYear = new Date().getFullYear() % 100;
  const fullYear = yy <= currentTwoDigitYear ? 2000 + yy : 1900 + yy;
  const dt = new Date(fullYear, mm - 1, dd);
  return dt.getFullYear() === fullYear && dt.getMonth() === mm - 1 && dt.getDate() === dd;
}

/**
 * Validates Malaysian NRIC in format YYMMDD-PB-###G (or 12 digits normalized to that format).
 */
export function isValidNRIC(nric: string): boolean {
  const trimmed = nric.trim();
  const match = /^(\d{6})-?(\d{2})-?(\d{4})$/.exec(trimmed);
  if (!match) return false;

  const [, yymmdd, pbStr] = match;
  if (!isValidYYMMDD(yymmdd)) return false;

  const pb = Number(pbStr);
  return isValidPBCode(pb);
}

export function normalizeNRIC(nric: string): string {
  const digits = nric.replace(/\D/g, '').slice(0, 12);
  if (digits.length <= 6) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 6)}-${digits.slice(6)}`;
  return `${digits.slice(0, 6)}-${digits.slice(6, 8)}-${digits.slice(8)}`;
}

/**
 * Validates Malaysian mobile number (9 or 10 digits after +60, starting with 1).
 */
export function isValidMYMobile(phone: string): boolean {
  const digits = extractMYPhoneDigits(phone);
  return /^1\d{8,9}$/.test(digits);
}

export function extractMYPhoneDigits(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('60')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}
