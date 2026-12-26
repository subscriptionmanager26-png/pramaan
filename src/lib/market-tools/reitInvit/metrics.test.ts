import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  lastYearYieldPct,
  parseDistributionAmount,
  parseNseExDate,
  rollingOneYearPriceReturns,
  trailingDistributions,
  type Distribution,
  type PricePoint,
} from "./metrics";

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
        "Distribution Rs 4.12 Per Unit Consists Of Interest - Rs 3.1878 Per Unit",
      ),
      4.12,
    );
    assert.equal(
      parseDistributionAmount(
        "Distribution - Rs 2.367 Consisting Of Re 0.611 As Interest/ Rs 1.574 Per Unit As Dividend",
      ),
      2.367,
    );
    assert.equal(
      parseDistributionAmount(
        "Distribution Rs 1.60 Consists Of Rs 1.44 Per Unit As Interest/ Re 0.12 Per Unit As Return Of Capital",
      ),
      1.6,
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

describe("lastYearYieldPct", () => {
  const distributions: Distribution[] = [
    { exDate: "2025-11-07", amount: 6.51, subject: "old" },
    { exDate: "2026-02-11", amount: 6.47, subject: "a" },
    { exDate: "2026-04-30", amount: 6.5, subject: "b" },
    { exDate: "2026-08-04", amount: 6.31, subject: "c" },
    { exDate: "2026-10-30", amount: 7.07, subject: "d" },
  ];

  it("sums distributions with ex-dates in the trailing 365 days", () => {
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

describe("rollingOneYearPriceReturns", () => {
  it("uses three years of closes to summarise rolling one-year price returns", () => {
    const series: PricePoint[] = [];
    // Weekly points from 2023-12-29 through 2026-12-25, price rising 10 a year.
    const start = Date.UTC(2023, 11, 29);
    for (let i = 0; i < 157; i += 1) {
      const date = new Date(start + i * 7 * 86_400_000).toISOString().slice(0, 10);
      const years = i / 52;
      series.push({ date, close: 100 + years * 10 });
    }
    const stats = rollingOneYearPriceReturns(series, "2026-12-25");
    assert.ok(stats.sampleCount > 90);
    assert.ok(stats.latestPct != null && stats.latestPct > 8 && stats.latestPct < 12);
    assert.ok(stats.minPct != null && stats.maxPct != null);
    assert.ok(stats.minPct <= (stats.medianPct ?? 0));
    assert.ok((stats.medianPct ?? 0) <= stats.maxPct);
  });

  it("returns nulls when history is shorter than one year", () => {
    const stats = rollingOneYearPriceReturns(
      [
        { date: "2026-06-01", close: 100 },
        { date: "2026-12-01", close: 110 },
      ],
      "2026-12-01",
    );
    assert.equal(stats.latestPct, null);
    assert.equal(stats.sampleCount, 0);
  });
});
