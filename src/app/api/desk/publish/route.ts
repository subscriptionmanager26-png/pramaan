import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { deskAdminClient, deskRequestAuthorized, deskSupabaseUrl } from "@/lib/desk/admin";
import { DESK_HERO_BUCKET, DESK_NOTES_TAG, deskHeroImageUrl, deskNoteTag } from "@/lib/desk/format";
import { deskNoteSchema, toDeskRow } from "@/lib/desk/schema";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_NOTES = 50;
const MAX_HERO_BYTES = 5 * 1024 * 1024;
const HERO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Publish desk notes without a deploy (used by `npm run desk:publish`).
 *
 * multipart/form-data:
 *   notes          JSON array of desk notes (see src/lib/desk/schema.ts)
 *   hero:{slug}    optional image file per note; required when the note has no `image` URL
 *   revalidate     "0" to skip cache refresh (bulk imports refresh once at the end)
 *
 * Auth: `Authorization: Bearer $DESK_PUBLISH_SECRET`.
 */
export async function POST(request: Request) {
  if (!deskRequestAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "expected multipart/form-data" }, { status: 400 });
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("notes") ?? "[]"));
  } catch {
    return NextResponse.json({ ok: false, error: "notes is not valid JSON" }, { status: 400 });
  }
  const list = Array.isArray(raw) ? raw : [raw];
  if (!list.length || list.length > MAX_NOTES) {
    return NextResponse.json(
      { ok: false, error: `send between 1 and ${MAX_NOTES} notes per request` },
      { status: 400 },
    );
  }

  const parsed = list.map((n) => deskNoteSchema.safeParse(n));
  const invalid = parsed.flatMap((p, i) =>
    p.success ? [] : [{ index: i, slug: (list[i] as { slug?: string })?.slug, issues: p.error.issues }],
  );
  if (invalid.length) {
    return NextResponse.json({ ok: false, error: "invalid notes", invalid }, { status: 400 });
  }

  const supabase = deskAdminClient();
  const rows = [];
  for (const p of parsed) {
    const note = p.data!;
    let image = note.image;
    const hero = form.get(`hero:${note.slug}`);
    if (hero instanceof File && hero.size > 0) {
      if (hero.size > MAX_HERO_BYTES || !HERO_TYPES.has(hero.type)) {
        return NextResponse.json(
          { ok: false, error: `${note.slug}: hero must be a JPEG/PNG/WebP under 5 MB` },
          { status: 400 },
        );
      }
      const { error } = await supabase.storage
        .from(DESK_HERO_BUCKET)
        .upload(`${note.slug}.jpg`, await hero.arrayBuffer(), {
          contentType: hero.type,
          upsert: true,
          cacheControl: "31536000",
        });
      if (error) {
        return NextResponse.json(
          { ok: false, error: `${note.slug}: upload failed: ${error.message}` },
          { status: 502 },
        );
      }
      image = deskHeroImageUrl(deskSupabaseUrl(), note.slug);
    }
    if (!image) {
      return NextResponse.json(
        { ok: false, error: `${note.slug}: send a hero:${note.slug} file or an image URL` },
        { status: 400 },
      );
    }
    rows.push(toDeskRow(note, image));
  }

  const { error } = await supabase.from("desk_notes").upsert(rows, { onConflict: "slug" });
  if (error) {
    return NextResponse.json({ ok: false, error: `upsert failed: ${error.message}` }, { status: 502 });
  }

  // Refresh only the notes sent (a cheap no-op for new ones), plus the list pages.
  for (const r of rows) revalidateTag(deskNoteTag(r.slug), { expire: 0 });
  if (form.get("revalidate") !== "0") revalidateTag(DESK_NOTES_TAG, { expire: 0 });
  return NextResponse.json({ ok: true, published: rows.map((r) => r.slug) });
}
