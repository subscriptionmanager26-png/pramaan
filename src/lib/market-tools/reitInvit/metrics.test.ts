import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addCalendarYears,
  annualisedMonthlyVolatilityPct,
  hasThreeCalendarYears,
  lastYearYieldPct,
  maxDrawdownPct,
  parseDistributionAmount,
  parseNseExDate,
  rollingOneYearPriceReturns,
  trailingDistributions,
  type Distribution,
  type PricePoint,
} from "./metrics";

function dailySeries(startIso: string, days: number, closeAt: (i: number) => number): PricePoint[] {
  const [y, m, d] = startIso.split("-").map(Number);
  const start = Date.UTC(y, m - 1, d);
  const out: PricePoint[] = [];
  for (let i = 0; i < days; i += 1) {
    out.push({
      date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
      close: closeAt(i),
    });
  }
  return out;
}

describe("parseDistributionAmount", () => {
  it("reads the headline rupee amount from NSE distribution subjects", () => {
    assert.equal(
      parseDistributionAmount(
        "Distribution - Rs 7.07 Per Unit Consisting Of Re 0.14 Per Unit As Interest",
      ),
      7.07,
    );
    assert.equal(
      parseDistributionAmount(
        "Distribution - Rs 2.367 Consisting Of Re 0.611 As Interest/ Rs 1.574 Per Unit As Dividend",
      ),
      2.367,
    );
    assert.equal(parseDistributionAmount("Dividend - Rs 2 Per Unit"), null);
  });
});

describe("parseNseExDate", () => {
  it("converts NSE dates to ISO", () => {
    assert.equal(parseNseExDate("30-Oct-2026"), "2026-10-30");
    assert.equal(parseNseExDate("bad"), null);
  });
});

describe("calendar year windows", () => {
  it("steps back by calendar anniversary, including leap days", () => {
    assert.equal(addCalendarYears("2026-12-24", -1), "2025-12-24");
    assert.equal(addCalendarYears("2026-12-24", -3), "2023-12-24");
    assert.equal(addCalendarYears("2024-02-29", -1), "2023-02-28");
  });
});

describe("lastYearYieldPct", () => {
  const distributions: Distribution[] = [
    { exDate: "2025-11-07", amount: 6.51, subject: "old" },
    { exDate: "2025-12-24", amount: 1, subject: "on anniversary" },
    { exDate: "2026-02-11", amount: 6.47, subject: "a" },
    { exDate: "2026-04-30", amount: 6.5, subject: "b" },
    { exDate: "2026-08-04", amount: 6.31, subject: "c" },
    { exDate: "2026-10-30", amount: 7.07, subject: "d" },
  ];

  it("sums distributions in the trailing calendar year", () => {
    const rows = trailingDistributions(distributions, "2026-12-24");
    assert.deepEqual(
      rows.map((r) => r.exDate),
      ["2026-02-11", "2026-04-30", "2026-08-04", "2026-10-30"],
    );
    const result = lastYearYieldPct(distributions, 426.69, "2026-12-24");
    assert.equal(result.payoutCount, 4);
    assert.equal(Number(result.paidLast12m.toFixed(2)), 26.35);
    assert.equal(Number(result.yieldPct?.toFixed(2)), 6.18);
  });
});

describe("three-year gated risk metrics", () => {
  const asOf = "2026-12-24";
  const full = dailySeries("2023-12-24", 1097, (i) => 100 + i * 0.02);

  it("requires a full 3 calendar years of closes", () => {
    assert.equal(hasThreeCalendarYears(full, asOf), true);
    assert.equal(
      hasThreeCalendarYears(dailySeries("2025-01-02", 400, () => 100), asOf),
      false,
    );
  });

  it("computes rolling calendar-year returns only with 3 years of history", () => {
    const stats = rollingOneYearPriceReturns(full, asOf);
    assert.ok(stats.sampleCount > 300);
    assert.ok(stats.latestPct != null && stats.latestPct > 0);
    assert.ok(stats.minPct != null && stats.maxPct != null);
    assert.ok(stats.minPct <= (stats.medianPct ?? 0));
    assert.ok((stats.medianPct ?? 0) <= stats.maxPct);

    const short = rollingOneYearPriceReturns(
      dailySeries("2025-08-18", 400, (i) => 100 + i * 0.01),
      asOf,
    );
    assert.equal(short.latestPct, null);
    assert.equal(short.minPct, null);
    assert.equal(short.medianPct, null);
    assert.equal(short.maxPct, null);
  });

  it("annualises monthly volatility only with 3 years of history", () => {
    const vol = annualisedMonthlyVolatilityPct(full, asOf);
    assert.ok(vol != null && vol >= 0);
    assert.equal(
      annualisedMonthlyVolatilityPct(dailySeries("2025-01-17", 500, () => 100), asOf),
      null,
    );
  });

  it("computes max drawdown from daily closes only with 3 years of history", () => {
    const series = dailySeries("2023-12-24", 1097, (i) => {
      if (i < 400) return 100;
      if (i < 500) return 100 - (i - 400) * 0.4;
      return 60 + (i - 500) * 0.05;
    });
    const dd = maxDrawdownPct(series, asOf);
    assert.ok(dd != null && dd < -30);
    assert.equal(maxDrawdownPct(dailySeries("2026-03-24", 200, () => 110), asOf), null);
  });
});
