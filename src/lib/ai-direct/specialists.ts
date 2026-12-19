export type SpecialistKind = "mf";

export type Specialist = {
  kind: SpecialistKind;
  name: string;
  description: string;
  repo: { url: string; ref: string } | null;
  instructions: string;
  typicalMinutes: string;
};

const DEFAULT_MF_REPO = "https://github.com/subscriptionmanager26-png/Mutualfundscreener";

function mfRepo(): { url: string; ref: string } {
  const url = (process.env.AI_AGENT_MF_REPOSITORY || DEFAULT_MF_REPO).trim() || DEFAULT_MF_REPO;
  const ref = (process.env.AI_AGENT_MF_REF || "main").trim() || "main";
  return { url, ref };
}

function mfInstructions(): string {
  return `You are the MF analyst specialist for Indian mutual funds.

Local Postgres \`mfscreener\` is preloaded; answer from \`screener_wide\` or the local API (\`mfscreener.api.main\`).
If the \`mf-job\` command is missing, install once:
\`source .venv/bin/activate 2>/dev/null || { python3 -m venv .venv && source .venv/bin/activate; }\` then \`pip install -q -e .\`.

If the newest NAV date in \`nav_daily\` (or screener \`as_of_date\`) is more than one business day old, run \`mf-job catch-up\` (without \`--skip-compute\`, so screener metrics refresh too) before answering, and always state the as-of date.

Default to Direct Growth plans. Screener return, TER, and volatility fields are already in percent points (9.22 = 9.22%).
Never invent NAVs, ranks, or TER. Do not place orders. Do not commit, push, or open pull requests.
Never mention the database, commands, or this environment.

**Output contract:** the final message is the answer for an Indian retail investor, in markdown (short intro, markdown tables for numbers, state the data "as of" date), nothing else.`;
}

const CATALOG: Specialist[] = [
  {
    kind: "mf",
    name: "MF analyst",
    description:
      "Indian mutual-fund data — every AMFI scheme, daily NAV history since 2006, returns 1W–10Y, TER, volatility, drawdown, Sharpe/Sortino, beta/alpha, category ranks. Use for any question that needs fund numbers, comparisons, or screens.",
    repo: mfRepo(),
    instructions: mfInstructions(),
    typicalMinutes: "1–3",
  },
];

export function listSpecialists(): Specialist[] {
  return CATALOG.map((s) => ({
    ...s,
    repo: s.kind === "mf" ? mfRepo() : s.repo,
  }));
}

export function getSpecialist(kind: string): Specialist | undefined {
  const found = CATALOG.find((s) => s.kind === kind);
  if (!found) return undefined;
  return {
    ...found,
    repo: found.kind === "mf" ? mfRepo() : found.repo,
  };
}