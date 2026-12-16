import { theme, type ProductId } from '../theme';
import { calcInstalment } from './finance';
import { formatRM, formatRMDecimal } from './format';

/** What the assistant knows about the customer's application, to personalise answers. */
export interface FaqContext {
  productId?: ProductId;
  amount?: number;
  tenureMonths?: number;
  companyName?: string;
  /** Route the customer is on, e.g. "/apply/need". */
  path?: string;
}

export interface FaqAnswer {
  id: string;
  /** Plain text; lines starting with "• " render as bullets. */
  text: string;
  /** Follow-up questions to offer. */
  followUps?: string[];
  /** Internal link to offer, e.g. tracking. */
  link?: { label: string; to: string };
}

interface FaqEntry {
  id: string;
  question: string;
  /** Words and phrases that point to this entry. Phrases score higher than single words. */
  keywords: string[];
  answer: (ctx: FaqContext) => string;
  followUps?: string[];
  link?: { label: string; to: string };
}

const P = theme.products;
const productList = (Object.keys(P) as ProductId[])
  .map((id) => `• ${P[id].defaultName} (${P[id].islamicName}): ${P[id].summary} From ${P[id].ratePct}% p.a.`)
  .join('\n');

function tenures(id: ProductId) {
  return P[id].tenures.join(', ');
}

export const FAQ: FaqEntry[] = [
  {
    id: 'products',
    question: 'Which financing products can I apply for?',
    keywords: ['product', 'products', 'facility', 'facilities', 'options', 'which loan', 'types of loan', 'what loan', 'offer'],
    answer: () =>
      `You can apply online for three facilities:\n${productList}\nYou don't need to choose one yourself. Describe your need at step 3 and our AI recommends the best fit.`,
    followUps: ['Am I eligible?', 'What is the interest rate?', 'Islamic or conventional?'],
  },
  {
    id: 'eligibility',
    question: 'Am I eligible?',
    keywords: ['eligible', 'eligibility', 'qualify', 'criteria', 'requirement', 'requirements', 'who can apply', 'can i apply', 'sole proprietor', 'sdn bhd', 'startup', 'new company'],
    answer: () =>
      'Online financing is for Malaysian SMEs registered with SSM, usually:\n• Sdn Bhd, partnership or sole proprietor, majority Malaysian-owned\n• In operation for at least 2 years, with active business accounts\n• Directors and shareholders aged 21 to 65 with a clean credit record\nThe final decision is made after the credit assessment. If you are unsure, our specialists can check for you.',
    followUps: ['What documents do I need?', 'How long does approval take?'],
  },
  {
    id: 'documents',
    question: 'What documents do I need?',
    keywords: ['document', 'documents', 'docs', 'upload', 'bank statement', 'statements', 'ssm', 'management account', 'financial', 'paperwork', 'need to prepare', 'what do i need'],
    answer: () =>
      'Nothing to upload to start. After you submit, we send you a secure link to upload:\n• Latest 6 months of business bank statements\n• SSM documents (Form 9/24/49 or the SSM e-Info profile)\n• Latest management accounts\nEach director also confirms their MyKad and a selfie through their own consent link.',
    followUps: ['How does director consent work?', 'How long does approval take?'],
  },
  {
    id: 'rate',
    question: 'What is the interest rate?',
    keywords: ['rate', 'interest', 'profit rate', 'percent', '%', 'apr', 'pricing', 'cost'],
    answer: (ctx) => {
      const id = ctx.productId ?? 'TL_ONLINE';
      return `Indicative rates from:\n${(Object.keys(P) as ProductId[]).map((p) => `• ${P[p].defaultName}: ${P[p].ratePct}% p.a.`).join('\n')}\nYour selected facility, ${P[id].defaultName}, is at ${P[id].ratePct}% p.a. The final rate is confirmed in your offer after the credit assessment.`;
    },
    followUps: ['What is my monthly instalment?', 'Are there any fees?'],
  },
  {
    id: 'instalment',
    question: 'What is my monthly instalment?',
    keywords: ['instalment', 'installment', 'monthly payment', 'monthly repayment', 'how much per month', 'emi', 'repayment', 'pay monthly', 'per month', 'pay per month', 'monthly'],
    answer: (ctx) => {
      const id = ctx.productId ?? 'TL_ONLINE';
      const amount = ctx.amount && ctx.amount > 0 ? ctx.amount : 200000;
      const months = ctx.tenureMonths && ctx.tenureMonths > 0 ? ctx.tenureMonths : 60;
      const own = !!(ctx.amount && ctx.tenureMonths);
      const inst = calcInstalment(amount, P[id].ratePct, months);
      return `${own ? 'For your application' : 'For example'}: ${formatRM(amount)} over ${months} months at ${P[id].ratePct}% p.a. is about ${formatRMDecimal(inst)} a month.\nChange the amount and tenure at step 3 and the summary updates instantly.`;
    },
    followUps: ['How much can I borrow?', 'Can I settle early?'],
  },
  {
    id: 'amount',
    question: 'How much can I borrow, and for how long?',
    keywords: ['how much', 'borrow', 'maximum', 'minimum', 'max', 'min', 'limit', 'amount', 'tenure', 'how long can', 'years', 'months', 'period'],
    answer: () =>
      `${(Object.keys(P) as ProductId[]).map((p) => `• ${P[p].defaultName}: ${formatRM(P[p].minAmount)} to ${formatRM(P[p].maxAmount)}, tenure ${tenures(p)} months`).join('\n')}\nThe approved amount depends on your cash flow, assessed from your bank statements.`,
    followUps: ['What is my monthly instalment?', 'Do I need collateral?'],
  },
  {
    id: 'approval',
    question: 'How long does approval take?',
    keywords: ['how long', 'approval', 'approve', 'turnaround', 'tat', 'time', 'days', 'fast', 'quick', 'when will i', 'decision', 'disburse', 'disbursement', 'receive the money', 'what happens next', 'next step', 'next steps', 'after submit'],
    answer: () =>
      'Typical timeline once everything is in:\n• Pre-screening: instant, when you submit\n• Director consent and documents: as soon as you complete the links\n• Credit decision and offer: usually within 5 working days\n• Disbursement: after you accept the offer and sign the agreement\nYou can follow each stage on the tracking page.',
    followUps: ['How do I track my application?', 'What documents do I need?'],
    link: { label: 'Track my application', to: '/track' },
  },
  {
    id: 'collateral',
    question: 'Do I need collateral or a guarantor?',
    keywords: ['collateral', 'security', 'secured', 'unsecured', 'guarantor', 'guarantee', 'property', 'cgc', 'sjpp'],
    answer: () =>
      'Online SME financing is generally unsecured: no property needed. Directors usually give a personal guarantee, and some cases are supported by a CGC or SJPP guarantee scheme. Your Relationship Manager will confirm what applies to your offer.',
    followUps: ['Are there any fees?', 'How much can I borrow?'],
  },
  {
    id: 'islamic',
    question: 'Islamic or conventional?',
    keywords: ['islamic', 'shariah', 'syariah', 'conventional', 'financing-i', 'tawarruq', 'halal', 'concept'],
    answer: () =>
      'Every facility comes in both forms:\n• Conventional: interest-based\n• Islamic (financing-i): Shariah-compliant, with a profit rate\nPricing and features are the same. Choose your preference when you select the product.',
  },
  {
    id: 'consent',
    question: 'How does director consent work?',
    keywords: ['consent', 'director', 'directors', 'shareholder', 'partner', 'mykad', 'selfie', 'ekyc', 'e-kyc', 'verify', 'verification', 'link', 'sms'],
    answer: () =>
      'After you submit, each director receives a secure consent link by SMS or email, valid for 5 days. On their phone they:\n• Log in with the last 4 digits of their MyKad and an OTP\n• Photograph their MyKad and take a selfie\n• Confirm their details and give consent for the credit checks\nThe document upload link is sent once every director has consented.',
    followUps: ['What documents do I need?', 'Why do you check my credit?'],
  },
  {
    id: 'credit-check',
    question: 'Why do you check my credit?',
    keywords: ['ccris', 'ctos', 'credit check', 'credit report', 'credit score', 'blacklist', 'bad credit', 'credit history'],
    answer: () =>
      'With your consent we check CCRIS and CTOS for the company and its directors. This is required for every financing application and helps us offer the right amount. A late payment does not automatically mean rejection: we look at the full picture, including your cash flow.',
  },
  {
    id: 'fees',
    question: 'Are there any fees?',
    keywords: ['fee', 'fees', 'charge', 'charges', 'stamp duty', 'processing fee', 'hidden', 'legal fee'],
    answer: () =>
      'No fee to apply online. If approved, the usual costs are stamp duty on the agreement and, where a guarantee scheme applies, its guarantee fee. All costs are shown in your offer before you accept.',
  },
  {
    id: 'early-settlement',
    question: 'Can I settle early?',
    keywords: ['early settlement', 'settle early', 'pay off', 'prepay', 'prepayment', 'full settlement', 'early repayment', 'penalty'],
    answer: () =>
      'Yes. You can settle in full before the end of the tenure. Any early settlement charge is stated in your offer letter; for Islamic facilities a rebate (ibra) applies.',
  },
  {
    id: 'save-resume',
    question: 'Can I save and continue later?',
    keywords: ['save', 'resume', 'continue later', 'draft', 'come back', 'lost', 'timeout', 'session', 'left', 'later'],
    answer: () =>
      'Yes. Your progress is saved automatically as you go. Come back to this page and resume with your BRN and mobile number. If you are idle for a while, we save your draft and end the session for your security.',
  },
  {
    id: 'track',
    question: 'How do I track my application?',
    keywords: ['track', 'status', 'progress', 'where is my', 'update', 'stage', 'follow up', 'reference'],
    answer: () =>
      'Open "Track application" with your reference number (shown after you submit and in our SMS). You will see each stage, from consent to offer, and get notified when something needs your action.',
    link: { label: 'Track my application', to: '/track' },
  },
  {
    id: 'ai',
    question: 'How does the AI recommendation work?',
    keywords: ['ai', 'recommend', 'recommendation', 'advisor', 'artificial', 'match', 'why this product', 'suggest'],
    answer: () =>
      'At step 3 you describe your need in your own words. The AI reads it together with the amount, tenure and your business profile, ranks our facilities and shows a match score. You can always pick a different facility.',
  },
  {
    id: 'brn',
    question: 'What is a BRN or MSIC code?',
    keywords: ['brn', 'registration number', 'msic', 'business registration', 'company number', 'ssm number'],
    answer: () =>
      '• BRN: your 12-digit SSM business registration number, e.g. 201901031904\n• MSIC: the code for your business activity\nWe fetch your company details from SSM with the BRN, so you only need to check them.',
  },
  {
    id: 'site-visit',
    question: 'Will someone visit my business?',
    keywords: ['site visit', 'visit', 'inspection', 'come to my', 'premises', 'office', 'factory', 'branch'],
    answer: () =>
      'For some applications your Relationship Manager arranges a short visit to your business premises. They will call you to agree a time. You can also choose a preferred branch for any in-person help.',
  },
  {
    id: 'security',
    question: 'Is my data safe?',
    keywords: ['safe', 'secure', 'security', 'privacy', 'pdpa', 'data', 'personal information', 'encrypt', 'scam', 'fraud'],
    answer: () =>
      'Your data is encrypted in transit (256-bit) and handled under the Personal Data Protection Act 2010. We never ask for your online banking password or a TAC by phone, SMS or chat.',
  },
  {
    id: 'contact',
    question: 'Talk to a specialist',
    keywords: ['human', 'agent', 'person', 'specialist', 'call', 'phone', 'contact', 'speak', 'talk to', 'relationship manager', 'rm', 'help', 'email', 'branch', 'complain'],
    answer: () =>
      `Our SME Financing specialists are happy to help:\n• Phone: ${theme.brand.supportPhone} (Mon to Fri, 9am to 6pm)\n• Email: ${theme.brand.supportEmail}\nOnce you submit, your dedicated Relationship Manager will also contact you.`,
  },
];

const STOP = new Set(['a', 'an', 'the', 'i', 'my', 'me', 'is', 'are', 'do', 'does', 'to', 'for', 'of', 'can', 'what', 'how', 'it', 'in', 'on', 'we', 'our', 'you', 'be', 'and', 'or', 'with', 'this', 'that', 'there', 'any', 'need', 'please']);

function normalise(s: string) {
  return ` ${s.toLowerCase().replace(/[^a-z0-9%\s-]/g, ' ').replace(/\s+/g, ' ').trim()} `;
}

/** Finds the best FAQ entry for a question: phrase matches score more than single words. */
export function matchFaq(question: string): FaqEntry | undefined {
  const q = normalise(question);
  if (!q.trim()) return undefined;
  const exact = FAQ.find((f) => normalise(f.question) === q);
  if (exact) return exact;
  const words = new Set(q.trim().split(' ').filter((w) => !STOP.has(w)));
  let best: FaqEntry | undefined;
  let bestScore = 0;
  for (const f of FAQ) {
    let score = 0;
    for (const k of f.keywords) {
      const nk = normalise(k);
      if (k.includes(' ')) {
        if (q.includes(nk)) score += 3;
      } else if (words.has(k) || (k.length > 4 && [...words].some((w) => w.startsWith(k)))) {
        score += STOP.has(k) ? 0 : 1.5;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = f;
    }
  }
  return bestScore >= 1.5 ? best : undefined;
}

export function answerFaq(question: string, ctx: FaqContext = {}): FaqAnswer {
  const f = matchFaq(question);
  if (!f) {
    return {
      id: 'fallback',
      text: `I'm not sure about that one yet. Try one of these, or talk to our specialists on ${theme.brand.supportPhone}.`,
      followUps: ['Am I eligible?', 'What documents do I need?', 'Talk to a specialist'],
    };
  }
  return { id: f.id, text: f.answer(ctx), followUps: f.followUps, link: f.link };
}

/** Suggested questions for the page the customer is on. */
export function suggestionsFor(path = ''): string[] {
  if (path.startsWith('/apply/business')) return ['What is a BRN or MSIC code?', 'Am I eligible?', 'Is my data safe?'];
  if (path.startsWith('/apply/details')) return ['How does director consent work?', 'Why do you check my credit?', 'Can I save and continue later?'];
  if (path.startsWith('/apply/need')) return ['What is my monthly instalment?', 'How does the AI recommendation work?', 'Do I need collateral or a guarantor?'];
  if (path.startsWith('/apply/review') || path.startsWith('/apply/done')) return ['What happens next?', 'What documents do I need?', 'How long does approval take?'];
  if (path.startsWith('/track')) return ['How long does approval take?', 'How does director consent work?', 'Talk to a specialist'];
  return ['Which financing products can I apply for?', 'Am I eligible?', 'What documents do I need?'];
}
