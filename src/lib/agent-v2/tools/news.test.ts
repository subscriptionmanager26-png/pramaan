import assert from "node:assert/strict";
import test from "node:test";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  escapeIlike,
  excerpt280,
  getNewsInputSchema,
  newsDedupeKey,
  newsTools,
  runGetAdvisorPosts,
  runGetNews,
} from "@/lib/agent-v2/tools/news";
import type { ToolContext } from "@/lib/agent-v2/types";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token",
  now: new Date("2026-12-02T12:00:00.000Z"),
};

type QueryResult = { data: unknown[] | null; error: { message: string } | null };

function makeAwaitableBuilder(result: QueryResult) {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  for (const m of ["select", "eq", "or", "order", "limit", "in", "ilike"]) {
    builder[m] = chain;
  }
  builder.then = (onFulfilled: (v: QueryResult) => unknown, onRejected?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(onFulfilled, onRejected);
  return builder;
}

function makeClient(handlers: Record<string, () => QueryResult>): SupabaseClient {
  return {
    from: (table: string) => {
      const handler = handlers[table];
      if (!handler) {
        return makeAwaitableBuilder({ data: [], error: null }) as never;
      }
      return makeAwaitableBuilder(handler()) as never;
    },
  } as unknown as SupabaseClient;
}

test("escapeIlike escapes wildcards", () => {
  assert.equal(escapeIlike("a%b_c"), "a\\%b\\_c");
});

test("excerpt280 uses title and caps body", () => {
  assert.equal(excerpt280("Hello", "ignored"), "Hello");
  const long = "x".repeat(300);
  assert.equal(excerpt280(null, long).length, 280);
  assert.ok(excerpt280(null, long).endsWith("..."));
});

test("newsDedupeKey prefers external_id then title and date", () => {
  assert.equal(
    newsDedupeKey({
      id: "1",
      external_id: "wire-99",
      title: "T",
      published_at: "2026-12-02T08:00:00.000Z",
    }),
    "ext:wire-99",
  );
  assert.equal(
    newsDedupeKey({ id: "1", title: "Same", published_at: "2026-12-02T08:00:00.000Z" }),
    "title:same|2026-12-02",
  );
  assert.equal(newsDedupeKey({ id: "1", title: "Same" }), "title:same");
});

test("get_news fails when news client is not configured", async () => {
  const prevUrl = process.env.AGENT_NEWS_SUPABASE_URL;
  const prevKey = process.env.AGENT_NEWS_SUPABASE_KEY;
  delete process.env.AGENT_NEWS_SUPABASE_URL;
  delete process.env.AGENT_NEWS_SUPABASE_KEY;
  try {
    const tool = newsTools.find((t) => t.name === "get_news");
    assert.ok(tool);
    const result = await tool.execute(getNewsInputSchema.parse({}), ctx);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error, "News data is not connected yet");
  } finally {
    if (prevUrl) process.env.AGENT_NEWS_SUPABASE_URL = prevUrl;
    if (prevKey) process.env.AGENT_NEWS_SUPABASE_KEY = prevKey;
  }
});

test("runGetNews dedupes articles across tickers", async () => {
  const sb = makeClient({
    mn_news_items: () => ({
      data: [
        {
          id: "n1",
          title: "Deal signed",
          summary: "s",
          published_at: "2026-12-02T08:00:00.000Z",
          first_seen_at: "2026-12-02T08:00:00.000Z",
          source: "Mint",
          ticker: "RELIANCE",
          company_name: "Reliance Industries",
          external_id: "story-abc",
        },
        {
          id: "n2",
          title: "Deal signed",
          summary: "s",
          published_at: "2026-12-02T07:00:00.000Z",
          first_seen_at: "2026-12-02T07:00:00.000Z",
          source: "Mint",
          ticker: "ONGC",
          company_name: "ONGC",
          external_id: "story-abc",
        },
      ],
      error: null,
    }),
    mn_news_ai_summaries: () => ({
      data: [
        {
          news_item_id: "n1",
          bullets: ["Bullet one", "Bullet two"],
          summary: null,
        },
      ],
      error: null,
    }),
  });

  const result = await runGetNews(getNewsInputSchema.parse({ limit: 5 }), ctx, sb);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.items.length, 1);
  assert.deepEqual(result.data.items[0].tickers.sort(), ["ONGC", "RELIANCE"]);
  assert.equal(result.data.items[0].company_name, "Reliance Industries");
  assert.deepEqual(result.data.items[0].summary_bullets, ["Bullet one", "Bullet two"]);
  assert.equal(result.asOf, "2026-12-02T08:00:00.000Z");
});

test("runGetNews respects limit cap", async () => {
  const rows = Array.from({ length: 50 }, (_, i) => ({
    id: `n${i}`,
    title: `Story ${i}`,
    summary: null,
    published_at: `2026-12-02T${String(10 - Math.min(i, 9)).padStart(2, "0")}:00:00.000Z`,
    first_seen_at: null,
    source: "Wire",
    ticker: "TCS",
    company_name: null,
    external_id: `ext-${i}`,
  }));

  const sb = makeClient({
    mn_news_items: () => ({ data: rows, error: null }),
    mn_news_ai_summaries: () => ({ data: [], error: null }),
  });

  const result = await runGetNews(getNewsInputSchema.parse({ limit: 40 }), ctx, sb);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.items.length, 40);
});

test("runGetAdvisorPosts caps excerpt and skips retweets", async () => {
  const longBody = "word ".repeat(200);
  const sb = makeClient({
    af_content_items: () => ({
      data: [
        {
          id: "c1",
          title: null,
          summary: null,
          published_at: "2026-12-01T10:00:00.000Z",
          first_seen_at: null,
          url: "https://x.com/u/status/1",
          platform: "twitter",
          is_retweet: false,
          advisor_name: "Advisor One",
        },
        {
          id: "c2",
          title: "RT @someone old",
          summary: null,
          published_at: "2026-12-01T09:00:00.000Z",
          first_seen_at: null,
          url: "https://x.com/u/status/2",
          platform: "twitter",
          is_retweet: false,
          advisor_name: "Advisor One",
        },
      ],
      error: null,
    }),
    af_content_bodies: () => ({
      data: [{ content_id: "c1", body_text: longBody }],
      error: null,
    }),
  });

  const result = await runGetAdvisorPosts(
    { since_hours: 72, limit: 10 },
    ctx,
    sb,
  );
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.items.length, 1);
  assert.equal(result.data.items[0].advisor_name, "Advisor One");
  assert.equal(result.data.items[0].excerpt.length, 280);
  assert.ok(result.data.items[0].excerpt.endsWith("..."));
});

test("runGetAdvisorPosts respects limit", async () => {
  const items = Array.from({ length: 20 }, (_, i) => ({
    id: `c${i}`,
    title: `Post ${i}`,
    summary: null,
    published_at: `2026-12-01T${String(i).padStart(2, "0")}:00:00.000Z`,
    first_seen_at: null,
    url: `https://x.com/u/status/${i}`,
    platform: "twitter" as const,
    is_retweet: false,
    advisor_name: "A",
  }));

  const sb = makeClient({
    af_content_items: () => ({ data: items, error: null }),
    af_content_bodies: () => ({ data: [], error: null }),
  });

  const result = await runGetAdvisorPosts({ since_hours: 720, limit: 30 }, ctx, sb);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.data.items.length, 20);
});