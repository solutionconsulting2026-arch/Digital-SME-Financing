import { extractMYPhoneDigits } from './validation';

/**
 * Formats Malaysian phone number as +60 12-345 6789 (or +60 11-2345 6789).
 */
export function formatMYPhone(phone: string): string {
  const digits = extractMYPhoneDigits(phone);
  if (!digits) return '+60 ';
  if (digits.length <= 2) return `+60 ${digits}`;
  if (digits.length <= 5) return `+60 ${digits.slice(0, 2)}-${digits.slice(2)}`;
  if (digits.length <= 9) {
    return `+60 ${digits.slice(0, 2)}-${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return `+60 ${digits.slice(0, 2)}-${digits.slice(2, 6)} ${digits.slice(6, 10)}`;
}

/**
 * Formats currency amount without decimals: RM 1,234,567
 */
export function formatRM(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `RM ${rounded.toLocaleString('en-MY')}`;
}

/**
 * Formats currency amount with two decimals for monthly instalments: RM 9,550.58
 */
export function formatRMDecimal(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `RM ${safe.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Masks NRIC as 850312-••-••82
 */
export function maskNRIC(nric: string): string {
  const digits = nric.replace(/\D/g, '');
  if (digits.length < 12) return nric;
  return `${digits.slice(0, 6)}-••-••${digits.slice(10, 12)}`;
}

/**
 * Formats ISO date string into "08 Dec 2026"
 */
export function formatDisplayDate(isoDate: string): string {
  if (!isoDate) return '';
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats ISO timestamp into "08 Dec 2026, 3:14 pm"
 */
export function formatDisplayDateTime(isoTimestamp: string): string {
  if (!isoTimestamp) return '';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  const datePart = formatDisplayDate(isoTimestamp);
  const timePart = dt
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase();
  return `${datePart}, ${timePart}`;
}
