/**
 * Business sector from an MSIC 2008 code (the section its 2-digit division falls in),
 * and city / state / postcode read from a Malaysian address, for the CRM lead.
 */

const SECTIONS: [number, number, string][] = [
  [1, 3, 'Agriculture, Forestry & Fishing'],
  [5, 9, 'Mining & Quarrying'],
  [10, 33, 'Manufacturing'],
  [35, 35, 'Electricity, Gas & Air Conditioning Supply'],
  [36, 39, 'Water Supply, Sewerage & Waste Management'],
  [41, 43, 'Construction'],
  [45, 47, 'Wholesale & Retail Trade'],
  [49, 53, 'Transportation & Storage'],
  [55, 56, 'Accommodation & Food Services'],
  [58, 63, 'Information & Communication'],
  [64, 66, 'Financial & Insurance Activities'],
  [68, 68, 'Real Estate Activities'],
  [69, 75, 'Professional, Scientific & Technical Activities'],
  [77, 82, 'Administrative & Support Services'],
  [84, 84, 'Public Administration & Defence'],
  [85, 85, 'Education'],
  [86, 88, 'Human Health & Social Work'],
  [90, 93, 'Arts, Entertainment & Recreation'],
  [94, 96, 'Other Service Activities'],
  [97, 98, 'Household Activities'],
  [99, 99, 'Extraterritorial Organisations'],
];

export function businessSector(msicCode?: string): string | undefined {
  const division = Number(String(msicCode || '').replace(/\D/g, '').slice(0, 2));
  if (!division) return undefined;
  return SECTIONS.find(([from, to]) => division >= from && division <= to)?.[2];
}

const STATES: [RegExp, string][] = [
  [/\b(w\.?\s?p\.?\s?)?kuala lumpur\b/i, 'W.P. Kuala Lumpur'],
  [/\b(w\.?\s?p\.?\s?)?putrajaya\b/i, 'W.P. Putrajaya'],
  [/\b(w\.?\s?p\.?\s?)?labuan\b/i, 'W.P. Labuan'],
  [/\bselangor\b/i, 'Selangor'],
  [/\bjohor\b/i, 'Johor'],
  [/\bpenang\b|\bpulau pinang\b/i, 'Pulau Pinang'],
  [/\bperak\b/i, 'Perak'],
  [/\bkedah\b/i, 'Kedah'],
  [/\bkelantan\b/i, 'Kelantan'],
  [/\bterengganu\b/i, 'Terengganu'],
  [/\bpahang\b/i, 'Pahang'],
  [/\bnegeri sembilan\b/i, 'Negeri Sembilan'],
  [/\bmelaka\b|\bmalacca\b/i, 'Melaka'],
  [/\bperlis\b/i, 'Perlis'],
  [/\bsabah\b/i, 'Sabah'],
  [/\bsarawak\b/i, 'Sarawak'],
];

/** "No. 12, Jalan Maju Jaya, Taman Maju Jaya, 55100 Kuala Lumpur" -> city, state, postcode, country. */
export function parseAddress(address?: string) {
  const text = (address || '').trim();
  if (!text) return {};
  const state = STATES.find(([re]) => re.test(text))?.[1];
  const zip = /\b(\d{5})\b/.exec(text);
  let city: string | undefined;
  if (zip) {
    // The words after the postcode, up to the next comma, are the city.
    city = text
      .slice(zip.index + 5)
      .split(',')[0]
      .replace(/\b(w\.?\s?p\.?)\b/gi, '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!city && state) city = state.replace(/^W\.P\. /, '');
  }
  const title = (s?: string) => s?.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return { city: title(city) || undefined, state, zipCode: zip?.[1], country: 'Malaysia' };
}
