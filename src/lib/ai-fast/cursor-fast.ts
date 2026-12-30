import { parseSseFrame } from "@/lib/agent/sse";
import {
  createCloudRun,
  cursorConfigured,
  extractAgentId,
  extractRunId,
  getLatestRunId,
} from "@/lib/ai-direct/cursor";

export { cursorConfigured };

const API = "https://api.cursor.com";

const FAST_MODEL = {
  id: "grok-4.7",
  params: [
    { id: "reasoning_effort", value: "medium" },
    { id: "fast", value: "true" },
  ],
};

export type FastStreamEvent =
  | { kind: "running" }
  | { kind: "thinking"; text: string }
  | { kind: "text"; text: string }
  | { kind: "tool"; phase: "running" | "completed"; callId: string; command?: string }
  | { kind: "turn_end" }
  | { kind: "status"; status: string };

function apiKey(): string {
  return process.env.CURSOR_API_KEY?.trim() ?? "";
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

export async function createFastAgent(promptText: string): Promise<{ agentId: string; runId: string }> {
  const result = await cursorPost<{ agent?: unknown; run?: { id?: string } }>("/v1/agents", {
    prompt: { text: promptText },
    model: FAST_MODEL,
    autoCreatePR: false,
    skipReviewerRequest: true,
  });
  const agentId =
    extractAgentId((result.body as { agent?: unknown })?.agent) || extractAgentId(result.body);
  let runId = extractRunId(result.body);
  if (result.ok && agentId) {
    if (!runId) runId = await getLatestRunId(agentId);
    if (runId) return { agentId, runId };
  }
  const detail =
    typeof result.body === "string"
      ? result.body.slice(0, 300)
      : JSON.stringify(result.body).slice(0, 300);
  throw new Error(`Cursor create fast agent failed (HTTP ${result.status}): ${detail}`);
}

export async function createFollowupRun(agentId: string, promptText: string): Promise<string> {
  const result = await createCloudRun(agentId, promptText);
  if (result.status === 409) throw new Error("Cursor agent is busy with another run");
  if (result.status === 404) throw new Error("Cursor agent not found");
  if (!result.runId) throw new Error("Cursor did not return a run id");
  return result.runId;
}

export async function getRun(
  agentId: string,
  runId: string,
): Promise<{ status: string; result?: string; durationMs?: number }> {
  const token = apiKey();
  if (!token) throw new Error("Cursor API key is not configured");
  const response = await fetch(`${API}/v1/agents/${agentId}/runs/${runId}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Cursor API run HTTP ${response.status}: ${text.slice(0, 300)}`);
  }
  const run = JSON.parse(text) as { status?: string; result?: string; durationMs?: number };
  return { status: run.status ?? "unknown", result: run.result, durationMs: run.durationMs };
}

export async function archiveAgent(agentId: string): Promise<void> {
  await cursorPost(`/v1/agents/${agentId}/archive`, {});
}

export async function unarchiveAgent(agentId: string): Promise<void> {
  const result = await cursorPost<unknown>(`/v1/agents/${agentId}/unarchive`, {});
  if (result.status !== 200 && !result.ok) {
    const detail =
      typeof result.body === "string"
        ? result.body.slice(0, 300)
        : JSON.stringify(result.body).slice(0, 300);
    throw new Error(`Cursor unarchive failed (HTTP ${result.status}): ${detail}`);
  }
}

type ToolSeen = { command?: string; pending?: boolean; emitted?: boolean };

function toolKey(callId: string, phase: "running" | "completed"): string {
  return `${callId.replace(/\n/g, " ")}:${phase}`;
}

function extractCommand(data: Record<string, unknown>): string | undefined {
  const args = data.args as { command?: string } | undefined;
  if (typeof args?.command === "string") return args.command;
  const toolCall = data.toolCall as { args?: { command?: string } } | undefined;
  if (typeof toolCall?.args?.command === "string") return toolCall.args.command;
  return undefined;
}

/** Parse Cursor agent SSE payloads into normalized events (deduped tool phases). */
export function* parseCursorSseBlocks(
  blocks: string[],
  // Pass one map per run: frames arrive in many network chunks and the duplicates span them.
  seenTools: Map<string, ToolSeen> = new Map(),
): Generator<FastStreamEvent> {

  for (const block of blocks) {
    const frame = parseSseFrame(block);
    if (!frame) continue;

    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(frame.data) as Record<string, unknown>;
    } catch {
      continue;
    }

    if (frame.event === "status") {
      const status = String(payload.status ?? "");
      if (status.toUpperCase() === "RUNNING") yield { kind: "running" };
      yield { kind: "status", status };
      continue;
    }

    if (frame.event === "thinking") {
      const text = payload.text;
      if (typeof text === "string" && text) yield { kind: "thinking", text };
      continue;
    }

    if (frame.event === "assistant") {
      const text = payload.text;
      if (typeof text === "string" && text) yield { kind: "text", text };
      continue;
    }

    if (frame.event === "tool_call") {
      const callId = typeof payload.callId === "string" ? payload.callId : "";
      const status = String(payload.status ?? "").toLowerCase();
      const phase: "running" | "completed" | null =
        status === "completed" ? "completed" : status === "running" ? "running" : null;
      if (!callId || !phase) continue;
      const key = toolKey(callId, phase);
      const command = extractCommand(payload);
      const prev = seenTools.get(key);
      if (prev?.emitted) {
        if (!prev.command && command) prev.command = command;
        continue;
      }
      if (phase === "running" && !command) {
        seenTools.set(key, { pending: true });
        continue;
      }
      const entry = { command, emitted: true as const };
      seenTools.set(key, entry);
      yield { kind: "tool", phase, callId, command };
      continue;
    }

    if (frame.event === "interaction_update") {
      const type = String(payload.type ?? "");
      if (type === "token-delta" || type.endsWith("-delta")) continue;
      if (type === "turn-ended") {
        yield { kind: "turn_end" };
        continue;
      }
      if (type === "tool-call-started") {
        const callId = typeof payload.callId === "string" ? payload.callId : "";
        if (!callId) continue;
        const key = toolKey(callId, "running");
        const prev = seenTools.get(key);
        if (prev?.emitted) continue;
        const command = extractCommand(payload);
        if (!command && !prev?.pending) {
          seenTools.set(key, { pending: true });
          continue;
        }
        seenTools.set(key, { command, emitted: true });
        yield { kind: "tool", phase: "running", callId, command };
        continue;
      }
      if (type === "tool-call-completed") {
        const callId = typeof payload.callId === "string" ? payload.callId : "";
        if (!callId) continue;
        const key = toolKey(callId, "completed");
        if (seenTools.get(key)?.emitted) continue;
        seenTools.set(key, { emitted: true });
        yield { kind: "tool", phase: "completed", callId };
        continue;
      }
    }
  }
}

/** Strip optional leading timestamps from a recorded stream log line. */
export function stripRecordedStreamPrefix(line: string): string {
  const m = line.match(/^\s*[\d.]+\s+(.*)$/);
  return m ? m[1]! : line;
}

/** Parse `.scratch/cursor-stream-sample.txt`-style recordings. */
export function parseRecordedCursorStream(raw: string): FastStreamEvent[] {
  const lines = raw.split("\n").map(stripRecordedStreamPrefix);
  const blocks: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      if (current.length) {
        blocks.push(current.join("\n"));
        current = [];
      }
      continue;
    }
    current.push(line);
  }
  if (current.length) blocks.push(current.join("\n"));
  return [...parseCursorSseBlocks(blocks)];
}

export async function* streamRun(
  agentId: string,
  runId: string,
  signal: AbortSignal,
): AsyncGenerator<FastStreamEvent> {
  const token = apiKey();
  if (!token) throw new Error("Cursor API key is not configured");

  const response = await fetch(`${API}/v1/agents/${agentId}/runs/${runId}/stream`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
    cache: "no-store",
    signal,
  });
  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => "");
    throw new Error(`Cursor stream HTTP ${response.status}: ${text.slice(0, 300)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const pendingBlocks: string[] = [];
  const seenTools = new Map<string, ToolSeen>();

  const drain = function* (): Generator<FastStreamEvent> {
    if (!pendingBlocks.length) return;
    const batch = pendingBlocks.splice(0, pendingBlocks.length);
    yield* parseCursorSseBlocks(batch, seenTools);
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      pendingBlocks.push(buffer.slice(0, boundary));
      buffer = buffer.slice(boundary + 2);
      yield* drain();
      boundary = buffer.indexOf("\n\n");
    }
  }
  if (buffer.trim()) pendingBlocks.push(buffer);
  yield* drain();
}