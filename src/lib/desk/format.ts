/** Finimize-style section labels rendered as headings on `/news/[slug]`. */
export const DESK_SECTION_HEADERS = [
  "What's going on here?",
  "What does this mean?",
  "Why should I care?",
] as const;

export function isDeskSectionHeader(para: string): boolean {
  return (DESK_SECTION_HEADERS as readonly string[]).includes(para.trim());
}

export const DESK_TOPICS = ["markets", "economy", "companies", "policy"] as const;
export type DeskTopic = (typeof DESK_TOPICS)[number];

export const DESK_HERO_BUCKET = "desk-heroes";

/** Cache tag on desk-note lists (home, /news, sitemap); revalidated after a publish. */
export const DESK_NOTES_TAG = "desk-notes";

/** Cache tag on every single-note read; only `POST /api/desk/revalidate?all=1` uses it. */
export const DESK_ALL_NOTES_TAG = "desk-notes-all";

/** Cache tag on one note's page, so a publish refreshes only the notes it changed. */
export function deskNoteTag(slug: string): string {
  return `desk-note:${slug}`;
}

/** Public URL of a hero image in the Supabase `desk-heroes` bucket. */
export function deskHeroImageUrl(supabaseUrl: string, slug: string): string {
  return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/${DESK_HERO_BUCKET}/${slug}.jpg`;
}
