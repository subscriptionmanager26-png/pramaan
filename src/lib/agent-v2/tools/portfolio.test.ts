import assert from "node:assert/strict";
import test from "node:test";

import type { ToolContext } from "@/lib/agent-v2/types";
import type { LivePortfolio } from "@/lib/portfolio/holdings";

import {
  portfolioSnapshotText,
  portfolioTools,
  setFetchLivePortfolioForTests,
  type HoldingsToolData,
  type PortfolioSummaryData,
} from "@/lib/agent-v2/tools/portfolio";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token",
  now: new Date("2026-12-02T12:00:00.000Z"),
};

function fakePortfolio(overrides: Partial<LivePortfolio> & { holdings: LivePortfolio["holdings"] }): LivePortfolio {
  return {
    id: "p1",
    name: "My portfolio",
    updatedAt: "2026-12-01T08:00:00.000Z",
    ...overrides,
  };
}

test.afterEach(() => {
  setFetchLivePortfolioForTests(null);
});

test("get_holdings returns empty list with note when no portfolio", async () => {
  setFetchLivePortfolioForTests(async () => null);
  const tool = portfolioTools.find((t) => t.name === "get_holdings");
  assert.ok(tool);
  const result = await tool!.execute({}, ctx);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.data, { holdings: [] });
    assert.match(result.note ?? "", /Zerodha/);
    assert.equal(result.asOf, null);
  }
});

test("get_holdings computes weight and P&L from cost and value", async () => {
  setFetchLivePortfolioForTests(async () =>
    fakePortfolio({
      holdings: [
        { ticker: "RELIANCE", name: "Reliance", qty: 10, avg: 100, price: 120, value: 1200, source: "zerodha" },
        { ticker: "INFY", name: "Infosys", qty: 20, avg: 50, price: 60, value: 1200, source: "manual" },
      ],
    }),
  );
  const tool = portfolioTools.find((t) => t.name === "get_holdings");
  const result = await tool!.execute({}, ctx);
  assert.equal(result.ok, true);
  if (result.ok) {
    const data = result.data as HoldingsToolData;
    assert.equal(data.holdings.length, 2);
    const rel = data.holdings.find((h) => h.ticker === "RELIANCE");
    assert.ok(rel);
    assert.equal(rel!.pnlAbs, 200);
    assert.equal(rel!.pnlPct, 20);
    assert.equal(rel!.weightPct, 50);
    assert.equal(rel!.source, "Zerodha");
    assert.equal(result.asOf, "2026-12-01T08:00:00.000Z");
  }
});

test("get_portfolio_summary totals, concentration, and top positions", async () => {
  setFetchLivePortfolioForTests(async () =>
    fakePortfolio({
      holdings: [
        { ticker: "A", qty: 1, avg: 100, value: 400, assetType: "equity" },
        { ticker: "B", qty: 1, avg: 100, value: 300, assetType: "equity" },
        { ticker: "C", qty: 1, avg: 100, value: 200, assetType: "etf" },
        { ticker: "D", qty: 1, avg: 50, value: 50, assetType: "equity" },
        { ticker: "E", qty: 1, avg: 50, value: 50, assetType: "equity" },
      ],
    }),
  );
  const tool = portfolioTools.find((t) => t.name === "get_portfolio_summary");
  const result = await tool!.execute({}, ctx);
  assert.equal(result.ok, true);
  if (result.ok) {
    const data = result.data as PortfolioSummaryData;
    assert.equal(data.totals.currentValue, 1000);
    assert.equal(data.totals.invested, 400);
    assert.equal(data.totals.pnl, 600);
    assert.ok(Math.abs(data.totals.pnlPct - (600 / 400) * 100) < 0.01);
    assert.equal(data.concentration.largestWeightPct, 40);
    assert.equal(data.concentration.top5WeightPct, 100);
    assert.equal(data.topPositions.length, 5);
    assert.equal(data.topPositions[0]!.ticker, "A");
    assert.equal(data.topPositions[0]!.weightPct, 40);
    assert.ok(data.allocation.some((a) => a.label === "Equity"));
    assert.ok(data.insights.length > 0);
  }
});

test("portfolioSnapshotText is empty without holdings", async () => {
  setFetchLivePortfolioForTests(async () => fakePortfolio({ holdings: [] }));
  const text = await portfolioSnapshotText(ctx);
  assert.equal(text, "");
});

test("portfolioSnapshotText stays under 1200 characters", async () => {
  const many = Array.from({ length: 80 }, (_, i) => ({
    ticker: `STOCK${i}`,
    name: `Very Long Company Name Number ${i} International Holdings`,
    qty: 100,
    avg: 500,
    value: 50_000 + i,
    assetType: "equity" as const,
    source: "zerodha",
  }));
  setFetchLivePortfolioForTests(async () => fakePortfolio({ holdings: many }));
  const text = await portfolioSnapshotText(ctx);
  assert.ok(text.length > 0);
  assert.ok(text.length <= 1200);
});