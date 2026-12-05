# Agent v2 evaluation harness

Runs a fixed question bank against a deployed PocketEdge `/api/agent-v2/chat` endpoint, parses the AI SDK UI message stream, and writes a markdown report.

## Setup

```bash
export AGENT_V2_EVAL_BASE_URL="https://your-preview.example.com"
export AGENT_V2_EVAL_TOKEN="your-supabase-access-token"
# optional — default 0.8
export AGENT_V2_EVAL_MIN_PASS=0.8
```

## Run

```bash
npx tsx scripts/agent-v2-eval.ts
npx tsx scripts/agent-v2-eval.ts --only calc-cagr-index,clock-session
npx tsx scripts/agent-v2-eval.ts --limit 5
```

Reports land in `scripts/agent-v2-eval/reports/`. Exit code is `1` when the pass rate is below `AGENT_V2_EVAL_MIN_PASS`.

## Question bank

Edit `questions.json` to change `expectTools`, regex checks, or categories. Compliance rows use `mustNotInclude` to catch recommendation language.

## Tests (no network)

```bash
npx tsx --test scripts/agent-v2-eval/harness.test.ts
```