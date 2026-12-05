import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { ToolContext } from "@/lib/agent-v2/types";

/**
 * pocketedge Supabase client acting AS the signed-in user (anon key + their JWT),
 * so row-level security applies. Use this for every pocketedge read.
 * Note: `social_portfolios` SELECT is open to all authenticated users (shared portfolios),
 * so portfolio reads MUST still filter `owner_id = ctx.userId`.
 */
export function userClient(ctx: ToolContext): SupabaseClient | undefined {
  const url = process.env.POCKETEDGE_SUPABASE_URL || process.env.NEXT_PUBLIC_POCKETEDGE_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_POCKETEDGE_SUPABASE_ANON_KEY;
  if (!url || !anon) return undefined;
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${ctx.accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Read-only client for the india-market-news project (news wire + advisor feed).
 * Configured with AGENT_NEWS_SUPABASE_URL / AGENT_NEWS_SUPABASE_KEY. Returns undefined
 * when not configured; news tools must then fail gracefully with a plain message.
 */
export function newsClient(): SupabaseClient | undefined {
  const url = process.env.AGENT_NEWS_SUPABASE_URL;
  const key = process.env.AGENT_NEWS_SUPABASE_KEY;
  if (!url || !key) return undefined;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
