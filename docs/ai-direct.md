# Direct AI chat prototype (no personal-agents)

Status: prototype behind a flag. The personal-agents path is unchanged and stays the default.
Nothing has been run against the real model yet. The migration is applied. It uses Grok, like the rest
of the site, through the same model setup as Agent v2 (see "To try it").

## What it is

```
Today:  UI → /api/agent/* → personal-agents (Vercel) → job row in Supabase → cron dispatch
        → Cursor Cloud Agent (VM + git clone of a specialist repo) → PA MCP tools → poll/settle back
Direct: UI → POST /api/ai/chat (pramaan) → Grok via the AI SDK (streaming, tools run in-process)
        → SSE straight back to the same UI renderer
```

- Route: `src/app/api/ai/chat/route.ts`. `POST {threadId, advisorId, text}` streams SSE; `GET ?threadId=`
  returns history. It returns 404 unless `AI_DIRECT_CHAT=1`.
- Loop: `src/lib/ai-direct/run.ts`. It is an AI SDK `streamText` tool loop, capped at 10 model calls.
  - The model comes from Agent v2's `getModel()`: Grok when `XAI_API_KEY` is set, otherwise Claude.
  - Each message is routed fast or deep by the same rule as Agent v2 (`grok-4-fast-non-reasoning` vs
    `grok-4.7` by default; override with `AGENT_V2_MODEL_FAST` / `AGENT_V2_MODEL_DEEP`).
  - It emits the existing `AgentStreamEvent` frames (`status`, `block`, `action_required`, `done`, `error`),
    so `applyStreamEvent` and the existing chat UI render the reply unchanged.
- Tools: `src/lib/ai-direct/tools.ts`.
  - The Agent v2 read-only tools are reused as they are: market, portfolio, news, calc and market clock,
    all RLS-scoped through the user's JWT.
  - These personal-agents tools are ported: `update_status`, `show_table`, `show_chart`, `show_card`,
    `request_login`, `propose_order` (proposal card only, never places an order), `propose_portfolio_holdings`
    (the existing Portfolio confirm card), and `memory_search` / `memory_save` / `memory_update` / `memory_forget`.
  - `zerodha` is an allow-listed, read-only pass-through to Kite MCP. It goes through pramaan's existing
    `kiteHttpCall`, using the user's stored Kite OAuth token, and is added only when Kite is linked.
- Prompt: `src/lib/ai-direct/prompt.ts`. It has a byte-stable block first (so the provider's automatic prefix cache can reuse it) (identity, confidentiality,
  presentation, trading, memory, Zerodha, MF rules) and a small per-turn block (date in IST, client name,
  advisor persona, Zerodha linked, top 12 memories).
- Storage: `supabase/pocketedge-migrations/20261209170000_ai_direct_chat.sql` (applied to pocketedge on 9 Dec 2026).
  - `ai_chat_threads`, `ai_chat_messages` and `ai_memories`, with one row per message and owner-only RLS.
  - Every read is `(user_id, thread_id)` plus a limit, served by an index. A turn costs about six small
    queries: thread upsert (2), insert user row, insert assistant row, last 20 rows of history, top 12
    memories. Finishing the turn is one update.
  - Nothing reads `personal_agents_store` except the existing single-row Kite connection lookup.
## Specialist cloud agents

When `CURSOR_API_KEY` is set on the server, the direct assistant can delegate fund research to **Cursor Cloud
Agents** while keeping the user in the same chat:

- **Manager + workers**: Grok (direct `streamText` loop) plans the answer and calls `delegate_to_specialist`.
  Each worker is a cloud agent in the MF screener repo, with instructions inlined (no MCP tools on the worker).
- **Registry** (`ai_agents`): per-user standing agents (`kind`, `cursor_agent_id`, title, summary, status).
  Reuse the same row for follow-ups via `agent_id` so the cloud agent keeps thread context.
- **Tasks** (`ai_agent_tasks`): one row per delegation, linked to the assistant message and Cursor `run_id`.
  At most **two** running tasks per user; at most **two** delegations per manager message.
- **Results**: while the POST is open, the run loop polls Cursor every 5 s (up to ~250 s) and appends
  `**From the MF analyst**` markdown to the assistant row. If the client leaves early, `GET ?threadId=`
  calls `settleThread` before returning history. Tasks older than 30 minutes are marked failed (`timed out`).
- **Env**: `CURSOR_API_KEY` (required for specialists), `AI_AGENTS_ALLOWED_EMAILS` (required; only these accounts get specialists, and empty means nobody), `AI_AGENT_MF_REPOSITORY` (default Mutualfundscreener
  GitHub URL), `AI_AGENT_MF_REF` (default `main`). No personal-agents, job queue, or webhook.

Migration: `supabase/pocketedge-migrations/20261210120000_ai_agents.sql` (not yet applied).

- UI: a "Fast AI (beta)" pill in the chat header (desktop header only for now). It appears only when the
  build has `NEXT_PUBLIC_AI_DIRECT_CHAT=1`. The choice is remembered per browser.
  - Direct mode keeps its own history for the same thread id, and doesn't poll, warm or use the PA cache.
  - It also ignores the "agents paused" credits banner, since that outage only affects the Cursor path.
  - Attachments are refused in direct mode.

## To try it

1. Migration: already applied to pocketedge (9 Dec 2026).
2. In `.env.local`, set:
   - `AI_DIRECT_CHAT=1`
   - `NEXT_PUBLIC_AI_DIRECT_CHAT=1`
   - `POCKETEDGE_SUPABASE_URL`
   - `NEXT_PUBLIC_POCKETEDGE_SUPABASE_ANON_KEY`
   - `XAI_API_KEY` (already set on Vercel for production; locally, add it yourself)
   - optionally `AI_DIRECT_CHAT_ALLOWED_EMAILS` to limit who can use it
3. Run `npm run dev`, sign in, open an advisor chat, turn on **Fast AI (beta)** and send a message.
   The browser console logs `[ai-direct] {model, route, latencyMs, firstTokenMs, steps, toolCalls, tokens}`
   for each reply, and the same numbers are stored on the assistant row. `cost_usd` is left empty; derive
   it from tokens and the model's current price.

Alternatively, on a Vercel deploy of this branch, only `AI_DIRECT_CHAT=1` and `NEXT_PUBLIC_AI_DIRECT_CHAT=1`
are new. The Supabase variables exist for preview and production, and `XAI_API_KEY` for production (add it to
preview to test there).

Tests: `npm run test:ai-direct` (11 passing: block validators, tool registry/schema shape,
order and holdings proposal validation).

## Latency and cost vs the Cursor path

These numbers are **estimates, not measurements**. Replace them with the real values from
`ai_chat_messages.latency_ms / first_token_ms / input_tokens / output_tokens` after a test session.

Prompt size: 26 tools ≈ 13.6k chars (about 3.6k tokens) plus a stable system block of about 0.9k tokens,
so each model call starts with about 4.5k tokens of fixed prefix.

| | Cursor Cloud Agent path (today) | Direct path (estimate) |
|---|---|---|
| Steps before the first token | job insert → cron/kick dispatch → agent VM start → repo clone → MCP connect → model | one HTTPS call to the model API |
| First visible text | tens of seconds; the UI shows "Starting…" and polls | ~1–3 s (a status label arrives in under 0.5 s) |
| Simple answer, no tools | often 30 s+ end to end | ~2–6 s (fast route) |
| One round of data tools | 1–3 min is typical for cloud-agent runs | ~5–12 s (2 model calls plus RPCs of roughly 0.2–1 s each) |
| Tokens per typical turn | not itemized (Cursor agent run billing) | ~6–8k in / ~0.5k out without tools; ~12–16k in / ~1–1.5k out with one tool round |
| Supabase I/O per turn | job and store JSON-blob rows, polling (≈90% of the 4.9 GB/day egress) | ~6 tiny indexed queries plus 1 update; no polling |
| Infra | personal-agents Vercel app, cron, Cursor seats/credits, GitHub repos | none beyond pramaan |

To turn tokens into dollars, multiply by the current xAI price for the model the reply used (stored in
`ai_chat_messages.model`). Most turns should take the fast route. xAI caches repeated prompt prefixes
automatically, and the cached prefix shows up as `cache_read_tokens`.

The Cursor-path latencies above come from how that path is built, not from measurement. To measure them,
compare job `createdAt` with the settle time in personal-agents' jobs for the same week. Pull only a sample,
because the project is I/O-throttled.

## What's still missing before personal-agents can be retired

1. **Files**: upload, extract, `list_files`, `read_file`, `get_file_link`, and the Files panel. These still
   go through PA storage. Direct mode refuses attachments. What's needed:
   - a Supabase Storage bucket and a `ai_files` table
   - PDF/CSV/XLSX extraction in pramaan, or passing PDFs to the model as document blocks
   - image inputs as vision blocks
2. **Order confirmation**: `propose_order` currently only shows a card. One-tap confirm and placing the
   order need an `ai_orders` table, a confirm route, and a write-capable Kite call. That work is currently
   in PA `orders.ts` plus `/api/agent/orders/*`.
3. **Kite OAuth**:
   - Tokens and MCP sessions still live in `personal_agents_store` rows (`pe:zerodha:{userId}`).
     pramaan already reads them directly.
   - Move them to their own small table.
   - Add the daily token refresh/expiry cron that PA runs, and a "log in to Zerodha" action the direct
     path can emit. Today it only returns a "login needed" tool error.
4. **Memory migration**: a one-off script to copy PA memories into `ai_memories`, then stop writing the
   PA copy. Old chat threads stay readable on the PA path. Decide whether to backfill them or start
   fresh threads.
5. **Slack**: `handle-slack.ts`, Slack install/OAuth and channel replies are not ported. This needs a
   Slack events route in pramaan that calls the same `runDirectChat` core with a non-SSE sink.
6. **MF screener data**: MF numbers in direct mode come from the MF analyst cloud agent (see Specialist cloud
   agents above). Workers still have no `show_table` / memory MCP inside the VM — tables are markdown in the
   appended block. No webhook; settlement is on stream wait or the next GET.
7. **Dropped PA features**:
   - workspace skills and instructions, company MCP servers, user MCP connections
   - the credential vault and browser automation
   - agent-written artifacts and reports
   Decide which to keep; hosted MCP or code-execution tools from the model provider can cover some of them.
8. **Optional slow "deep research" mode**: keep Cursor Cloud Agents behind an explicit button, routed
   through the existing PA path, until 1–6 are done.
9. **Hardening before wider rollout**:
   - per-user rate limit and daily spend cap
   - reuse Agent v2's number checker and compliance gate on the final answer
   - mobile placement of the toggle
   - an eval set
   - a cleanup job for assistant rows stuck in `working`, for example after a function timeout at 120 s
