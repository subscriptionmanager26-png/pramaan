/**
 * Market read tools (pocketedge Supabase, RLS as signed-in user).
 *
 * Asset identity (from legacy `marketDataApi`, portfolio holdings, and ETF/SGB RPCs):
 * - `asset_key` is the primary ticker key (NSE symbol for stocks e.g. INFY; AMFI scheme code for funds).
 * - `exchange_symbol` mirrors the NSE trading symbol for listed stocks/ETFs.
 * - `asset_type` in DB: stock, fund, etf, index, bond, commodity, fx.
 * - Price history and quotes are keyed by (`asset_type`, `asset_key`); DMA signals use NSE `symbol` (same as `asset_key` for stocks).
 * - Analyst consensus rows use `asset_key` (TradingView).
 * - Price history for stocks/ETF/index starts 2026-07-12; funds go back to ~2008.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { userClient as defaultUserClient } from "@/lib/agent-v2/supabase";
import {
  defineTool,
  fail,
  MAX_ROWS,
  ok,
  type AgentTool,
  type ToolContext,
  type ToolResult,
} from "@/lib/agent-v2/types";

type ClientFactory = (ctx: ToolContext) => SupabaseClient | undefined;

let userClientFactory: ClientFactory = defaultUserClient;

/** Tests inject a stub client; production uses `userClient(ctx)`. */
export function setUserClientFactoryForTests(factory: ClientFactory | null): void {
  userClientFactory = factory ?? defaultUserClient;
}

function getClient(ctx: ToolContext): SupabaseClient | undefined {
  return userClientFactory(ctx);
}

const SOURCE_ASSETS = { name: "pocketedge.social_market_assets" } as const;
const SOURCE_HISTORY = { name: "pocketedge.social_market_price_history" } as const;
const SOURCE_DMA = { name: "pocketedge.nse_dma_signals" } as const;
const SOURCE_CONSENSUS = {
  name: "pocketedge.tradingview_analyst_consensus",
  detail: "TradingView analyst consensus; not PocketEdge advice",
} as const;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const HISTORY_FETCH_CAP = 4000;
const HISTORY_PAGE_SIZE = 1000;

/** Earliest synced history for listed equities (stocks/ETF/index). */
export const LISTED_HISTORY_START = "2026-07-12";

const ASSET_TYPE_RANK: Record<string, number> = {
  stock: 0,
  etf: 1,
  index: 2,
  fund: 3,
  bond: 4,
  commodity: 5,
  fx: 6,
};

const optionalAssetType = z
  .enum(["stock", "fund", "etf", "index", "bond", "commodity", "fx"])
  .optional();

type ResolvedAsset = {
  asset_type: string;
  asset_key: string;
  name: string;
  exchange_symbol: string | null;
};

export function escapeIlike(raw: string): string {
  return raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export function istCalendarDate(now: Date): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function normalizeSymbol(symbol: string): string {
  return symbol.trim().toUpperCase();
}

function oldestSyncedAt(synced: (string | null | undefined)[]): string | null {
  let oldest: string | null = null;
  for (const s of synced) {
    if (!s) continue;
    if (!oldest || s < oldest) oldest = s;
  }
  return oldest;
}

function parseAssetRow(row: Record<string, unknown>): ResolvedAsset {
  return {
    asset_type: String(row.asset_type ?? ""),
    asset_key: String(row.asset_key ?? ""),
    name: String(row.name ?? row.asset_key ?? ""),
    exchange_symbol: row.exchange_symbol != null ? String(row.exchange_symbol) : null,
  };
}

/** Prefer exact symbol match, then asset_type priority; optional filter by asset_type. */
export function pickBestAsset(
  candidates: ResolvedAsset[],
  symbolKey: string,
  assetTypeFilter?: string,
): ResolvedAsset | null {
  let pool = candidates;
  if (assetTypeFilter) {
    pool = pool.filter((c) => c.asset_type === assetTypeFilter);
    if (!pool.length) return null;
  }
  const ranked = [...pool].sort((a, b) => {
    const aExact =
      a.asset_key === symbolKey || a.exchange_symbol === symbolKey ? 0 : 1;
    const bExact =
      b.asset_key === symbolKey || b.exchange_symbol === symbolKey ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const ar = ASSET_TYPE_RANK[a.asset_type] ?? 99;
    const br = ASSET_TYPE_RANK[b.asset_type] ?? 99;
    if (ar !== br) return ar - br;
    return a.asset_key.localeCompare(b.asset_key);
  });
  return ranked[0] ?? null;
}

export function sortFindAssetMatches(
  items: {
    asset_type: string;
    asset_key: string;
    name: string;
    exchange_symbol: string | null;
    isin: string | null;
  }[],
  query: string,
): typeof items {
  const key = normalizeSymbol(query);
  const lowerQ = query.trim().toLowerCase();
  return [...items].sort((a, b) => {
    const score = (row: typeof a) => {
      if (key && (row.asset_key === key || row.exchange_symbol === key)) return 0;
      if (key && row.asset_key.startsWith(key)) return 1;
      if (lowerQ && row.name.toLowerCase() === lowerQ) return 2;
      if (lowerQ && row.name.toLowerCase().includes(lowerQ)) return 3;
      return 4;
    };
    const sa = score(a);
    const sb = score(b);
    if (sa !== sb) return sa - sb;
    return a.asset_key.localeCompare(b.asset_key);
  });
}

async function resolveAsset(
  client: SupabaseClient,
  symbol: string,
  assetType?: string,
): Promise<ResolvedAsset | null> {
  const key = normalizeSymbol(symbol);
  if (!key) return null;
  try {
    const { data, error } = await client
      .from("social_market_assets")
      .select("asset_type,asset_key,name,exchange_symbol")
      .or(`asset_key.eq.${key},exchange_symbol.eq.${key}`);
    if (error || !data?.length) return null;
    const candidates = (data as Record<string, unknown>[]).map(parseAssetRow);
    return pickBestAsset(candidates, key, assetType);
  } catch {
    return null;
  }
}

function unknownAsset(symbol: string): ToolResult<never> {
  return fail(`No asset found for ${symbol}; try find_asset`);
}

type HistoryRow = { as_of_date: string; close_price: number };

export function downsamplePriceHistory(
  rows: HistoryRow[],
  interval: "daily" | "weekly" | "monthly",
): { date: string; close: number }[] {
  const sorted = [...rows].sort((a, b) => a.as_of_date.localeCompare(b.as_of_date));
  if (interval === "daily") {
    return sorted.map((r) => ({ date: r.as_of_date, close: r.close_price }));
  }
  const buckets = new Map<string, HistoryRow>();
  for (const row of sorted) {
    let bucketKey: string;
    if (interval === "weekly") {
      bucketKey = isoWeekKey(row.as_of_date);
    } else {
      bucketKey = row.as_of_date.slice(0, 7);
    }
    const prev = buckets.get(bucketKey);
    if (!prev || row.as_of_date >= prev.as_of_date) {
      buckets.set(bucketKey, row);
    }
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, r]) => ({ date: r.as_of_date, close: r.close_price }));
}

/** Pick coarsest interval so down-sampled series fits MAX_ROWS (daily → weekly → monthly). */
export function pickAutoInterval(
  rowCount: number,
  requested?: "daily" | "weekly" | "monthly",
): "daily" | "weekly" | "monthly" {
  if (requested) return requested;
  const tryIntervals: Array<"daily" | "weekly" | "monthly"> = ["daily", "weekly", "monthly"];
  for (const interval of tryIntervals) {
    // weekly ≈ rowCount/5, monthly ≈ rowCount/22 — conservative caps:
    const approxBuckets =
      interval === "daily"
        ? rowCount
        : interval === "weekly"
          ? Math.ceil(rowCount / 5)
          : Math.ceil(rowCount / 22);
    if (approxBuckets <= MAX_ROWS) return interval;
  }
  return "monthly";
}

export function historyCoverageNote(assetType: string, actualFrom: string | null, requestedFrom: string): string | null {
  if (!actualFrom || actualFrom <= requestedFrom) return null;
  if (assetType === "stock" || assetType === "etf" || assetType === "index") {
    return `History for ${assetType}s in this dataset starts ${LISTED_HISTORY_START}; earliest row returned is ${actualFrom}.`;
  }
  return `Earliest price row in range is ${actualFrom} (requested from ${requestedFrom}).`;
}

async function fetchPriceHistoryRange(
  client: SupabaseClient,
  assetType: string,
  assetKey: string,
  from: string,
  to: string,
): Promise<HistoryRow[]> {
  const all: HistoryRow[] = [];
  let offset = 0;
  while (all.length < HISTORY_FETCH_CAP) {
    const pageSize = Math.min(HISTORY_PAGE_SIZE, HISTORY_FETCH_CAP - all.length);
    const fromIdx = offset;
    const toIdx = offset + pageSize - 1;
    const { data, error } = await client
      .from("social_market_price_history")
      .select("as_of_date,close_price")
      .eq("asset_type", assetType)
      .eq("asset_key", assetKey)
      .gte("as_of_date", from)
      .lte("as_of_date", to)
      .order("as_of_date", { ascending: true })
      .range(fromIdx, toIdx);
    if (error) break;
    const batch = (data ?? []).map((row: Record<string, unknown>) => ({
      as_of_date: String(row.as_of_date),
      close_price: Number(row.close_price),
    }));
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }
  return all;
}

/** ISO week bucket key (year-Www) from YYYY-MM-DD. */
export function isoWeekKey(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function rangePctChange(first: number | undefined, last: number | undefined): number | null {
  if (first == null || last == null || first === 0) return null;
  return ((last - first) / first) * 100;
}

const findAsset = defineTool({
  name: "find_asset",
  description:
    "Search listed assets by symbol, name, exchange symbol, or ISIN. Returns up to 10 matches; exact symbol hits first. Use when the user mentions a company and you need the correct NSE symbol or fund scheme code.",
  input: z.object({
    query: z.string().min(1).max(128),
  }),
  async execute(input, ctx) {
    const client = getClient(ctx);
    if (!client) return fail("Market data is not available right now.");
    const q = input.query.trim();
    if (!q) return fail("Enter a symbol or company name to search.");
    const pattern = `%${escapeIlike(q)}%`;
    try {
      const { data, error } = await client
        .from("social_market_assets")
        .select("asset_type,asset_key,name,exchange_symbol,isin")
        .or(
          `asset_key.ilike.${pattern},name.ilike.${pattern},exchange_symbol.ilike.${pattern},isin.ilike.${pattern}`,
        )
        .limit(50);
      if (error) return fail("Could not search assets.");
      const items =
        (data ?? []).map((row: Record<string, unknown>) => ({
          asset_type: String(row.asset_type ?? ""),
          asset_key: String(row.asset_key ?? ""),
          name: String(row.name ?? ""),
          exchange_symbol: row.exchange_symbol != null ? String(row.exchange_symbol) : null,
          isin: row.isin != null ? String(row.isin) : null,
        })) ?? [];
      const matches = sortFindAssetMatches(items, q).slice(0, 10);
      const asOf = ctx.now.toISOString();
      return ok({ matches }, asOf, SOURCE_ASSETS);
    } catch {
      return fail("Could not search assets.");
    }
  },
});

const getQuotes = defineTool({
  name: "get_quotes",
  description:
    "Latest price, change %, sector, and market cap for up to 25 symbols. Symbols are NSE-style tickers (resolve with find_asset if unsure). Optional asset_type disambiguates when several assets share a key.",
  input: z.object({
    symbols: z.array(z.string().min(1).max(64)).min(1).max(25),
    asset_type: optionalAssetType,
  }),
  async execute(input, ctx) {
    const client = getClient(ctx);
    if (!client) return fail("Market data is not available right now.");
    try {
      const resolved: ResolvedAsset[] = [];
      for (const sym of input.symbols) {
        const asset = await resolveAsset(client, sym, input.asset_type);
        if (!asset) return unknownAsset(sym);
        resolved.push(asset);
      }
      const quotes: {
        symbol: string;
        name: string;
        price: number | null;
        change_pct: number | null;
        previous_close: number | null;
        as_of_date: string | null;
        synced_at: string | null;
        sector: string | null;
        market_cap_cr: number | null;
      }[] = [];
      const syncedTimes: (string | null)[] = [];
      for (const asset of resolved) {
        const { data, error } = await client
          .from("social_market_assets")
          .select(
            "asset_key,name,price,change_pct,previous_close,as_of_date,synced_at,screener_sector,market_cap_cr",
          )
          .eq("asset_type", asset.asset_type)
          .eq("asset_key", asset.asset_key)
          .limit(1);
        if (error || !data?.length) return unknownAsset(asset.asset_key);
        const row = data[0] as Record<string, unknown>;
        const synced = row.synced_at != null ? String(row.synced_at) : null;
        syncedTimes.push(synced);
        quotes.push({
          symbol: asset.asset_key,
          name: String(row.name ?? asset.name),
          price: row.price != null ? Number(row.price) : null,
          change_pct: row.change_pct != null ? Number(row.change_pct) : null,
          previous_close: row.previous_close != null ? Number(row.previous_close) : null,
          as_of_date: row.as_of_date != null ? String(row.as_of_date) : null,
          synced_at: synced,
          sector: row.screener_sector != null ? String(row.screener_sector) : null,
          market_cap_cr: row.market_cap_cr != null ? Number(row.market_cap_cr) : null,
        });
      }
      return ok({ quotes }, oldestSyncedAt(syncedTimes), SOURCE_ASSETS);
    } catch {
      return fail("Could not load quotes.");
    }
  },
});

const getPriceHistory = defineTool({
  name: "get_price_history",
  description:
    "Historical closing prices for one symbol between dates. Fetches the full requested window (paginated), then returns daily or auto weekly/monthly buckets capped at tool row limit.",
  input: z.object({
    symbol: z.string().min(1).max(64),
    from: z.string().regex(DATE_RE),
    to: z.string().regex(DATE_RE).optional(),
    interval: z.enum(["daily", "weekly", "monthly"]).optional(),
    asset_type: optionalAssetType,
  }),
  async execute(input, ctx) {
    const client = getClient(ctx);
    if (!client) return fail("Market data is not available right now.");
    const to = input.to ?? istCalendarDate(ctx.now);
    if (input.from > to) return fail("Start date must be on or before end date.");
    try {
      const asset = await resolveAsset(client, input.symbol, input.asset_type);
      if (!asset) return unknownAsset(input.symbol);
      const raw = await fetchPriceHistoryRange(
        client,
        asset.asset_type,
        asset.asset_key,
        input.from,
        to,
      );
      if (!raw.length) {
        return fail(`No price history for ${asset.asset_key} between ${input.from} and ${to}.`);
      }
      const actualFrom = raw[0].as_of_date;
      const actualTo = raw[raw.length - 1].as_of_date;
      const interval = pickAutoInterval(raw.length, input.interval);
      let points = downsamplePriceHistory(raw, interval);
      if (points.length > MAX_ROWS) {
        points = points.slice(points.length - MAX_ROWS);
      }
      const firstClose = points[0]?.close;
      const lastClose = points[points.length - 1]?.close;
      const pctChange = rangePctChange(firstClose, lastClose);
      const note = historyCoverageNote(asset.asset_type, actualFrom, input.from);
      const asOf = points.length ? points[points.length - 1].date : null;
      return ok(
        {
          symbol: asset.asset_key,
          asset_type: asset.asset_type,
          from: input.from,
          to,
          actualFrom,
          actualTo,
          interval,
          interval_auto: input.interval == null,
          first_close: firstClose ?? null,
          last_close: lastClose ?? null,
          pct_change: pctChange,
          note,
          rows: points,
        },
        asOf,
        SOURCE_HISTORY,
      );
    } catch {
      return fail("Could not load price history.");
    }
  },
});

const getTrendSignal = defineTool({
  name: "get_trend_signal",
  description: "Latest 50/200 DMA trend signal for an NSE equity symbol (regime and distance vs moving averages).",
  input: z.object({
    symbol: z.string().min(1).max(64),
    asset_type: optionalAssetType,
  }),
  async execute(input, ctx) {
    const client = getClient(ctx);
    if (!client) return fail("Market data is not available right now.");
    try {
      const asset = await resolveAsset(client, input.symbol, input.asset_type);
      if (!asset) return unknownAsset(input.symbol);
      const nseSymbol = asset.exchange_symbol ?? asset.asset_key;
      const { data, error } = await client
        .from("nse_dma_signals")
        .select(
          "symbol,dma_50,dma_200,pct_vs_50,pct_vs_200,regime,as_of_date,updated_at",
        )
        .eq("symbol", nseSymbol)
        .order("as_of_date", { ascending: false })
        .limit(1);
      if (error) return fail("Could not load trend signal.");
      if (!data?.length) return fail(`No DMA signal for ${asset.asset_key}; try another symbol.`);
      const row = data[0] as Record<string, unknown>;
      const asOf =
        row.as_of_date != null
          ? String(row.as_of_date)
          : row.updated_at != null
            ? String(row.updated_at)
            : null;
      return ok(
        {
          symbol: asset.asset_key,
          dma_50: row.dma_50 != null ? Number(row.dma_50) : null,
          dma_200: row.dma_200 != null ? Number(row.dma_200) : null,
          pct_vs_50: row.pct_vs_50 != null ? Number(row.pct_vs_50) : null,
          pct_vs_200: row.pct_vs_200 != null ? Number(row.pct_vs_200) : null,
          regime: row.regime != null ? String(row.regime) : null,
          as_of_date: row.as_of_date != null ? String(row.as_of_date) : null,
        },
        asOf,
        SOURCE_DMA,
      );
    } catch {
      return fail("Could not load trend signal.");
    }
  },
});

const getAnalystConsensus = defineTool({
  name: "get_analyst_consensus",
  description:
    "TradingView-sourced analyst price targets and buy/hold/sell counts. Third-party consensus, not PocketEdge research.",
  input: z.object({
    symbol: z.string().min(1).max(64),
  }),
  async execute(input, ctx) {
    const client = getClient(ctx);
    if (!client) return fail("Market data is not available right now.");
    try {
      const asset = await resolveAsset(client, input.symbol);
      if (!asset) return unknownAsset(input.symbol);
      const { data, error } = await client
        .from("tradingview_analyst_consensus")
        .select(
          "asset_key,name,last_price,target_price_avg,target_price_high,target_price_low,recommendation_buy,recommendation_hold,recommendation_sell,analyst_count,synced_at",
        )
        .eq("asset_key", asset.asset_key)
        .limit(1);
      if (error) return fail("Could not load analyst consensus.");
      if (!data?.length) return fail(`No analyst consensus for ${asset.asset_key}.`);
      const row = data[0] as Record<string, unknown>;
      const synced = row.synced_at != null ? String(row.synced_at) : null;
      return ok(
        {
          symbol: asset.asset_key,
          name: row.name != null ? String(row.name) : asset.name,
          last_price: row.last_price != null ? Number(row.last_price) : null,
          target_price_avg: row.target_price_avg != null ? Number(row.target_price_avg) : null,
          target_price_high: row.target_price_high != null ? Number(row.target_price_high) : null,
          target_price_low: row.target_price_low != null ? Number(row.target_price_low) : null,
          recommendation_buy:
            row.recommendation_buy != null ? Number(row.recommendation_buy) : null,
          recommendation_hold:
            row.recommendation_hold != null ? Number(row.recommendation_hold) : null,
          recommendation_sell:
            row.recommendation_sell != null ? Number(row.recommendation_sell) : null,
          analyst_count: row.analyst_count != null ? Number(row.analyst_count) : null,
          synced_at: synced,
        },
        synced,
        SOURCE_CONSENSUS,
      );
    } catch {
      return fail("Could not load analyst consensus.");
    }
  },
});

export const marketTools: AgentTool[] = [
  findAsset,
  getQuotes,
  getPriceHistory,
  getTrendSignal,
  getAnalystConsensus,
];