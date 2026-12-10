/** Server-only Cursor Cloud Agents client (uses CURSOR_API_KEY). */
const API = "https://api.cursor.com";

function apiKey(): string {
  return process.env.CURSOR_API_KEY?.trim() ?? "";
}

/**
 * Error text that is safe to log: capped, with anything token-shaped (long opaque strings, bearer values)
 * masked, in case an upstream error ever echoes a credential.
 */
export function safeErrorText(e: unknown, max = 400): string {
  const raw = e instanceof Error ? e.message : String(e);
  return raw
    .replace(/bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[A-Za-z0-9_\-]{32,}/g, "[redacted]")
    .slice(0, max);
}

export function cursorConfigured(): boolean {
  return Boolean(apiKey());
}

export const TERMINAL_RUN_STATUSES = [
  "FINISHED",
  "ERROR",
  "CANCELLED",
  "EXPIRED",
  "COMPLETED",
  "COMPLETE",
  "FAILED",
  "SUCCEEDED",
  "SUCCESS",
  "STOPPED",
];

const SUCCESS_RUN_STATUSES = new Set(["FINISHED", "COMPLETED", "COMPLETE", "SUCCEEDED", "SUCCESS"]);

export function isTerminalRunStatus(status: string): boolean {
  return TERMINAL_RUN_STATUSES.includes((status || "").toUpperCase());
}

export function isSuccessRunStatus(status: string): boolean {
  return SUCCESS_RUN_STATUSES.has((status || "").toUpperCase());
}

export function extractAgentId(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  const agent = record.agent as Record<string, unknown> | undefined;
  if (agent) {
    for (const key of ["backgroundComposerId", "id", "agentId", "bcId"]) {
      const value = agent[key];
      if (typeof value === "string" && value.trim()) {
        const id = value.trim();
        if (id.startsWith("bc_")) return `bc-${id.slice(3)}`;
        return id;
      }
    }
  }
  for (const key of ["backgroundComposerId", "id", "agentId", "bcId"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      const id = value.trim();
      if (id.startsWith("bc_")) return `bc-${id.slice(3)}`;
      return id;
    }
  }
  return undefined;
}

export function extractRunId(body: unknown): string | undefined {
  if (!body || typeof body !== "object") return undefined;
  const record = body as Record<string, unknown>;
  const run = record.run as Record<string, unknown> | undefined;
  if (run && typeof run.id === "string") return run.id;
  const agent = record.agent as Record<string, unknown> | undefined;
  if (agent && typeof agent.latestRunId === "string") return agent.latestRunId;
  if (typeof record.latestRunId === "string") return record.latestRunId;
  return undefined;
}

async function cursorPost<T>(path: string, body: unknown): Promise<{ ok: boolean; status: number; body: T | unknown }> {
  const token = apiKey();
  if (!token) throw new Error("Cursor API key is not configured");
  const response = await fetch(`${API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text) as T;
  } catch {
    // keep raw
  }
  return { ok: response.ok, status: response.status, body: parsed };
}

async function cursorGet<T>(path: string): Promise<T> {
  const token = apiKey();
  if (!token) throw new Error("Cursor API key is not configured");
  const response = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Cursor API ${path} HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
  return JSON.parse(text) as T;
}

export async function createCloudAgent(opts: {
  promptText: string;
  repo: { url: string; ref: string } | null;
}): Promise<{ agentId: string; runId: string | undefined }> {
  const payload: Record<string, unknown> = {
    prompt: { text: opts.promptText },
    autoCreatePR: false,
    skipReviewerRequest: true,
  };
  if (opts.repo) {
    payload.repos = [{ url: opts.repo.url, startingRef: opts.repo.ref }];
  }
  const result = await cursorPost<{ agent?: unknown }>("/v1/agents", payload);
  const agentId =
    extractAgentId((result.body as { agent?: unknown })?.agent) || extractAgentId(result.body);
  if (result.ok && agentId) {
    return { agentId, runId: extractRunId(result.body) };
  }
  const detail =
    typeof result.body === "string"
      ? result.body.slice(0, 300)
      : JSON.stringify(result.body).slice(0, 300);
  throw new Error(`Cursor create agent failed (HTTP ${result.status}): ${detail}`);
}

export async function createCloudRun(
  agentId: string,
  promptText: string,
): Promise<{ status: number; runId?: string }> {
  const result = await cursorPost<{ run?: { id?: string } }>(`/v1/agents/${agentId}/runs`, {
    prompt: { text: promptText },
  });
  if (result.status === 409) return { status: 409 };
  if (result.status === 404) return { status: 404 };
  const runId = extractRunId(result.body);
  if (result.ok && runId) return { status: result.status, runId };
  if (!result.ok) {
    const detail =
      typeof result.body === "string"
        ? result.body.slice(0, 300)
        : JSON.stringify(result.body).slice(0, 300);
    throw new Error(`Cursor create run failed (HTTP ${result.status}): ${detail}`);
  }
  return { status: result.status, runId };
}

export async function getCloudRun(
  agentId: string,
  runId: string,
): Promise<{ status: string; result?: string }> {
  const run = await cursorGet<{ status?: string; result?: string }>(`/v1/agents/${agentId}/runs/${runId}`);
  return { status: run.status ?? "unknown", result: run.result };
}
/** Latest run on an agent, for creates whose response carried no run id. */
export async function getLatestRunId(agentId: string): Promise<string | undefined> {
  try {
    const agent = await cursorGet<{ latestRunId?: string }>(`/v1/agents/${agentId}`);
    return typeof agent.latestRunId === "string" && agent.latestRunId ? agent.latestRunId : undefined;
  } catch {
    return undefined;
  }
}
