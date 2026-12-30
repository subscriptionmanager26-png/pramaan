/**
 * One-time import of the old in-repo desk archive into Supabase, through /api/desk/publish.
 *
 *   npx tsx scripts/desk-migrate-legacy.ts [notesModule] [imagesDir]
 *
 * Defaults: src/lib/desk-notes.ts and public/desk (run it from a checkout that still has them,
 * e.g. `git worktree add ../pramaan-legacy <commit>`). Newest notes go first, then the site is
 * revalidated once. Safe to re-run. Needs DESK_PUBLISH_SECRET.
 */
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { deskNoteSchema, publishBatch, revalidateSite, type PublishItem } from "./desk-lib";

type LegacyNote = {
  slug: string;
  publishedAt: string;
  image: string;
  keyTakeaways?: string[];
  [key: string]: unknown;
};

const BATCH = 8;
const CONCURRENCY = 4;

async function main() {
  const notesPath = resolve(process.argv[2] ?? "src/lib/desk-notes.ts");
  const imagesDir = resolve(process.argv[3] ?? "public/desk");
  const mod = (await import(pathToFileURL(notesPath).href)) as {
    deskNotes: LegacyNote[];
    deskNewsItems: { slug: string; topic: string }[];
  };
  const topics = new Map(mod.deskNewsItems.map((n) => [n.slug, n.topic]));
  const notes = [...mod.deskNotes].sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));
  console.log(`Read ${notes.length} notes from ${notesPath}`);

  const missing: string[] = [];
  const items: PublishItem[] = notes.map((legacy) => {
    const note = {
      ...legacy,
      topic: topics.get(legacy.slug) ?? "markets",
      keyTakeaways: legacy.keyTakeaways ?? [],
      image: undefined as string | undefined,
    };
    let heroPath: string | undefined;
    if (legacy.image.startsWith("/desk/")) {
      const file = join(imagesDir, legacy.image.slice("/desk/".length));
      if (existsSync(file)) heroPath = file;
      else {
        missing.push(legacy.slug);
        note.image = "https://www.pocketedge.in/og-image.jpg";
      }
    } else {
      note.image = legacy.image;
    }
    deskNoteSchema.parse(note); // fail fast before any upload
    return { note: note as PublishItem["note"], heroPath };
  });

  const batches: PublishItem[][] = [];
  for (let i = 0; i < items.length; i += BATCH) batches.push(items.slice(i, i + BATCH));

  let done = 0;
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < batches.length) {
        const batch = batches[next++];
        await publishBatch(batch, { revalidate: false });
        done += batch.length;
        if (done % 80 < BATCH || done === items.length) console.log(`  ${done}/${items.length} imported`);
      }
    }),
  );

  await revalidateSite();
  console.log(`Imported ${items.length} notes.`);
  if (missing.length) console.log(`No hero file for ${missing.length}: ${missing.join(", ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
