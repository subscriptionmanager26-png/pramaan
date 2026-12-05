import { dateInFinancialYear, daysBetweenYmd, financialYearForDate, isLongTermHolding } from "@/lib/agent-v2/calc/dates";
import { roundMoney } from "@/lib/agent-v2/calc/round";
import {
  CAPITAL_GAINS_DISCLAIMER,
  EARLIEST_SUPPORTED_SALE,
  GRANDFATHERING_CUTOFF,
  ruleForSaleDate,
} from "@/lib/agent-v2/calc/tax-rules";

export type AssetClass = "listed_equity" | "equity_mf";

export type CapitalGainsLot = {
  buyDate: string;
  sellDate: string;
  qty: number;
  buyPrice: number;
  sellPrice: number;
  assetClass: AssetClass;
};

export type LotResult = {
  buyDate: string;
  sellDate: string;
  qty: number;
  holdingDays: number;
  term: "short" | "long";
  gainInr: number;
  taxableGainInr: number;
  financialYear: string;
};

export type CapitalGainsTotals = {
  stcgInr: number;
  ltcgInr: number;
  ltcgExemptionUsedInr: number;
  estimatedTaxInr: number;
};

export type CapitalGainsOutput = {
  lots: LotResult[];
  totals: CapitalGainsTotals;
  warnings: string[];
  disclaimer: string;
  note: string;
};

function fyLtcgExemptionLimit(sellDates: string[]): number {
  const anyNewRegime = sellDates.some((d) => d >= "2024-07-23");
  return anyNewRegime ? 125_000 : 100_000;
}

export function capitalGainsIndia(lots: CapitalGainsLot[], fy?: string): CapitalGainsOutput {
  const warnings: string[] = [];
  const working: CapitalGainsLot[] = [];

  for (const lot of lots) {
    if (lot.assetClass !== "listed_equity" && lot.assetClass !== "equity_mf") {
      throw new Error(`unsupported asset class: ${lot.assetClass}`);
    }
    if (lot.qty <= 0 || lot.buyPrice < 0 || lot.sellPrice < 0) {
      throw new Error("qty must be positive and prices non-negative");
    }
    if (lot.sellDate < lot.buyDate) {
      throw new Error("sell date must be on or after buy date");
    }
    if (lot.buyDate < GRANDFATHERING_CUTOFF) {
      warnings.push(
        `buy on ${lot.buyDate} is before ${GRANDFATHERING_CUTOFF}; grandfathering is not modeled—cost basis may be wrong`,
      );
    }
    if (lot.sellDate < EARLIEST_SUPPORTED_SALE) {
      throw new Error(`sale before ${EARLIEST_SUPPORTED_SALE} is not supported`);
    }
    if (ruleForSaleDate(lot.sellDate) == null) {
      throw new Error(`no tax rule for sale date ${lot.sellDate}`);
    }
    if (fy != null && !dateInFinancialYear(lot.sellDate, fy)) {
      continue;
    }
    working.push(lot);
  }

  const lotResults: LotResult[] = working.map((lot) => {
    const gain = (lot.sellPrice - lot.buyPrice) * lot.qty;
    const longTerm = isLongTermHolding(lot.buyDate, lot.sellDate);
    return {
      buyDate: lot.buyDate,
      sellDate: lot.sellDate,
      qty: lot.qty,
      holdingDays: daysBetweenYmd(lot.buyDate, lot.sellDate),
      term: longTerm ? "long" : "short",
      gainInr: roundMoney(gain),
      taxableGainInr: roundMoney(Math.max(0, gain)),
      financialYear: financialYearForDate(lot.sellDate),
    };
  });

  const byFy = new Map<string, LotResult[]>();
  for (const r of lotResults) {
    const list = byFy.get(r.financialYear) ?? [];
    list.push(r);
    byFy.set(r.financialYear, list);
  }

  let totalStcg = 0;
  let totalLtcg = 0;
  let totalExemptionUsed = 0;
  let estimatedTax = 0;

  for (const fyLots of byFy.values()) {
    for (const lot of fyLots) {
      const rule = ruleForSaleDate(lot.sellDate)!;
      if (lot.term === "short") {
        const taxable = Math.max(0, lot.gainInr);
        lot.taxableGainInr = roundMoney(taxable);
        totalStcg += taxable;
        estimatedTax += taxable * rule.stcgRate;
      }
    }

    const longLots = fyLots
      .filter((l) => l.term === "long")
      .slice()
      .sort((a, b) => a.sellDate.localeCompare(b.sellDate) || a.buyDate.localeCompare(b.buyDate));

    for (const lot of longLots) {
      totalLtcg += lot.gainInr;
    }

    let exemptionLeft = fyLtcgExemptionLimit(fyLots.map((l) => l.sellDate));

    for (const lot of longLots) {
      const rule = ruleForSaleDate(lot.sellDate)!;
      const gain = lot.gainInr;
      if (gain <= 0) {
        lot.taxableGainInr = 0;
        continue;
      }
      const exempt = Math.min(exemptionLeft, gain);
      const taxable = gain - exempt;
      exemptionLeft -= exempt;
      totalExemptionUsed += exempt;
      lot.taxableGainInr = roundMoney(taxable);
      estimatedTax += taxable * rule.ltcgRate;
    }
  }

  return {
    lots: lotResults,
    totals: {
      stcgInr: roundMoney(totalStcg),
      ltcgInr: roundMoney(totalLtcg),
      ltcgExemptionUsedInr: roundMoney(totalExemptionUsed),
      estimatedTaxInr: roundMoney(estimatedTax),
    },
    warnings,
    disclaimer: CAPITAL_GAINS_DISCLAIMER,
    note: "Loss set-off across lots is not applied; only per-lot gains are taxed.",
  };
}