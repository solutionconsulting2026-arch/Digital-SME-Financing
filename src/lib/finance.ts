/**
 * Calculates monthly instalment using the standard annuity formula.
 * Rounded to 2 decimal places.
 */
export function calcInstalment(principal: number, annualRatePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  if (annualRatePct <= 0) {
    return Math.round((principal / months) * 100) / 100;
  }
  const monthlyRate = annualRatePct / 100 / 12;
  const factor = Math.pow(1 + monthlyRate, months);
  const instalment = (principal * (monthlyRate * factor)) / (factor - 1);
  return Math.round(instalment * 100) / 100;
}

/**
 * Internal scorecard routing rule:
 * <= RM 200,000 -> "SME_FAST_200K"
 * >  RM 200,000 -> "IPINTAS"
 */
export function scorecardFor(amount: number): 'SME_FAST_200K' | 'IPINTAS' {
  return amount <= 200000 ? 'SME_FAST_200K' : 'IPINTAS';
}
