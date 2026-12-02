/**
 * Listed equity / equity mutual fund STCG & LTCG rates (India).
 *
 * RE-CHECK THESE RATES AFTER EVERY UNION BUDGET. Calculator output is an estimate
 * only, not tax advice. Surcharge, cess, grandfathering, and inter-lot loss set-off
 * are out of scope except where noted in the capital-gains module.
 */

export type CapitalGainsRateRule = {
  /** Sale date (YYYY-MM-DD) must be on or after this day. */
  effectiveFrom: string;
  /** If set, sale date must be strictly before this day. */
  effectiveBefore?: string;
  stcgRate: number;
  ltcgRate: number;
  ltcgExemptionInr: number;
};

/** Rules for sales from FY2018-19 onward (sale date >= 2018-04-01). */
export const LISTED_EQUITY_MF_RULES: readonly CapitalGainsRateRule[] = [
  {
    effectiveFrom: "2024-07-23",
    stcgRate: 0.2,
    ltcgRate: 0.125,
    ltcgExemptionInr: 125_000,
  },
  {
    effectiveFrom: "2018-04-01",
    effectiveBefore: "2024-07-23",
    stcgRate: 0.15,
    ltcgRate: 0.1,
    ltcgExemptionInr: 100_000,
  },
] as const;

export const GRANDFATHERING_CUTOFF = "2018-02-01";
export const EARLIEST_SUPPORTED_SALE = "2018-04-01";

export function ruleForSaleDate(sellYmd: string): CapitalGainsRateRule | null {
  for (const rule of LISTED_EQUITY_MF_RULES) {
    if (sellYmd < rule.effectiveFrom) continue;
    if (rule.effectiveBefore != null && sellYmd >= rule.effectiveBefore) continue;
    return rule;
  }
  return null;
}

export const CAPITAL_GAINS_DISCLAIMER =
  "Indicative tax estimate only—not tax advice. Rates must be re-checked each Union Budget; surcharge, cess, grandfathering, and loss set-off across lots are not modeled.";