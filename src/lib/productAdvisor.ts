import { theme, type FinancingConcept, type ProductId } from '../theme';

/**
 * AI product advisor.
 *
 * Reads the customer's own words about what they need, the purpose, amount and
 * tenure, and the SSM/CTOS profile already fetched, and ranks the facilities by
 * fit. The applicant sees the ranked options with the best match preselected and
 * chooses one; the choice and the AI's best match both go to the CRM.
 *
 * Runs in the browser with no external call so the demo always answers. The
 * signals and weights below can be replaced by a model call behind the same shape.
 */

export interface AdvisorInput {
  requirement: string;
  purpose: string;
  amount: number;
  tenureMonths: number;
  msicDescription?: string;
  incorporationDate?: string;
  annualTurnover?: number;
}

export interface AdvisorSignal {
  label: string;
  product: ProductId;
}

/** One facility in the AI's ranking, with how well it fits the need. */
export interface RankedOption {
  productId: ProductId;
  matchPct: number;
  fit: string;
}

export interface Recommendation {
  productId: ProductId;
  concept: FinancingConcept;
  confidence: number;
  reasons: string[];
  signals: AdvisorSignal[];
  alternative?: { productId: ProductId; why: string };
  suggestedTenureMonths: number;
  /** All facilities, best match first. */
  ranked: RankedOption[];
}

const FIT: Record<ProductId, string> = {
  WC_LINE: 'Revolving limit for stock, receivables and seasonal cashflow. Pay interest only on what you draw.',
  TL_BNM: 'Lowest rate, for automation, digitalisation and green investment under the BNM fund.',
  TL_ONLINE: 'Fixed monthly instalments for expansion, renovation, vehicles or refinancing.',
  PROPERTY: 'Long-tenure financing secured on the premises you buy, up to 90% of the purchase price.',
};

/** Nearest tenure the product offers. */
export function snapTenure(productId: ProductId, months: number) {
  const tenures = theme.products[productId].tenures as readonly number[];
  return tenures.includes(months) ? months : tenures.reduce((a, b) => (Math.abs(b - months) < Math.abs(a - months) ? b : a));
}

const LEXICON: { product: ProductId; label: string; re: RegExp; weight: number }[] = [
  // Working Capital Line: short, revolving cash needs
  { product: 'WC_LINE', label: 'Stock / inventory', re: /\b(stocks?|inventor(y|ies)|raw materials?|goods)\b/i, weight: 3 },
  { product: 'WC_LINE', label: 'Receivables / invoices', re: /\b(receivables?|invoices?|debtors?|payment terms|credit terms|collections?|paid in \d+ days)\b/i, weight: 3 },
  { product: 'WC_LINE', label: 'Cashflow gap', re: /\b(cash ?flow|bridg\w*|short[- ]term|seasonal|festive|peak season)\b/i, weight: 3 },
  { product: 'WC_LINE', label: 'Payroll / suppliers', re: /\b(payroll|salar\w*|supplier\w*|overheads?|utilities)\b/i, weight: 2 },
  { product: 'WC_LINE', label: 'Revolving need', re: /\b(revolv\w*|overdraft|line of credit|draw ?down|as needed)\b/i, weight: 4 },
  { product: 'WC_LINE', label: 'Contract / tender', re: /\b(contracts?|tenders?|project financing|purchase orders?)\b/i, weight: 2 },
  // BNM Fund: automation, digitalisation, green
  { product: 'TL_BNM', label: 'Automation', re: /\b(automat\w*|robot\w*|cnc|production line|machine\w*)\b/i, weight: 3 },
  { product: 'TL_BNM', label: 'Digitalisation', re: /\b(digit\w*|software|erp|pos system|e-?commerce|cloud|iot|system upgrade|technology)\b/i, weight: 3 },
  { product: 'TL_BNM', label: 'Green / energy', re: /\b(solar|green|energy[- ]efficien\w*|ev\b|electric vehicle|renewable|esg)\b/i, weight: 4 },
  { product: 'TL_BNM', label: 'Productivity upgrade', re: /\b(productivity|upgrade|moderni[sz]\w*|industry 4\.0)\b/i, weight: 2 },
  // SME Online term loan: expansion and one-off capex
  { product: 'TL_ONLINE', label: 'Expansion', re: /\b(expan\w*|(new|second|third|another|more) (branch|outlet|shop|store|factory|premises)e?s?|open\w* (a )?(branch|outlet))\b/i, weight: 3 },
  { product: 'TL_ONLINE', label: 'Renovation / fit-out', re: /\b(renovat\w*|fit[- ]?out|refurbish\w*)\b/i, weight: 3 },
  { product: 'TL_ONLINE', label: 'Vehicles / fleet', re: /\b(lorr(y|ies)|truck\w*|van\w*|fleet|vehicle\w*)\b/i, weight: 2 },
  { product: 'TL_ONLINE', label: 'Refinancing', re: /\b(refinanc\w*|consolidat\w*|settle (existing|other) (loan|debt))\b/i, weight: 3 },
  // SME property financing: buying or refinancing premises
  { product: 'PROPERTY', label: 'Property purchase', re: /\b(buy\w*|purchas\w*|own) (a |an |our |the )?(own )?(shop ?(office|lot|house)|factory|warehouse|office (unit|space|building)|premises|property|land|building)\b/i, weight: 5 },
  { product: 'PROPERTY', label: 'Commercial property', re: /\b(shop ?office|shop ?lot|warehouse|industrial (land|lot|building)|commercial property|strata|freehold|leasehold|title)\b/i, weight: 3 },
  { product: 'PROPERTY', label: 'Stop renting', re: /\b(stop (paying )?rent\w*|instead of rent\w*|currently rent\w*)\b/i, weight: 3 },
  { product: 'TL_ONLINE', label: 'Hiring / growth', re: /\b(hir\w*|new staff|marketing|grow\w*)\b/i, weight: 1 },
];

const ISLAMIC_RE = /\b(islamic|shariah|syariah|halal financing|-i\b|tawarruq|murabahah)\b/i;

const PURPOSE_BIAS: Record<string, Partial<Record<ProductId, number>>> = {
  'Working capital': { WC_LINE: 2, TL_ONLINE: 1 },
  'Purchase of equipment': { TL_BNM: 2, TL_ONLINE: 1 },
  'Business expansion': { TL_ONLINE: 2 },
  Refinancing: { TL_ONLINE: 3 },
  'Purchase of property': { PROPERTY: 4 },
};

const MANUFACTURING_RE = /\b(manufactur\w*|engineering|fabricat\w*|machin\w*|metal|plastic|electronic)\b/i;

const yearsSince = (iso?: string) => {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? (Date.now() - t) / (365.25 * 24 * 3600 * 1000) : undefined;
};

export function recommendProduct(input: AdvisorInput): Recommendation {
  const text = input.requirement.trim();
  const score: Record<ProductId, number> = { TL_ONLINE: 1, WC_LINE: 0, TL_BNM: 0, PROPERTY: 0 };
  const signals: AdvisorSignal[] = [];

  for (const s of LEXICON) {
    if (s.re.test(text)) {
      score[s.product] += s.weight;
      signals.push({ label: s.label, product: s.product });
    }
  }
  for (const [p, w] of Object.entries(PURPOSE_BIAS[input.purpose] || {})) score[p as ProductId] += w || 0;

  const manufacturing = MANUFACTURING_RE.test(input.msicDescription || '');
  if (manufacturing) score.TL_BNM += 1;
  if (input.tenureMonths <= 24) score.WC_LINE += 1;
  if (input.tenureMonths >= 60) {
    score.TL_ONLINE += 1;
    score.TL_BNM += 1;
  }
  if (input.tenureMonths > 84) score.PROPERTY += 2;

  const ranked = (Object.keys(score) as ProductId[]).sort((a, b) => score[b] - score[a]);
  const [best, second] = ranked;
  const total = ranked.reduce((s, p) => s + Math.max(score[p], 0), 0) || 1;
  const lead = score[best] - score[second];
  const confidence = Math.max(62, Math.min(97, Math.round(55 + (score[best] / total) * 30 + lead * 3 + signals.length)));

  const product = theme.products[best];
  const years = yearsSince(input.incorporationDate);
  const own = signals.filter((s) => s.product === best).map((s) => s.label.toLowerCase());
  const reasons: string[] = [];
  if (own.length) reasons.push(`You mentioned ${own.slice(0, 3).join(', ')}, which this facility is built for.`);
  if (best === 'WC_LINE') reasons.push('Revolving limit: draw when you need cash, pay interest only on what you use.');
  if (best === 'TL_BNM') reasons.push(`Preferential rate from ${product.ratePct}% p.a. for automation, digital and green investment.`);
  if (best === 'TL_ONLINE') reasons.push('Fixed monthly instalments suit a one-off investment that pays back over several years.');
  if (best === 'PROPERTY') reasons.push('Secured on the premises, so tenure can run up to 25 years with a lower rate.');
  if (manufacturing && best === 'TL_BNM') reasons.push('Your MSIC sector qualifies for BNM productivity funding.');
  if (years !== undefined && years >= 3) reasons.push(`${Math.floor(years)} years in operation on SSM and a CTOS profile on file.`);
  if (input.amount > product.maxAmount) reasons.push(`Amount capped at ${product.maxAmount.toLocaleString('en-MY')} for digital approval.`);

  const altProduct = theme.products[second];
  const alternative =
    score[second] > 0
      ? {
          productId: second,
          why:
            second === 'WC_LINE'
              ? 'If the need is short-term or recurring, your RM can add a revolving line.'
              : second === 'TL_BNM'
              ? `If the spend is on automation or digital tools, ${altProduct.defaultName} offers a lower rate.`
              : second === 'PROPERTY'
              ? 'If you are buying the premises, property financing gives a longer tenure and a lower rate.'
              : 'If you prefer fixed instalments, your RM can structure this as a term loan.',
        }
      : undefined;

  const suggestedTenureMonths = snapTenure(best, input.tenureMonths);

  const options: RankedOption[] = ranked.map((id, i) => ({
    productId: id,
    matchPct: i === 0 ? confidence : Math.max(35, Math.min(confidence - 4 * i, Math.round(confidence - (score[best] - score[id]) * 7 - 4 * i))),
    fit: FIT[id],
  }));

  return {
    productId: best,
    concept: ISLAMIC_RE.test(text) ? 'ISLAMIC' : 'CONVENTIONAL',
    confidence,
    reasons: reasons.slice(0, 4),
    signals,
    alternative,
    suggestedTenureMonths,
    ranked: options,
  };
}

/** Needs the customer can pick from, grouped; each sets the matching purpose. */
export const NEED_OPTIONS: { group: string; purpose: string; options: string[] }[] = [
  {
    group: 'Working capital',
    purpose: 'Working capital',
    options: [
      'Buy stock or raw materials for a new contract',
      'Bridge cash flow while customers pay their invoices',
      'Pay suppliers and payroll during peak season',
      'A revolving credit line to draw as needed',
    ],
  },
  {
    group: 'Equipment and upgrades',
    purpose: 'Purchase of equipment',
    options: [
      'Buy machinery or automate a production line',
      'Install solar panels or energy-efficient equipment',
      'Digitalise the business (software, ERP, e-commerce)',
      'Buy vehicles or expand the fleet',
    ],
  },
  {
    group: 'Growth',
    purpose: 'Business expansion',
    options: [
      'Open a new branch, outlet or factory',
      'Renovate or fit out business premises',
      'Hire staff and grow the business',
    ],
  },
  {
    group: 'Property',
    purpose: 'Purchase of property',
    options: [
      'Buy a shop office or office unit for the business',
      'Buy a factory or warehouse instead of renting',
      'Refinance the business premises we already own',
    ],
  },
  {
    group: 'Refinancing',
    purpose: 'Refinancing',
    options: ['Refinance or consolidate existing loans'],
  },
];

export const REQUIREMENT_EXAMPLES = [
  'Buy raw materials for a new contract, paid in 90 days',
  'Install a CNC machine and solar panels at our factory',
  'Open a second outlet in Shah Alam and renovate it',
];
