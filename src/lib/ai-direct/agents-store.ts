import { userClient } from "@/lib/agent-v2/supabase";
import type { ToolContext } from "@/lib/agent-v2/types";
import { MF_USER_FAST_AGENT_TITLE, mfFastAgentTitle } from "@/lib/ai-fast/thread";

export type UserAgentRow = {
  id: string;
  kind: string;
  cursor_agent_id: string;
  title: string;
  summary: string;
  status: string;
  created_at: string;
  last_used_at: string;
};

export function specialistMaxAgeHours(): number {
  const raw = process.env.AI_AGENT_MAX_AGE_HOURS;
  if (raw === undefined || raw.trim() === "") return 20;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 20;
  return n;
}

export function mfUserAgentMaxAgeDays(): number {
  const raw = process.env.AI_FAST_AGENT_MAX_AGE_DAYS;
  if (raw === undefined || raw.trim() === "") return 7;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 7;
  return n;
}

export function isUserAgentRotationDue(
  row: Pick<UserAgentRow, "created_at">,
  now = new Date(),
): boolean {
  const created = row.created_at;
  if (!created) return true;
  const ts = new Date(created).getTime();
  if (Number.isNaN(ts)) return true;
  const maxMs = mfUserAgentMaxAgeDays() * 24 * 60 * 60 * 1000;
  return now.getTime() - ts >= maxMs;
}

export function isAgentStale(row: Pick<UserAgentRow, "created_at">, now = new Date()): boolean {
  const created = row.created_at;
  if (!created) return true;
  const ts = new Date(created).getTime();
  if (Number.isNaN(ts)) return true;
  const maxMs = specialistMaxAgeHours() * 60 * 60 * 1000;
  return now.getTime() - ts >= maxMs;
}

export type AgentTaskRow = {
  id: string;
  agent_id: string;
  thread_id: string;
  assistant_message_id: string;
  cursor_run_id: string | null;
  task: string;
  status: string;
  result: string | null;
  error: string | null;
  created_at: string;
  cursor_agent_id?: string;
};

function requireClient(ctx: ToolContext) {
  const db = userClient(ctx);
  if (!db) throw new Error("Supabase is not configured");
  return db;
}

export async function listUserAgents(ctx: ToolContext, limit = 8): Promise<UserAgentRow[]> {
  const db = requireClient(ctx);
  const fetchLimit = Math.min(50, Math.max(limit, limit + 12));
  const { data, error } = await db
    .from("ai_agents")
    .select("id, kind, cursor_agent_id, title, summary, status, created_at, last_used_at")
    .eq("user_id", ctx.userId)
    .neq("status", "expired")
    .order("last_used_at", { ascending: false })
    .limit(fetchLimit);
  if (error) throw error;
  return ((data ?? []) as UserAgentRow[]).filter((row) => !isAgentStale(row)).slice(0, limit);
}

export async function findMfFastAgentForUser(ctx: ToolContext): Promise<UserAgentRow | null> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_agents")
    .select("id, kind, cursor_agent_id, title, summary, status, created_at, last_used_at")
    .eq("user_id", ctx.userId)
    .eq("kind", "mf_fast")
    .eq("title", MF_USER_FAST_AGENT_TITLE)
    .neq("status", "expired")
    .order("last_used_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as UserAgentRow | null) ?? null;
}

export async function countRecentRunningMfFastAgents(
  ctx: ToolContext,
  withinMs = 5 * 60 * 1000,
  now = new Date(),
): Promise<number> {
  const db = requireClient(ctx);
  const since = new Date(now.getTime() - withinMs).toISOString();
  const { count, error } = await db
    .from("ai_agents")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("kind", "mf_fast")
    .eq("status", "running")
    .gt("last_used_at", since);
  if (error) throw error;
  return count ?? 0;
}

export async function findMfFastAgentForThread(
  ctx: ToolContext,
  threadId: string,
): Promise<UserAgentRow | null> {
  const db = requireClient(ctx);
  const title = mfFastAgentTitle(threadId);
  const { data, error } = await db
    .from("ai_agents")
    .select("id, kind, cursor_agent_id, title, summary, status, created_at, last_used_at")
    .eq("user_id", ctx.userId)
    .eq("kind", "mf_fast")
    .eq("title", title)
    .neq("status", "expired")
    .order("last_used_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as UserAgentRow | null) ?? null;
}

export async function getUserAgent(ctx: ToolContext, id: string): Promise<UserAgentRow | null> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_agents")
    .select("id, kind, cursor_agent_id, title, summary, status, created_at, last_used_at")
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as UserAgentRow | null) ?? null;
}

export async function insertAgent(
  ctx: ToolContext,
  row: { kind: string; cursorAgentId: string; title: string },
): Promise<string> {
  const db = requireClient(ctx);
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("ai_agents")
    .insert({
      user_id: ctx.userId,
      kind: row.kind,
      cursor_agent_id: row.cursorAgentId,
      title: row.title.slice(0, 200),
      created_at: now,
      last_used_at: now,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function touchAgent(
  ctx: ToolContext,
  id: string,
  patch: { status?: string; summary?: string },
) {
  const db = requireClient(ctx);
  const update: Record<string, unknown> = { last_used_at: new Date().toISOString() };
  if (patch.status !== undefined) update.status = patch.status;
  if (patch.summary !== undefined) update.summary = patch.summary.slice(0, 2000);
  const { error } = await db.from("ai_agents").update(update).eq("user_id", ctx.userId).eq("id", id);
  if (error) throw error;
}

export async function insertTask(
  ctx: ToolContext,
  row: {
    agentId: string;
    threadId: string;
    assistantMessageId: string;
    cursorRunId: string | null | undefined;
    task: string;
  },
): Promise<string> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_agent_tasks")
    .insert({
      user_id: ctx.userId,
      agent_id: row.agentId,
      thread_id: row.threadId,
      assistant_message_id: row.assistantMessageId,
      cursor_run_id: row.cursorRunId ?? null,
      task: row.task.slice(0, 8000),
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export async function getTask(ctx: ToolContext, id: string): Promise<AgentTaskRow | null> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_agent_tasks")
    .select(
      "id, agent_id, thread_id, assistant_message_id, cursor_run_id, task, status, result, error, created_at, ai_agents(cursor_agent_id)",
    )
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const agents = data.ai_agents as { cursor_agent_id: string } | { cursor_agent_id: string }[] | null;
  const cursorAgentId = Array.isArray(agents) ? agents[0]?.cursor_agent_id : agents?.cursor_agent_id;
  const rest = { ...(data as Record<string, unknown>) };
  delete rest.ai_agents;
  return { ...(rest as AgentTaskRow), cursor_agent_id: cursorAgentId };
}

export async function runningTasksForThread(ctx: ToolContext, threadId: string): Promise<AgentTaskRow[]> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_agent_tasks")
    .select(
      "id, agent_id, thread_id, assistant_message_id, cursor_run_id, task, status, result, error, created_at, ai_agents(cursor_agent_id)",
    )
    .eq("user_id", ctx.userId)
    .eq("thread_id", threadId)
    .eq("status", "running")
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) throw error;
  return (data ?? []).map((row) => {
    const agents = row.ai_agents as { cursor_agent_id: string } | { cursor_agent_id: string }[] | null;
    const cursorAgentId = Array.isArray(agents) ? agents[0]?.cursor_agent_id : agents?.cursor_agent_id;
    const rest = { ...(row as Record<string, unknown>) };
    delete rest.ai_agents;
    return { ...(rest as AgentTaskRow), cursor_agent_id: cursorAgentId };
  });
}

export async function runningTaskCount(ctx: ToolContext): Promise<number> {
  const db = requireClient(ctx);
  const { count, error } = await db
    .from("ai_agent_tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("status", "running")
    // Tasks older than the 30-minute timeout are dead even if no one has settled them yet.
    .gt("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function runningTasksForAssistant(ctx: ToolContext, assistantMessageId: string): Promise<number> {
  const db = requireClient(ctx);
  const { count, error } = await db
    .from("ai_agent_tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", ctx.userId)
    .eq("assistant_message_id", assistantMessageId)
    .eq("status", "running");
  if (error) throw error;
  return count ?? 0;
}

export async function finishTask(
  ctx: ToolContext,
  id: string,
  patch: { status: "completed" | "failed" | "cancelled"; result?: string; error?: string },
): Promise<boolean> {
  const db = requireClient(ctx);
  // Only a still-running task transitions, so two concurrent settlers can't both deliver a result.
  const { data, error } = await db
    .from("ai_agent_tasks")
    .update({
      status: patch.status,
      result: patch.result !== undefined ? patch.result.slice(0, 60_000) : undefined,
      error: patch.error ?? null,
      finished_at: new Date().toISOString(),
    })
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .eq("status", "running")
    .select("id");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}