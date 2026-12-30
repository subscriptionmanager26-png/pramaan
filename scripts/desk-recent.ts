/**
 * List recently published desk notes so the desk can skip duplicate stories.
 *
 *   npm run desk:recent            # last 7 days
 *   npm run desk:recent -- 30      # last 30 days
 */
import { recentNotes } from "./desk-lib";

async function main() {
  const days = Number(process.argv[2] ?? 7);
  const notes = await recentNotes(days);
  for (const n of notes) {
    console.log(`${n.published_at.slice(0, 16)}  [${n.topic}]  ${n.slug}\n    ${n.title}`);
  }
  console.log(`${notes.length} note(s) in the last ${days} day(s).`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
