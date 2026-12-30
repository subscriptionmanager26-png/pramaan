import { timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only helpers for the desk API routes. The service role key never leaves Vercel:
 * the desk automation holds only DESK_PUBLISH_SECRET.
 */
export function deskRequestAuthorized(request: Request): boolean {
  const secret = process.env.DESK_PUBLISH_SECRET?.trim();
  const header = request.headers.get("authorization");
  if (!secret || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice("Bearer ".length).trim());
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function deskSupabaseUrl(): string {
  const url =
    process.env.POCKETEDGE_SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_POCKETEDGE_SUPABASE_URL?.trim();
  if (!url) throw new Error("POCKETEDGE_SUPABASE_URL is not configured.");
  return url;
}

let admin: SupabaseClient | null = null;
export function deskAdminClient(): SupabaseClient {
  if (admin) return admin;
  const key = process.env.POCKETEDGE_SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!key) throw new Error("POCKETEDGE_SUPABASE_SERVICE_ROLE_KEY is not configured.");
  admin = createClient(deskSupabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}
