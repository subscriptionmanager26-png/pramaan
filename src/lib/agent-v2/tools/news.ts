import { z } from "zod";

import { newsClient } from "@/lib/agent-v2/supabase";
import { defineTool, fail, MAX_ROWS, ok, type ToolContext, type ToolResult } from "@/lib/agent-v2/types";
import type { SupabaseClient } from "@supabase/supabase-js";

const NEWS_NOT_CONNECTED = "News data is not connected yet";

const platformSchema = z.enum(["twitter", "substack"]);

export const getNewsInputSchema = z.object({
  ticker: z.string().min(1).optional(),
  query: z.string().min(1).optional(),
  since_hours: z.number().int().min(1).max(720).optional().default(48),
  limit: z.number().int().min(1).max(40).optional().default(15),
});

export const getAdvisorPostsInputSchema = z.object({
  ticker: z.string().min(1).optional(),
  query: z.string().min(1).optional(),
  since_hours: z.number().int().min(1).max(720).optional().default(72),
  platform: platformSchema.optional(),
  limit: z.number().int().min(1).max(30).optional().default(10),
});

export type GetNewsOutput = {
  items: {
    title: string;
    company_name: string | null;
    publisher: string | null;
    published_at: string;
    tickers: string[];
    summary_bullets: string[] | null;
  }[];
};

export type GetAdvisorPostsOutput = {
  items: {
    advisor_name: string | null;
    platform: "twitter" | "substack";
    published_at: string;
    excerpt: string;
    url: string;
  }[];
};

/** Escape `%` and `_` for PostgREST ilike patterns. */
export function escapeIlike(input: string): string {
  return input.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export function excerpt280(title: string | null | undefined, body: string | null | undefined): string {
  const t = title?.trim();
  if (t) return t.length <= 280 ? t : `${t.slice(0, 277)}...`;
  const b = body?.replace(/\s+/g, " ").trim() ?? "";
  if (!b) return "";
  return b.length <= 280 ? b : `${b.slice(0, 277)}...`;
}

export function publishedAtDate(iso: string | null | undefined): string {
  if (!iso?.trim()) return "";
  return iso.slice(0, 10);
}

export function newsDedupeKey(row: {
  external_id?: string | null;
  title?: string | null;
  published_at?: string | null;
  first_seen_at?: string | null;
  id: string;
}): string {
  const ext = row.external_id?.trim();
  if (ext) return `ext:${ext}`;
  const title = row.title?.trim().toLowerCase();
  if (title) {
    const day = publishedAtDate(row.published_at ?? row.first_seen_at);
    if (day) return `title:${title}|${day}`;
    return `title:${title}`;
  }
  return `id:${row.id}`;
}

function windowStartIso(ctx: ToolContext, sinceHours: number): string {
  return new Date(ctx.now.getTime() - sinceHours * 60 * 60 * 1000).toISOString();
}

function clampLimit(requested: number, max: number): number {
  return Math.min(requested, max, MAX_ROWS);
}

function normalizeBullets(raw: unknown): string[] | null {
  if (raw == null) return null;
  if (Array.isArray(raw)) {
    const bullets = raw.map((x) => String(x).trim()).filter(Boolean);
    return bullets.length ? bullets : null;
  }
  if (typeof raw === "string" && raw.trim()) {
    return [raw.trim()];
  }
  return null;
}

type MnNewsRow = {
  id: string;
  title: string | null;
  summary: string | null;
  published_at: string | null;
  first_seen_at: string | null;
  source: string | null;
  ticker: string | null;
  company_name: string | null;
  external_id: string | null;
};

type SummaryRow = {
  news_item_id: string;
  bullets: unknown;
  summary: string | null;
};

export async function runGetNews(
  input: z.infer<typeof getNewsInputSchema>,
  ctx: ToolContext,
  sb: SupabaseClient,
): Promise<ToolResult<GetNewsOutput>> {
  const sinceHours = input.since_hours ?? 48;
  const limit = clampLimit(input.limit ?? 15, 40);
  const windowStart = windowStartIso(ctx, sinceHours);
  const fetchLimit = Math.min(limit * 4, MAX_ROWS);

  let q = sb
    .from("mn_news_items")
    .select(
      "id,title,summary,published_at,first_seen_at,source,ticker,company_name,external_id",
    )
    .or(`published_at.gte.${windowStart},first_seen_at.gte.${windowStart}`)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(fetchLimit);

  if (input.ticker?.trim()) {
    q = q.eq("ticker", input.ticker.trim().toUpperCase());
  }

  const pattern = input.query?.trim();
  if (pattern) {
    const esc = escapeIlike(pattern);
    q = q.or(`title.ilike.%${esc}%,summary.ilike.%${esc}%`);
  }

  const { data: rows, error } = await q;
  if (error) return fail("Could not load market news");

  const list = (rows ?? []) as MnNewsRow[];
  const byKey = new Map<
    string,
    {
      row: MnNewsRow;
      tickers: Set<string>;
    }
  >();

  for (const row of list) {
    const key = newsDedupeKey(row);
    const existing = byKey.get(key);
    const ticker = row.ticker?.trim().toUpperCase();
    if (existing) {
      if (ticker) existing.tickers.add(ticker);
      const existingPub = existing.row.published_at ?? existing.row.first_seen_at ?? "";
      const rowPub = row.published_at ?? row.first_seen_at ?? "";
      if (rowPub > existingPub) existing.row = row;
    } else {
      byKey.set(key, {
        row,
        tickers: new Set(ticker ? [ticker] : []),
      });
    }
  }

  const deduped = [...byKey.values()]
    .sort((a, b) => {
      const ta = a.row.published_at ?? a.row.first_seen_at ?? "";
      const tb = b.row.published_at ?? b.row.first_seen_at ?? "";
      return tb.localeCompare(ta);
    })
    .slice(0, limit);

  const ids = deduped.map((d) => d.row.id);
  const bulletsByNewsId = new Map<string, string[] | null>();
  if (ids.length) {
    const { data: sums, error: sumErr } = await sb
      .from("mn_news_ai_summaries")
      .select("news_item_id,bullets,summary")
      .in("news_item_id", ids);
    if (sumErr) return fail("Could not load news summaries");
    for (const s of (sums ?? []) as SummaryRow[]) {
      const bullets = normalizeBullets(s.bullets) ?? (s.summary?.trim() ? [s.summary.trim()] : null);
      bulletsByNewsId.set(s.news_item_id, bullets);
    }
  }

  const items = deduped.map(({ row, tickers }) => ({
    title: row.title?.trim() || "Untitled",
    company_name: row.company_name?.trim() || null,
    publisher: row.source?.trim() || null,
    published_at: row.published_at ?? row.first_seen_at ?? ctx.now.toISOString(),
    tickers: [...tickers].sort(),
    summary_bullets: bulletsByNewsId.get(row.id) ?? null,
  }));

  const asOf =
    items.reduce<string | null>((best, item) => {
      if (!best || item.published_at > best) return item.published_at;
      return best;
    }, null) ?? null;

  return ok(
    { items },
    asOf,
    { name: "india-market-news.mn_news_items", detail: `last ${sinceHours}h` },
  );
}

type AfContentRow = {
  id: string;
  title: string | null;
  summary: string | null;
  published_at: string | null;
  first_seen_at: string | null;
  url: string;
  platform: "twitter" | "substack";
  is_retweet: boolean | null;
  advisor_name: string | null;
};

type BodyRow = {
  content_id: string;
  body_text: string | null;
};

export async function runGetAdvisorPosts(
  input: z.infer<typeof getAdvisorPostsInputSchema>,
  ctx: ToolContext,
  sb: SupabaseClient,
): Promise<ToolResult<GetAdvisorPostsOutput>> {
  const sinceHours = input.since_hours ?? 72;
  const limit = clampLimit(input.limit ?? 10, 30);
  const windowStart = windowStartIso(ctx, sinceHours);
  const fetchLimit = Math.min(limit * 3, MAX_ROWS);

  let q = sb
    .from("af_content_items")
    .select(
      "id,title,summary,published_at,first_seen_at,url,platform,is_retweet,advisor_name",
    )
    .eq("is_retweet", false)
    .or(`published_at.gte.${windowStart},first_seen_at.gte.${windowStart}`)
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(fetchLimit);

  if (input.platform) {
    q = q.eq("platform", input.platform);
  }

  const ticker = input.ticker?.trim();
  const textQuery = input.query?.trim();
  if (ticker) {
    const esc = escapeIlike(ticker);
    q = q.or(`title.ilike.%${esc}%,summary.ilike.%${esc}%`);
  } else if (textQuery) {
    const esc = escapeIlike(textQuery);
    q = q.or(`title.ilike.%${esc}%,summary.ilike.%${esc}%`);
  }

  const { data: rows, error } = await q;
  if (error) return fail("Could not load advisor posts");

  let list = ((rows ?? []) as AfContentRow[]).filter((row) => {
    if (row.is_retweet) return false;
    const t = row.title ?? "";
    const s = row.summary ?? "";
    if (/^\s*rt\s+@/i.test(t) || /^\s*rt\s+/i.test(t)) return false;
    if (/^\s*rt\s+@/i.test(s) || /^\s*rt\s+/i.test(s)) return false;
    return true;
  });

  if (ticker && textQuery) {
    const needle = textQuery.toLowerCase();
    list = list.filter(
      (row) =>
        row.title?.toLowerCase().includes(needle) || row.summary?.toLowerCase().includes(needle),
    );
  }

  list = list.slice(0, limit);

  const needBody = list.filter((row) => !row.title?.trim());
  const bodyById = new Map<string, string | null>();
  if (needBody.length) {
    const ids = needBody.map((r) => r.id);
    const { data: bodies, error: bodyErr } = await sb
      .from("af_content_bodies")
      .select("content_id,body_text")
      .in("content_id", ids);
    if (bodyErr) return fail("Could not load advisor post excerpts");
    for (const b of (bodies ?? []) as BodyRow[]) {
      bodyById.set(b.content_id, b.body_text);
    }
  }

  const items = list.map((row) => {
    const advisorName = row.advisor_name?.trim() || null;
    const excerpt = excerpt280(row.title, bodyById.get(row.id) ?? row.summary);
    return {
      advisor_name: advisorName,
      platform: row.platform,
      published_at: row.published_at ?? row.first_seen_at ?? ctx.now.toISOString(),
      excerpt,
      url: row.url,
    };
  });

  const asOf =
    items.reduce<string | null>((best, item) => {
      if (!best || item.published_at > best) return item.published_at;
      return best;
    }, null) ?? null;

  return ok(
    { items },
    asOf,
    { name: "india-market-news.af_content_items", detail: `last ${sinceHours}h` },
  );
}

async function withNewsClient<T>(
  ctx: ToolContext,
  run: (sb: SupabaseClient) => Promise<ToolResult<T>>,
): Promise<ToolResult<T>> {
  try {
    const sb = newsClient();
    if (!sb) return fail(NEWS_NOT_CONNECTED);
    return await run(sb);
  } catch {
    return fail("News lookup failed");
  }
}

export const newsTools = [
  defineTool({
    name: "get_news",
    description:
      "Recent India market news wire headlines with optional ticker or keyword filter, AI summary bullets when available, publisher and company name.",
    input: getNewsInputSchema,
    execute: (input, ctx) => withNewsClient(ctx, (sb) => runGetNews(input, ctx, sb)),
  }),
  defineTool({
    name: "get_advisor_posts",
    description:
      "Recent posts from SEBI-registered advisors on Twitter or Substack (excludes retweets). Returns short excerpts only, not full article text.",
    input: getAdvisorPostsInputSchema,
    execute: (input, ctx) => withNewsClient(ctx, (sb) => runGetAdvisorPosts(input, ctx, sb)),
  }),
];