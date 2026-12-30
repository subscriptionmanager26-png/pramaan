import { z } from "zod";

import { DESK_TOPICS } from "@/lib/desk/format";

/** One desk note as the desk writes it (desk-drafts/{slug}.json) and /api/desk/publish takes it. */
export const deskNoteSchema = z.object({
  slug: z
    .string()
    .regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,199}$/, "slug must be kebab-case (letters, digits, hyphens)"),
  title: z.string().min(1).max(400),
  summary: z.string().min(1).max(4000),
  category: z.enum(["industry", "company"]).default("company"),
  companyOrSector: z.string().default(""),
  topic: z.enum(DESK_TOPICS).default("markets"),
  publishedAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "publishedAt must be ISO 8601"),
  readMinutes: z.number().int().min(1).max(120).default(2),
  /** Optional absolute image URL. Omit it and send a hero file to use the uploaded image. */
  image: z.string().url().optional(),
  keyTakeaways: z.array(z.string()).default([]),
  body: z.array(z.string()).min(1),
  sourceNote: z.string().optional(),
});

export type DeskNoteInput = z.input<typeof deskNoteSchema>;
export type DeskNote = z.output<typeof deskNoteSchema>;

export function toDeskRow(note: DeskNote, image: string) {
  return {
    slug: note.slug,
    title: note.title,
    summary: note.summary,
    category: note.category,
    company_or_sector: note.companyOrSector,
    topic: note.topic,
    published_at: new Date(note.publishedAt).toISOString(),
    read_minutes: note.readMinutes,
    image,
    key_takeaways: note.keyTakeaways,
    body: note.body,
    source_note: note.sourceNote ?? null,
  };
}
