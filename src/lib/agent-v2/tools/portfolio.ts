import { z } from "zod";

import { defineTool, fail, ok, MAX_ROWS, type AgentTool, type ToolContext } from "@/lib/agent-v2/types";
import { fetchLivePortfolio as defaultFetchLivePortfolio } from "@/lib/portfolio/fetch-live";
import {
  allocationFromHoldings,
  formatHoldingSource,
  formatInr,
  insightsFromHoldings,
  portfolioTotals,
  type LiveHolding,
  type LivePortfolio,
} from "@/lib/portfolio/holdings";

const PORTFOLIO_SOURCE = { name: "pocketedge.social_portfolios" } as const;

const emptyInput = z.object({});

type FetchLiveFn = (accessToken: string, userId: string) => Promise<LivePortfolio | null>;

let fetchLivePortfolioImpl: FetchLiveFn = defaultFetchLivePortfolio;

/** Test hook — replaces live Supabase fetch without touching fetch-live.ts. */
export function setFetchLivePortfolioForTests(fn: FetchLiveFn | null): void {
  fetchLivePortfolioImpl = fn ?? defaultFetchLivePortfolio;
}

async function loadLivePortfolio(ctx: ToolContext): Promise<LivePortfolio | null> {
  try {
    return await fetchLivePortfolioImpl(ctx.accessToken, ctx.userId);
  } catch {
    return null;
  }
}

const NO_PORTFOLIO_NOTE =
  "No live portfolio yet; the user can import from Zerodha on /portfolio";

function pnlForHolding(h: LiveHolding): { pnlAbs?: number; pnlPct?: number } {
  const cost = h.avg != null && h.avg > 0 ? h.avg * h.qty : undefined;
  let pnlAbs = h.pnl;
  let pnlPct = h.pnlPct;
  if (pnlAbs == null && cost != null && h.value != null) {
    pnlAbs = h.value - cost;
  }
  if (pnlPct == null && pnlAbs != null && cost != null && cost > 0) {
    pnlPct = (pnlAbs / cost) * 100;
  }
  return { pnlAbs, pnlPct };
}

function weightPct(h: LiveHolding, totalValue: number): number | undefined {
  if (totalValue <= 0 || h.value == null) return undefined;
  return (h.value / totalValue) * 100;
}

function mapHoldingRow(h: LiveHolding, totalValue: number) {
  const { pnlAbs, pnlPct } = pnlForHolding(h);
  return {
    ticker: h.ticker,
    name: h.name,
    quantity: h.qty,
    avgCost: h.avg,
    lastPrice: h.price,
    value: h.value,
    pnlAbs,
    pnlPct,
    weightPct: weightPct(h, totalValue),
    source: formatHoldingSource(h.source),
  };
}

export type HoldingsToolData = {
  holdings: ReturnType<typeof mapHoldingRow>[];
};

export type PortfolioSummaryData = {
  totals: {
    invested: number;
    currentValue: number;
    pnl: number;
    pnlPct: number;
  };
  allocation: { label: string; value: number; weightPct: number }[];
  topPositions: { ticker: string; name?: string; value: number; weightPct: number }[];
  concentration: { largestWeightPct: number; top5WeightPct: number };
  insights: { title: string; body: string }[];
};

const getHoldings = defineTool({
  name: "get_holdings",
  description:
    "List the signed-in user's live portfolio holdings with quantity, cost, last price, value, P&L, weight, and source.",
  input: emptyInput,
  execute: async (_input, ctx) => {
    try {
      const portfolio = await loadLivePortfolio(ctx);
      if (!portfolio?.holdings.length) {
        return ok<HoldingsToolData>(
          { holdings: [] },
          portfolio?.updatedAt ?? null,
          PORTFOLIO_SOURCE,
          NO_PORTFOLIO_NOTE,
        );
      }
      const { totalValue } = portfolioTotals(portfolio.holdings);
      const rows = portfolio.holdings.slice(0, MAX_ROWS).map((h) => mapHoldingRow(h, totalValue));
      return ok({ holdings: rows }, portfolio.updatedAt, PORTFOLIO_SOURCE);
    } catch {
      return fail("Could not load portfolio holdings.");
    }
  },
});

const getPortfolioSummary = defineTool({
  name: "get_portfolio_summary",
  description:
    "Portfolio totals, asset-class allocation, top positions, concentration metrics, and short insights for the signed-in user.",
  input: emptyInput,
  execute: async (_input, ctx) => {
    try {
      const portfolio = await loadLivePortfolio(ctx);
      if (!portfolio?.holdings.length) {
        return ok<PortfolioSummaryData>(
          {
            totals: { invested: 0, currentValue: 0, pnl: 0, pnlPct: 0 },
            allocation: [],
            topPositions: [],
            concentration: { largestWeightPct: 0, top5WeightPct: 0 },
            insights: [],
          },
          portfolio?.updatedAt ?? null,
          PORTFOLIO_SOURCE,
          NO_PORTFOLIO_NOTE,
        );
      }
      const holdings = portfolio.holdings;
      const { totalValue, invested, unrealized } = portfolioTotals(holdings);
      const pnlPct = invested > 0 ? (unrealized / invested) * 100 : 0;

      const allocation = allocationFromHoldings(holdings).map(({ label, value, weightPct: w }) => ({
        label,
        value,
        weightPct: w,
      }));

      const topPositions = [...holdings]
        .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
        .slice(0, 5)
        .map((h) => ({
          ticker: h.ticker,
          name: h.name,
          value: h.value ?? 0,
          weightPct: weightPct(h, totalValue) ?? 0,
        }));

      const weights = holdings
        .map((h) => weightPct(h, totalValue) ?? 0)
        .sort((a, b) => b - a);
      const largestWeightPct = weights[0] ?? 0;
      const top5WeightPct = weights.slice(0, 5).reduce((s, w) => s + w, 0);

      const data: PortfolioSummaryData = {
        totals: {
          invested,
          currentValue: totalValue,
          pnl: unrealized,
          pnlPct,
        },
        allocation,
        topPositions,
        concentration: { largestWeightPct, top5WeightPct },
        insights: insightsFromHoldings(holdings),
      };

      return ok(data, portfolio.updatedAt, PORTFOLIO_SOURCE);
    } catch {
      return fail("Could not load portfolio summary.");
    }
  },
});

export const portfolioTools: AgentTool[] = [getHoldings, getPortfolioSummary];

const SNAPSHOT_MAX = 1200;

/** Compact plain-text book snapshot for the system prompt (empty when no live portfolio). */
export async function portfolioSnapshotText(ctx: ToolContext): Promise<string> {
  const portfolio = await loadLivePortfolio(ctx);
  if (!portfolio?.holdings.length) return "";

  const holdings = portfolio.holdings;
  const { totalValue, invested, unrealized } = portfolioTotals(holdings);
  const pnlPct = invested > 0 ? (unrealized / invested) * 100 : 0;

  const lines: string[] = [];
  const asOf = portfolio.updatedAt ? ` (updated ${portfolio.updatedAt.slice(0, 10)})` : "";
  lines.push(
    `Live portfolio${asOf}: ${formatInr(totalValue, true)} value, ${formatInr(invested, true)} invested, P&L ${unrealized >= 0 ? "+" : ""}${formatInr(unrealized, true)} (${pnlPct >= 0 ? "+" : ""}${pnlPct.toFixed(1)}%).`,
  );

  const alloc = allocationFromHoldings(holdings);
  if (alloc.length) {
    lines.push(
      `Allocation: ${alloc.map((a) => `${a.label} ${a.weightPct.toFixed(0)}%`).join(", ")}.`,
    );
  }

  const top = [...holdings]
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
    .slice(0, 8)
    .map((h) => {
      const w = weightPct(h, totalValue) ?? 0;
      return `${h.ticker} ${w.toFixed(1)}%`;
    });
  lines.push(`Top: ${top.join(", ")}.`);

  const insights = insightsFromHoldings(holdings);
  if (insights.length) {
    lines.push(insights.map((i) => `${i.title}: ${i.body}`).join(" "));
  }

  let text = lines.join(" ");
  if (text.length > SNAPSHOT_MAX) {
    text = `${text.slice(0, SNAPSHOT_MAX - 1)}…`;
  }
  return text;
}