import assert from "node:assert/strict";
import test from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  downsamplePriceHistory,
  escapeIlike,
  isoWeekKey,
  marketTools,
  setUserClientFactoryForTests,
} from "@/lib/agent-v2/tools/market";
import type { ToolContext } from "@/lib/agent-v2/types";
import { MAX_ROWS } from "@/lib/agent-v2/types";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token",
  now: new Date("2026-06-15T10:00:00.000Z"),
};

const assetRow = {
  asset_type: "equity",
  asset_key: "RELIANCE",
  name: "Reliance Industries",
  exchange_symbol: "RELIANCE",
  isin: "INE002A01018",
  price: 2500,
  change_pct: 1.2,
  previous_close: 2470,
  as_of_date: "2026-06-14",
  synced_at: "2026-06-14T18:00:00.000Z",
  screener_sector: "Energy",
  market_cap_cr: 1700000,
};

type Filter = { op: string; col: string; val: string };

function makeMockClient(handlers: {
  assets?: unknown[];
  assetsByKey?: Record<string, unknown>;
  history?: { as_of_date: string; close_price: number }[];
  dma?: unknown[];
  consensus?: unknown[];
}): SupabaseClient {
  return {
    from(table: string) {
      const filters: Filter[] = [];
      let orderCol: string | null = null;
      let orderAsc = true;
      let limitN: number | undefined;
      const state = {
        select(cols: string) {
          return terminal;
        },
      };
      const terminal = {
        select(cols: string) {
          return chain;
        },
        eq(col: string, val: string) {
          filters.push({ op: "eq", col, val });
          return chain;
        },
        or(expr: string) {
          filters.push({ op: "or", col: "", val: expr });
          return chain;
        },
        ilike(col: string, val: string) {
          filters.push({ op: "ilike", col, val });
          return chain;
        },
        gte(col: string, val: string) {
          filters.push({ op: "gte", col, val });
          return chain;
        },
        lte(col: string, val: string) {
          filters.push({ op: "lte", col, val });
          return chain;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          orderCol = col;
          orderAsc = opts?.ascending !== false;
          return chain;
        },
        limit(n: number) {
          limitN = n;
          return chain;
        },
        then(onFulfilled: (v: unknown) => unknown) {
          return Promise.resolve(run()).then(onFulfilled);
        },
      };
      const chain = {
        ...terminal,
        select(cols: string) {
          return chain;
        },
        then(onFulfilled: (v: { data: unknown; error: null }) => unknown, onRejected?: (e: unknown) => unknown) {
          return Promise.resolve(run()).then(onFulfilled, onRejected);
        },
      };

      function run(): { data: unknown; error: null } {
        if (table === "social_market_assets") {
          const orFilter = filters.find((f) => f.op === "or");
          const typeEq = filters.find((f) => f.col === "asset_type");
          const keyEq = filters.find((f) => f.col === "asset_key");
          if (typeEq && keyEq && handlers.assetsByKey) {
            const row = handlers.assetsByKey[keyEq.val];
            return { data: row ? [row] : [], error: null };
          }
          if (orFilter?.val.includes(".eq.")) {
            const key = orFilter.val.match(/asset_key\.eq\.([^,]+)/)?.[1];
            if (key && handlers.assetsByKey?.[key]) {
              return { data: [handlers.assetsByKey[key]], error: null };
            }
            return { data: [], error: null };
          }
          return { data: handlers.assets ?? [], error: null };
        }
        if (table === "social_market_price_history") {
          let rows = [...(handlers.history ?? [])];
          const from = filters.find((f) => f.col === "as_of_date" && f.op === "gte")?.val;
          const to = filters.find((f) => f.col === "as_of_date" && f.op === "lte")?.val;
          if (from) rows = rows.filter((r) => r.as_of_date >= from);
          if (to) rows = rows.filter((r) => r.as_of_date <= to);
          rows.sort((a, b) => a.as_of_date.localeCompare(b.as_of_date));
          if (orderCol === "as_of_date" && orderAsc === false) {
            rows.sort((a, b) => b.as_of_date.localeCompare(a.as_of_date));
          }
          if (limitN != null) rows = rows.slice(0, limitN);
          return { data: rows, error: null };
        }
        if (table === "nse_dma_signals") {
          return { data: handlers.dma ?? [], error: null };
        }
        if (table === "tradingview_analyst_consensus") {
          return { data: handlers.consensus ?? [], error: null };
        }
        return { data: [], error: null };
      }

      return chain;
    },
  } as unknown as SupabaseClient;
}

function toolByName(name: string) {
  const t = marketTools.find((x) => x.name === name);
  assert.ok(t, `tool ${name}`);
  return t;
}

test.afterEach(() => {
  setUserClientFactoryForTests(null);
});

test("escapeIlike escapes wildcards", () => {
  assert.equal(escapeIlike("100%_x"), "100\\%\\_x");
});

test("downsample weekly keeps last close in each week", () => {
  const rows = [
    { as_of_date: "2026-01-05", close_price: 100 },
    { as_of_date: "2026-01-07", close_price: 105 },
    { as_of_date: "2026-01-12", close_price: 110 },
  ];
  const out = downsamplePriceHistory(rows, "weekly");
  assert.equal(out.length, 2);
  assert.equal(out[0].close, 105);
  assert.equal(out[1].close, 110);
  assert.ok(isoWeekKey("2026-01-07"));
});

test("get_quotes resolves via exchange_symbol and returns quote fields", async () => {
  setUserClientFactoryForTests(() =>
    makeMockClient({
      assetsByKey: { RELIANCE: assetRow },
    }),
  );
  const res = await toolByName("get_quotes").execute({ symbols: ["reliance"] }, ctx);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const quotes = res.data as { quotes: { symbol: string; price: number | null }[] };
  assert.equal(quotes.quotes.length, 1);
  assert.equal(quotes.quotes[0].symbol, "RELIANCE");
  assert.equal(quotes.quotes[0].price, 2500);
  assert.equal(res.asOf, "2026-06-14T18:00:00.000Z");
});

test("unknown symbol fails with find_asset hint", async () => {
  setUserClientFactoryForTests(() => makeMockClient({ assetsByKey: {} }));
  const res = await toolByName("get_quotes").execute({ symbols: ["NOPE"] }, ctx);
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.match(res.error, /find_asset/);
});

test("get_price_history monthly down-sample and pct change", async () => {
  const history = [
    { as_of_date: "2026-01-10", close_price: 100 },
    { as_of_date: "2026-01-20", close_price: 110 },
    { as_of_date: "2026-02-05", close_price: 120 },
    { as_of_date: "2026-02-15", close_price: 130 },
  ];
  setUserClientFactoryForTests(() =>
    makeMockClient({
      assetsByKey: { RELIANCE: assetRow },
      history,
    }),
  );
  const res = await toolByName("get_price_history").execute(
    {
      symbol: "RELIANCE",
      from: "2026-01-01",
      to: "2026-02-28",
      interval: "monthly",
    },
    ctx,
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const hist = res.data as {
    rows: { close: number }[];
    first_close: number | null;
    last_close: number | null;
    pct_change: number | null;
  };
  assert.equal(hist.rows.length, 2);
  assert.equal(hist.first_close, 110);
  assert.equal(hist.last_close, 130);
  assert.equal(hist.pct_change, 200 / 11);
});

test("get_price_history caps rows at MAX_ROWS", async () => {
  const daily: { as_of_date: string; close_price: number }[] = [];
  for (let i = 0; i < MAX_ROWS + 50; i++) {
    const d = new Date(Date.UTC(2025, 0, 1 + i));
    daily.push({
      as_of_date: d.toISOString().slice(0, 10),
      close_price: 100 + i,
    });
  }
  setUserClientFactoryForTests(() =>
    makeMockClient({
      assetsByKey: { RELIANCE: assetRow },
      history: daily,
    }),
  );
  const from = daily[0].as_of_date;
  const to = daily[daily.length - 1].as_of_date;
  const res = await toolByName("get_price_history").execute(
    { symbol: "RELIANCE", from, to, interval: "daily" },
    ctx,
  );
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const capped = res.data as { rows: { close: number }[] };
  assert.equal(capped.rows.length, MAX_ROWS);
  assert.equal(capped.rows[0].close, daily[daily.length - MAX_ROWS].close_price);
});