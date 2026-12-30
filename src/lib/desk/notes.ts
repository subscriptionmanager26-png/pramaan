import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

import { DESK_ALL_NOTES_TAG, DESK_NOTES_TAG, deskNoteTag, type DeskTopic } from "@/lib/desk/format";
import type { NewsItem, ResearchArticle } from "@/lib/site";

/**
 * Desk notes live in the pocketedge Supabase table `desk_notes` (see
 * supabase/pocketedge-migrations/20261230120000_desk_notes.sql). Reads are cached with the
 * `desk-notes` tag; POST /api/desk/publish (and /api/desk/revalidate) invalidates it.
 *
 * Single notes are cached per slug with no time limit: a publish refreshes only the notes it
 * sent. (With one shared tag and an hourly timer, crawlers re-rendered all 1,000+ note pages
 * over and over, which used up the Hobby plan's ISR writes and CPU.)
 */
export { DESK_NOTES_TAG };

/** Safety net for list pages if a publish forgets to call the revalidate endpoint. */
const REVALIDATE_SECONDS = 3600;

/** "More from the desk" on note pages: a week-old list is fine there, and it keeps each
 * note page from re-rendering more than weekly. */
const SIDEBAR_REVALIDATE_SECONDS = 7 * 24 * 3600;

/** PostgREST caps responses (1000 rows by default), so list queries page through. */
const PAGE_SIZE = 1000;

const SUMMARY_COLUMNS = "slug, title, summary, company_or_sector, topic, published_at, image";
const FULL_COLUMNS =
  "slug, title, summary, category, company_or_sector, topic, published_at, read_minutes, image, key_takeaways, body, source_note";

type SummaryRow = {
  slug: string;
  title: string;
  summary: string;
  company_or_sector: string;
  topic: DeskTopic;
  published_at: string;
  image: string;
};

type FullRow = SummaryRow & {
  category: ResearchArticle["category"];
  read_minutes: number;
  key_takeaways: string[] | null;
  body: string[] | null;
  source_note: string | null;
};

let client: SupabaseClient | null | undefined;

function deskClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_POCKETEDGE_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_POCKETEDGE_SUPABASE_ANON_KEY;
  client =
    url && anon
      ? createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  if (!client) console.warn("[desk] Supabase is not configured; the news desk will be empty.");
  return client;
}

function toNewsItem(row: SummaryRow): NewsItem {
  return {
    slug: row.slug,
    headline: row.title,
    summary: row.summary,
    source: "Pramaan Desk",
    publishedAt: row.published_at,
    topic: row.topic,
    url: `/news/${row.slug}`,
    image: row.image,
    companyOrSector: row.company_or_sector,
  };
}

function toArticle(row: FullRow): ResearchArticle {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    category: row.category,
    companyOrSector: row.company_or_sector,
    publishedAt: row.published_at,
    readMinutes: row.read_minutes,
    image: row.image,
    body: row.body ?? [],
    ...(row.key_takeaways?.length ? { keyTakeaways: row.key_takeaways } : {}),
    ...(row.source_note ? { sourceNote: row.source_note } : {}),
  };
}

/**
 * Newest desk notes as news-rail items, optionally for one topic. Capped so each cache entry
 * stays small (the archive grows by several notes a day). Errors throw so a stale page is kept.
 */
export const listLatestDeskNews = unstable_cache(
  async (limit: number, topic?: DeskTopic): Promise<NewsItem[]> => {
    const supabase = deskClient();
    if (!supabase) return [];
    let query = supabase
      .from("desk_notes")
      .select(SUMMARY_COLUMNS)
      .order("published_at", { ascending: false })
      .order("slug", { ascending: true })
      .limit(Math.min(Math.max(limit, 1), 200));
    if (topic) query = query.eq("topic", topic);
    const { data, error } = await query;
    if (error) throw new Error(`[desk] list failed: ${error.message}`);
    return ((data ?? []) as SummaryRow[]).map(toNewsItem);
  },
  ["desk-news-latest-v1"],
  { tags: [DESK_NOTES_TAG], revalidate: REVALIDATE_SECONDS },
);

/** Slug + publish time of every note (for the sitemap). Pages through the PostgREST cap. */
export const listDeskSitemapEntries = unstable_cache(
  async (): Promise<{ slug: string; publishedAt: string }[]> => {
    const supabase = deskClient();
    if (!supabase) return [];
    const out: { slug: string; publishedAt: string }[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("desk_notes")
        .select("slug, published_at")
        .order("published_at", { ascending: false })
        .order("slug", { ascending: true })
        .range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(`[desk] sitemap list failed: ${error.message}`);
      const rows = (data ?? []) as { slug: string; published_at: string }[];
      for (const r of rows) out.push({ slug: r.slug, publishedAt: r.published_at });
      if (rows.length < PAGE_SIZE) break;
    }
    return out;
  },
  ["desk-sitemap-v1"],
  { tags: [DESK_NOTES_TAG], revalidate: REVALIDATE_SECONDS },
);

async function fetchDeskNote(slug: string): Promise<ResearchArticle | null> {
  const supabase = deskClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("desk_notes")
    .select(FULL_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`[desk] get ${slug} failed: ${error.message}`);
  return data ? toArticle(data as FullRow) : null;
}

/** One full desk note, or null when the slug does not exist. Cached until that note is
 * published again (or a full revalidate). */
export function getDeskNote(slug: string): Promise<ResearchArticle | null> {
  return unstable_cache(fetchDeskNote, ["desk-note-v2", slug], {
    tags: [deskNoteTag(slug), DESK_ALL_NOTES_TAG],
    revalidate: false,
  })(slug);
}

/** The few newest notes for the sidebar of a note page. Not tied to publishes on purpose. */
export const listDeskSidebarNews = unstable_cache(
  async (limit: number): Promise<NewsItem[]> => {
    const supabase = deskClient();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("desk_notes")
      .select(SUMMARY_COLUMNS)
      .order("published_at", { ascending: false })
      .order("slug", { ascending: true })
      .limit(Math.min(Math.max(limit, 1), 20));
    if (error) throw new Error(`[desk] sidebar list failed: ${error.message}`);
    return ((data ?? []) as SummaryRow[]).map(toNewsItem);
  },
  ["desk-news-sidebar-v1"],
  { tags: [DESK_ALL_NOTES_TAG], revalidate: SIDEBAR_REVALIDATE_SECONDS },
);
