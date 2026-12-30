/**
 * Client for the site's desk API. Scripts hold only DESK_PUBLISH_SECRET; the Supabase service
 * role key stays in Vercel.
 *
 * Env (from the shell, .env.local or .env):
 *   DESK_PUBLISH_SECRET   same value as the Vercel env var
 *   DESK_SITE_URL         optional, default https://www.pocketedge.in
 */
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

import { loadAfEnv } from "../src/lib/af/env";
import type { DeskNote, DeskNoteInput } from "../src/lib/desk/schema";

export { deskNoteSchema } from "../src/lib/desk/schema";
export type { DeskNote, DeskNoteInput };

loadAfEnv();

export function siteUrl(): string {
  return (process.env.DESK_SITE_URL || "https://www.pocketedge.in").replace(/\/$/, "");
}

function authHeader(): Record<string, string> {
  const secret = process.env.DESK_PUBLISH_SECRET?.trim();
  if (!secret) throw new Error("Missing DESK_PUBLISH_SECRET (set it in the shell, .env.local or .env).");
  return { authorization: `Bearer ${secret}` };
}

const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };

export type PublishItem = { note: DeskNoteInput; heroPath?: string };

/** POST notes (+ hero files) to /api/desk/publish. Retries transient failures. */
export async function publishBatch(items: PublishItem[], opts: { revalidate?: boolean } = {}) {
  const form = new FormData();
  form.set("notes", JSON.stringify(items.map((i) => i.note)));
  if (opts.revalidate === false) form.set("revalidate", "0");
  for (const { note, heroPath } of items) {
    if (!heroPath) continue;
    const type = MIME[extname(heroPath).toLowerCase()] ?? "image/jpeg";
    form.set(`hero:${note.slug}`, new Blob([await readFile(heroPath)], { type }), `${note.slug}${extname(heroPath)}`);
  }

  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${siteUrl()}/api/desk/publish`, { method: "POST", headers: authHeader(), body: form });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; invalid?: unknown; published?: string[] };
    if (res.ok && body.ok) return body.published ?? [];
    const retriable = res.status >= 500 || res.status === 429;
    if (!retriable || attempt >= 4) {
      throw new Error(
        `Publish failed (HTTP ${res.status}): ${body.error ?? "unknown error"}` +
          (body.invalid ? `\n${JSON.stringify(body.invalid, null, 2)}` : ""),
      );
    }
    await new Promise((r) => setTimeout(r, attempt * 2000));
  }
}

export async function revalidateSite(): Promise<void> {
  const res = await fetch(`${siteUrl()}/api/desk/revalidate`, { method: "POST", headers: authHeader() });
  if (!res.ok) throw new Error(`Revalidate failed: HTTP ${res.status}`);
}

export async function recentNotes(days: number) {
  const res = await fetch(`${siteUrl()}/api/desk/recent?days=${days}`, { headers: authHeader() });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    error?: string;
    notes?: { slug: string; title: string; topic: string; published_at: string }[];
  };
  if (!res.ok || !body.ok) throw new Error(`Recent failed (HTTP ${res.status}): ${body.error ?? ""}`);
  return body.notes ?? [];
}
