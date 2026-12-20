import type { AgentAction, AgentMessage, UiBlock } from "@/lib/agent/types";
import { userClient } from "@/lib/agent-v2/supabase";
import type { ToolContext } from "@/lib/agent-v2/types";

export type MemoryEntry = {
  id: string;
  title: string;
  content: string;
  kind: string | null;
  importance: number;
};

function requireClient(ctx: ToolContext) {
  const db = userClient(ctx);
  if (!db) throw new Error("Supabase is not configured");
  return db;
}

function clampImportance(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return 3;
  return Math.min(5, Math.max(1, Math.round(n)));
}

export async function upsertThread(
  ctx: ToolContext,
  row: { id: string; advisorId?: string | null; title?: string },
) {
  const db = requireClient(ctx);
  const now = new Date().toISOString();
  const { data: existing } = await db
    .from("ai_chat_threads")
    .select("id")
    .eq("user_id", ctx.userId)
    .eq("id", row.id)
    .limit(1)
    .maybeSingle();
  if (existing) {
    const { error } = await db
      .from("ai_chat_threads")
      .update({ updated_at: now })
      .eq("user_id", ctx.userId)
      .eq("id", row.id);
    if (error) throw error;
    return;
  }
  const { error } = await db.from("ai_chat_threads").insert({
    user_id: ctx.userId,
    id: row.id,
    advisor_id: row.advisorId ?? null,
    title: row.title?.slice(0, 200) || "New chat",
    created_at: now,
    updated_at: now,
  });
  if (error) throw error;
}

export async function getThreadTitle(ctx: ToolContext, threadId: string): Promise<string> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_chat_threads")
    .select("title")
    .eq("user_id", ctx.userId)
    .eq("id", threadId)
    .maybeSingle();
  if (error) throw error;
  const title = typeof data?.title === "string" ? data.title : "";
  return title.slice(0, 80) || "Chat";
}

export async function insertUserMessage(ctx: ToolContext, threadId: string, text: string) {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_chat_messages")
    .insert({
      user_id: ctx.userId,
      thread_id: threadId,
      role: "user",
      text: text.slice(0, 8000),
    })
    .select("id, created_at")
    .single();
  if (error) throw error;
  return { id: data.id as string, createdAt: data.created_at as string };
}

export type AssistantInsert = {
  threadId: string;
  replyTo: string;
  model?: string;
};

export async function insertAssistantMessage(ctx: ToolContext, row: AssistantInsert) {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_chat_messages")
    .insert({
      user_id: ctx.userId,
      thread_id: row.threadId,
      role: "assistant",
      reply_to: row.replyTo,
      text: "",
      status: "working",
      blocks: [],
      actions: [],
      model: row.model ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

export type AssistantFinishPatch = {
  status: "completed" | "failed" | "working";
  blocks?: UiBlock[];
  actions?: AgentAction[];
  error?: string | null;
  model?: string | null;
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_tokens?: number | null;
  cache_write_tokens?: number | null;
  cost_usd?: number | null;
  latency_ms?: number | null;
  first_token_ms?: number | null;
  tool_calls?: number | null;
  text?: string;
};

export type AssistantRow = {
  id: string;
  blocks: UiBlock[];
  text: string;
  status: "working" | "completed" | "failed";
  actions: AgentAction[];
};

export async function getAssistantRow(ctx: ToolContext, id: string): Promise<AssistantRow | null> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_chat_messages")
    .select("id, blocks, text, status, actions")
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .eq("role", "assistant")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id as string,
    blocks: (data.blocks as UiBlock[]) ?? [],
    text: (data.text as string) ?? "",
    status: data.status as AssistantRow["status"],
    actions: (data.actions as AgentAction[]) ?? [],
  };
}

export async function updateAssistantRow(
  ctx: ToolContext,
  id: string,
  patch: { blocks?: UiBlock[]; text?: string; status?: "working" | "completed" | "failed" },
) {
  const db = requireClient(ctx);
  const update: Record<string, unknown> = {};
  if (patch.blocks !== undefined) update.blocks = patch.blocks;
  if (patch.text !== undefined) update.text = patch.text.slice(0, 60_000);
  if (patch.status !== undefined) update.status = patch.status;
  const { error } = await db.from("ai_chat_messages").update(update).eq("user_id", ctx.userId).eq("id", id);
  if (error) throw error;
}

export async function finishAssistantMessage(ctx: ToolContext, id: string, patch: AssistantFinishPatch) {
  const db = requireClient(ctx);
  const { error } = await db
    .from("ai_chat_messages")
    .update({
      status: patch.status,
      blocks: patch.blocks ?? [],
      actions: patch.actions ?? [],
      error: patch.error ?? null,
      model: patch.model ?? null,
      input_tokens: patch.input_tokens ?? null,
      output_tokens: patch.output_tokens ?? null,
      cache_read_tokens: patch.cache_read_tokens ?? null,
      cache_write_tokens: patch.cache_write_tokens ?? null,
      cost_usd: patch.cost_usd ?? null,
      latency_ms: patch.latency_ms ?? null,
      first_token_ms: patch.first_token_ms ?? null,
      tool_calls: patch.tool_calls ?? null,
      text: patch.text ?? "",
    })
    .eq("user_id", ctx.userId)
    .eq("id", id);
  if (error) throw error;
}

export async function recentHistory(
  ctx: ToolContext,
  threadId: string,
  limit = 20,
): Promise<Array<{ role: string; text: string; id: string; created_at: string }>> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_chat_messages")
    .select("id, role, text, created_at")
    .eq("user_id", ctx.userId)
    .eq("thread_id", threadId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return [...(data ?? [])].reverse();
}

export async function listThreadMessages(ctx: ToolContext, threadId: string, limit = 40): Promise<AgentMessage[]> {
  const db = requireClient(ctx);
  const { data: userRows, error: userErr } = await db
    .from("ai_chat_messages")
    .select("id, text, created_at")
    .eq("user_id", ctx.userId)
    .eq("thread_id", threadId)
    .eq("role", "user")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (userErr) throw userErr;
  const users = userRows ?? [];
  if (!users.length) return [];
  const ids = users.map((u) => u.id as string);
  const { data: assistantRows, error: asstErr } = await db
    .from("ai_chat_messages")
    .select("reply_to, status, blocks, actions, error, created_at")
    .eq("user_id", ctx.userId)
    .in("reply_to", ids);
  if (asstErr) throw asstErr;
  const byReply = new Map((assistantRows ?? []).map((a) => [a.reply_to as string, a]));
  return users.map((userRow) => {
    const assistant = byReply.get(userRow.id as string);
    const status = (assistant?.status as AgentMessage["status"]) ?? "working";
    return {
      id: userRow.id as string,
      threadId,
      text: userRow.text as string,
      status,
      createdAt: userRow.created_at as string,
      completedAt: status === "completed" && assistant?.created_at ? (assistant.created_at as string) : undefined,
      blocks: (assistant?.blocks as UiBlock[]) ?? [],
      actions: (assistant?.actions as AgentAction[]) ?? [],
      error: assistant?.error ? String(assistant.error) : undefined,
    };
  });
}

export async function memorySearch(
  ctx: ToolContext,
  opts: { query?: string; kind?: string; limit?: number },
): Promise<MemoryEntry[]> {
  const db = requireClient(ctx);
  const limit = Math.min(50, Math.max(1, opts.limit ?? 20));
  let q = db
    .from("ai_memories")
    .select("id, title, content, kind, importance")
    .eq("user_id", ctx.userId)
    .order("importance", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(limit);
  const query = opts.query?.trim();
  if (query && query.replace(/[%*,()"'\\:\s]/g, "")) {
    // PostgREST `or` syntax: commas, parens, quotes and wildcards in user text would break or widen the filter.
    const safe = query.replace(/[%*,()"'\\:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
    const like = `%${safe}%`;
    q = q.or(`title.ilike.${like},content.ilike.${like}`);
  }
  if (opts.kind?.trim()) q = q.eq("kind", opts.kind.trim().slice(0, 40));
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((m) => ({
    id: m.id as string,
    title: m.title as string,
    content: m.content as string,
    kind: (m.kind as string | null) ?? null,
    importance: m.importance as number,
  }));
}

export async function memoryPack(ctx: ToolContext, limit = 12): Promise<MemoryEntry[]> {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_memories")
    .select("id, title, content, kind, importance")
    .eq("user_id", ctx.userId)
    .order("importance", { ascending: false })
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((m) => ({
    id: m.id as string,
    title: m.title as string,
    content: m.content as string,
    kind: (m.kind as string | null) ?? null,
    importance: m.importance as number,
  }));
}

export async function memorySave(
  ctx: ToolContext,
  row: { title: string; content: string; kind?: string; importance?: number },
) {
  const db = requireClient(ctx);
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("ai_memories")
    .insert({
      user_id: ctx.userId,
      title: row.title.slice(0, 120),
      content: row.content.slice(0, 2000),
      kind: row.kind?.slice(0, 40) ?? null,
      importance: clampImportance(row.importance ?? 3),
      created_at: now,
      updated_at: now,
    })
    .select("id, title, content, kind, importance")
    .single();
  if (error) throw error;
  return {
    id: data.id as string,
    title: data.title as string,
    content: data.content as string,
    kind: (data.kind as string | null) ?? null,
    importance: data.importance as number,
  };
}

export async function memoryUpdate(
  ctx: ToolContext,
  id: string,
  patch: { title?: string; content?: string; kind?: string; importance?: number },
) {
  const db = requireClient(ctx);
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) update.title = patch.title.slice(0, 120);
  if (patch.content !== undefined) update.content = patch.content.slice(0, 2000);
  if (patch.kind !== undefined) update.kind = patch.kind?.slice(0, 40) ?? null;
  if (patch.importance !== undefined) update.importance = clampImportance(patch.importance);
  const { data, error } = await db
    .from("ai_memories")
    .update(update)
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select("id, title, content, kind, importance")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id as string,
    title: data.title as string,
    content: data.content as string,
    kind: (data.kind as string | null) ?? null,
    importance: data.importance as number,
  };
}

export async function memoryForget(ctx: ToolContext, id: string) {
  const db = requireClient(ctx);
  const { data, error } = await db
    .from("ai_memories")
    .delete()
    .eq("user_id", ctx.userId)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}