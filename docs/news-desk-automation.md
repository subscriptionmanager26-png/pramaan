# News desk automation (operations)

## Goal

Every **6 hours**, the **News desk** Cursor agent:

1. Reads **inspiration + facts** from three Supabase streams (Twitter, Substack, market news).
2. Writes **0–5** Finimize-shaped desk notes when stories clear the bar.
3. Adds hero images and runs **`npm run desk:publish`**, which sends the notes to the site's `/api/desk/publish` endpoint. That writes them to Supabase (`desk_notes` table + `desk-heroes` bucket in the **pocketedge** project) and refreshes `/news` on the live site. **No commit, no push, no deploy.**

**Ingest is separate.** Twitter/Substack collection is handled by the existing advisor-feed automation (`npm run af:ingest` → `af_*` tables). The desk agent **consumes** that data; it does not replace ingest.

Twitter ingest credentials and Cloudflare Browser Rendering setup: [`advisor-feed-ingest.md`](./advisor-feed-ingest.md).

## Schedule

- **Cron:** `0 */6 * * *` (UTC) — align the desk agent with this.
- **Window:** last **6–12 hours** of items (default **12h** if last run time is unknown).

## Three information sources (inspiration + grounding)

Use all three each run. They suggest **what matters**; the agent may add context from public facts when writing the note. Do not copy full third-party posts onto Pramaan (aggregation rules: outbound / preview scale only in product; desk notes are **original briefs** inspired by the wire).

| Source | Supabase (project `india-market-news`) | What to scan |
|--------|----------------------------------------|--------------|
| **News** | `mn_news_items`, `mn_news_ai_summaries` | Headlines, summaries, AI bullets since window start |
| **Twitter** | `af_content_items` (`platform = 'twitter'`), `af_content_bodies` | Advisor tweets: title, summary, body_text; exclude retweets |
| **Substack** | `af_content_items` (`platform = 'substack'`), `af_content_bodies` | Posts: title, summary, body_text |

Filter advisor content by `published_at` or `first_seen_at` ≥ window start (same pattern as `scripts/af-ingest.ts`).

**Credentials:** `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (Cloud Agent / automation secrets for project `india-market-news`).

## Write + ship (production)

Follow [`desk-brief.md`](./desk-brief.md) for quality, shape, tone, and heroes ([`desk-hero-prompts.md`](./desk-hero-prompts.md)).

1. Check recent notes for duplicates: `npm run desk:recent -- 14`.
2. Select stories → write each to `desk-drafts/{slug}.json` (schema in `src/lib/desk/schema.ts`, including `topic`).
3. `desk-drafts/{slug}.jpg` hero per note.
4. `npm run desk:publish` (validates, uploads, upserts, revalidates). It must succeed.
5. **Do not commit or push.** A push to `main` is a full production deploy; content no longer needs one.
6. If **zero** notes ship: leave a short run summary with 2–3 rejected candidates and why.

**Deploys:** the Vercel project's *Ignored Build Step* skips builds when a commit only touches `docs/`, `.cursor/`, `*.md`, `desk-drafts/`, `public/desk/` or `src/lib/desk-notes.ts`, so a stray desk commit does not trigger a production deploy.

**Publish credential** (Cursor automation secret): `DESK_PUBLISH_SECRET` only, the same value as the Vercel env var. The scripts call `https://www.pocketedge.in/api/desk/publish`; the Supabase service role key stays in Vercel.

Desk notes render at **`/news`** and **`/news/[slug]`** only — not Research.

## Cursor automation template (paste into agent instructions)

Use this as the automation system prompt body; keep cron at 6 hours.

```
You are the Pramaan news desk. Follow docs/desk-brief.md and .cursor/rules/desk.mdc.

Schedule context: 6-hour run. Read docs/news-desk-automation.md for data sources.

Sources (inspiration + facts, last 6–12h):
- mn_news_items + mn_news_ai_summaries
- af_content_items + af_content_bodies (twitter)
- af_content_items + af_content_bodies (substack)

Check duplicates with npm run desk:recent -- 14.
Pick 0–5 stories. Write each as desk-drafts/{slug}.json (titles: simple, one true fact — see desk-brief “Titles”). Generate heroes as desk-drafts/{slug}.jpg.
Run npm run desk:publish. Do not commit or push: publishing goes straight to Supabase and the live site.
If nothing ships, report rejects only.
```

## Related commands (humans / other automations)

```bash
npm run af:ingest    # Twitter + Substack → Supabase (run on its own schedule)
npm run desk:publish # publish desk-drafts/*.json to Supabase + refresh /news
npm run desk:recent  # recently published notes (duplicate check)
```
