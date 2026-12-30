/**
 * Publish news desk notes without a deploy.
 *
 *   npm run desk:publish                       # every desk-drafts/*.json
 *   npm run desk:publish -- desk-drafts/a.json # specific drafts
 *
 * Each draft is one note as JSON (schema: src/lib/desk/schema.ts). Its hero image sits next to
 * it as desk-drafts/{slug}.jpg. Drafts are validated locally, then sent to the site's
 * /api/desk/publish, which uploads heroes, writes Supabase and refreshes /news right away.
 * Published drafts move to desk-drafts/published/. Nothing is committed or pushed.
 *
 * Needs DESK_PUBLISH_SECRET in the environment.
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

import { deskNoteSchema, publishBatch, type PublishItem } from "./desk-lib";

const DRAFTS_DIR = resolve(process.cwd(), "desk-drafts");
const HERO_EXTS = ["jpg", "jpeg", "png", "webp"];

async function draftFiles(args: string[]): Promise<string[]> {
  if (args.length) return args.map((a) => resolve(process.cwd(), a));
  if (!existsSync(DRAFTS_DIR)) return [];
  return (await readdir(DRAFTS_DIR))
    .filter((f) => f.endsWith(".json"))
    .map((f) => join(DRAFTS_DIR, f));
}

async function main() {
  const files = await draftFiles(process.argv.slice(2));
  if (!files.length) {
    console.log("No drafts to publish (put notes in desk-drafts/*.json).");
    return;
  }

  const items: (PublishItem & { file: string })[] = [];
  for (const file of files) {
    const raw = JSON.parse(await readFile(file, "utf8"));
    const parsed = deskNoteSchema.safeParse(raw);
    if (!parsed.success) {
      throw new Error(`${basename(file)} is not a valid desk note:\n${parsed.error.message}`);
    }
    const note = parsed.data;
    const heroPath = HERO_EXTS.map((ext) => join(dirname(file), `${note.slug}.${ext}`)).find((p) =>
      existsSync(p),
    );
    if (!heroPath && !note.image) {
      throw new Error(`${note.slug}: no hero image next to the draft (${note.slug}.jpg).`);
    }
    items.push({ note: raw, heroPath, file });
  }

  const published: string[] = [];
  for (let i = 0; i < items.length; i += 10) {
    published.push(...(await publishBatch(items.slice(i, i + 10))));
  }

  const done = join(DRAFTS_DIR, "published");
  await mkdir(done, { recursive: true });
  for (const { file, heroPath } of items) {
    await rename(file, join(done, basename(file)));
    if (heroPath) await rename(heroPath, join(done, basename(heroPath)));
  }
  console.log(`Published ${published.length} note(s): ${published.join(", ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
