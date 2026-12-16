import { describe, expect, it } from 'vitest';
import { answerFaq, matchFaq, suggestionsFor, FAQ } from './faq';

describe('FAQ assistant', () => {
  it.each([
    ['what documents do i need to upload', 'documents'],
    ['Am I eligible as a sole proprietor?', 'eligibility'],
    ['whats the interest rate', 'rate'],
    ['how much will I pay per month', 'instalment'],
    ['how long does approval take', 'approval'],
    ['do I need collateral', 'collateral'],
    ['is there an islamic option', 'islamic'],
    ['how do directors give consent', 'consent'],
    ['can I talk to a human', 'contact'],
    ['what happens next', 'approval'],
    ['is my data safe', 'security'],
    ['CCRIS check', 'credit-check'],
  ])('"%s" -> %s', (q, id) => {
    expect(matchFaq(q)?.id).toBe(id);
  });

  it('falls back with suggestions when it has no answer', () => {
    const a = answerFaq('weather in Penang tomorrow');
    expect(a.id).toBe('fallback');
    expect(a.followUps?.length).toBeGreaterThan(0);
  });

  it('personalises the instalment with the draft', () => {
    const a = answerFaq('monthly instalment', { productId: 'TL_ONLINE', amount: 500000, tenureMonths: 60 });
    expect(a.text).toContain('For your application');
    expect(a.text).toMatch(/RM\s?500,000/);
  });

  it('every suggested question has an answer', () => {
    for (const p of ['/apply', '/apply/business', '/apply/details', '/apply/need', '/apply/review', '/track']) {
      for (const q of suggestionsFor(p)) expect(matchFaq(q), q).toBeDefined();
    }
    for (const f of FAQ) for (const q of f.followUps ?? []) expect(matchFaq(q), q).toBeDefined();
  });
});
