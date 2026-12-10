import { stepCountIs, streamText, type ModelMessage } from "ai";

import type { AgentMessage, UiBlock } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";
import { describeModel, getModel } from "@/lib/agent-v2/models";
import { chooseAgentRoute } from "@/lib/agent-v2/run";
import type { ToolContext } from "@/lib/agent-v2/types";
import { buildDirectSystem } from "@/lib/ai-direct/prompt";
import {
  finishAssistantMessage,
  insertAssistantMessage,
  insertUserMessage,
  memoryPack,
  recentHistory,
  upsertThread,
} from "@/lib/ai-direct/store";
import { buildDirectTools, toAiSdkToolSet, type DirectToolRuntime } from "@/lib/ai-direct/tools";
import type { PocketedgeUser } from "@/lib/pocketedge/session";
import { getKiteConnection } from "@/lib/zerodha/user-store";

/** Model calls per message (each tool round is one more call). */
const MAX_STEPS = 10;
const TEXT_EMIT_MS = 120;

function sseFrame(event: AgentStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

/** Earlier turns as plain text, oldest first; consecutive same-role rows merged; starts with a user turn. */
export function historyToMessages(
  rows: Array<{ role: string; text: string; id: string }>,
  excludeId: string,
): ModelMessage[] {
  const merged: Array<{ role: "user" | "assistant"; content: string }> = [];
  for (const row of rows) {
    if (row.id === excludeId) continue;
    const text = row.text?.trim();
    if (!text) continue;
    const role = row.role === "assistant" ? "assistant" : "user";
    const last = merged[merged.length - 1];
    if (last && last.role === role) last.content += `\n\n${text}`;
    else merged.push({ role, content: text });
  }
  while (merged.length && merged[0].role !== "user") merged.shift();
  return merged;
}

function toolLabel(name: string): string {
  const map: Record<string, string> = {
    zerodha: "Reading Zerodha",
    memory_search: "Searching memory",
    memory_save: "Saving to memory",
    memory_update: "Saving to memory",
    memory_forget: "Saving to memory",
    propose_portfolio_holdings: "Preparing your holdings update",
    propose_order: "Preparing the order",
    show_table: "Building a table",
    show_chart: "Drawing a chart",
    show_card: "Summarising",
  };
  if (map[name]) return map[name];
  if (name.includes("news")) return "Reading the news";
  if (name.includes("portfolio") || name.includes("holding")) return "Reading your portfolio";
  if (name.startsWith("get_") || name.includes("market") || name.includes("quote") || name.includes("price")) {
    return "Checking market data";
  }
  return "Working";
}

/** Plain-language error for the client; never a stack or provider payload. */
function clientError(e: unknown): string {
  const status =
    e && typeof e === "object" && "statusCode" in e && typeof e.statusCode === "number" ? e.statusCode : undefined;
  if (status === 429) return "The assistant is busy, try again in a minute.";
  if (status === 401 || status === 403) return "AI is not configured on this server.";
  if (e instanceof Error && /not configured|API_KEY/i.test(e.message)) return "AI is not configured on this server.";
  return "The assistant could not finish this message.";
}

export function runDirectChat(opts: {
  ctx: ToolContext;
  user: PocketedgeUser;
  threadId: string;
  advisorId: string;
  text: string;
  signal: AbortSignal;
}): Response {
  const encoder = new TextEncoder();
  const started = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const emit = (event: AgentStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(sseFrame(event)));
        } catch {
          closed = true; // client went away
        }
      };

      let assistantId = "";
      let firstTokenMs: number | null = null;

      try {
        await upsertThread(opts.ctx, { id: opts.threadId, advisorId: opts.advisorId, title: opts.text.slice(0, 80) });
        const userMsg = await insertUserMessage(opts.ctx, opts.threadId, opts.text);
        assistantId = await insertAssistantMessage(opts.ctx, { threadId: opts.threadId, replyTo: userMsg.id });
        emit({ type: "status", label: "Thinking…", messageId: userMsg.id });

        const [historyRows, memory, kiteConn] = await Promise.all([
          recentHistory(opts.ctx, opts.threadId, 20),
          memoryPack(opts.ctx, 12),
          getKiteConnection(opts.ctx.userId).catch(() => null),
        ]);
        const zerodha = Boolean(kiteConn);
        const system = buildDirectSystem({
          clientName: opts.user.name || opts.user.email || "Client",
          advisorId: opts.advisorId,
          threadId: opts.threadId,
          zerodha,
          memory,
          now: opts.ctx.now,
        });

        const runtime: DirectToolRuntime = { ctx: opts.ctx, emit, zerodha, blocks: [], actions: [] };
        const tools = toAiSdkToolSet(buildDirectTools({ zerodha }), runtime);

        // Same provider + fast/deep routing as Agent v2: Grok when XAI_API_KEY is set, else Claude.
        const route = chooseAgentRoute(opts.text);
        const modelLabel = describeModel(route);

        const result = streamText({
          model: getModel(route),
          system,
          messages: [...historyToMessages(historyRows, userMsg.id), { role: "user", content: opts.text }],
          tools,
          stopWhen: stepCountIs(MAX_STEPS),
          abortSignal: opts.signal,
        });

        // Text from every step, in order. Tool blocks (tables, cards) are emitted by the tools themselves.
        const stepTexts: string[] = [];
        let current = "";
        let lastEmit = 0;
        let toolCalls = 0;
        let streamError: unknown;
        const answerSoFar = () => [...stepTexts, current].filter((t) => t.trim()).join("\n\n");
        const flush = () => {
          const text = answerSoFar();
          if (text) emit({ type: "block", block: { kind: "markdown", text } });
          lastEmit = Date.now();
        };

        for await (const part of result.stream) {
          switch (part.type) {
            case "text-delta":
              if (firstTokenMs === null) firstTokenMs = Date.now() - started;
              current += part.text;
              if (Date.now() - lastEmit >= TEXT_EMIT_MS) flush();
              break;
            case "tool-call":
              toolCalls++;
              emit({ type: "status", label: toolLabel(part.toolName) });
              break;
            case "finish-step":
              if (current.trim()) stepTexts.push(current.trim());
              current = "";
              flush();
              break;
            case "error":
              streamError = part.error;
              break;
            default:
              break;
          }
        }
        if (streamError) throw streamError;

        const [usage, steps] = await Promise.all([result.totalUsage, result.steps]);
        const finishReason = steps[steps.length - 1]?.finishReason;
        let answer = answerSoFar();
        if (finishReason === "tool-calls" && steps.length >= MAX_STEPS) {
          answer = [answer, "(I hit my step limit before finishing. Ask me to continue.)"].filter(Boolean).join("\n\n");
        } else if (finishReason === "length") {
          answer = [answer, "(answer cut short)"].filter(Boolean).join("\n\n");
        }

        const blocks: UiBlock[] = [...runtime.blocks];
        if (answer) blocks.push({ kind: "markdown", text: answer });
        const latencyMs = Date.now() - started;
        const inputTokens = usage.inputTokens ?? 0;
        const outputTokens = usage.outputTokens ?? 0;
        const cacheRead = usage.inputTokenDetails?.cacheReadTokens ?? 0;
        const cacheWrite = usage.inputTokenDetails?.cacheWriteTokens ?? 0;

        await finishAssistantMessage(opts.ctx, assistantId, {
          status: "completed",
          blocks,
          actions: runtime.actions,
          model: modelLabel,
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          cache_read_tokens: cacheRead,
          cache_write_tokens: cacheWrite,
          // Provider prices change; derive cost later from tokens + model instead of hardcoding rates.
          cost_usd: null,
          latency_ms: latencyMs,
          first_token_ms: firstTokenMs,
          tool_calls: toolCalls,
          text: answer.slice(0, 60_000),
        });

        const final: AgentMessage = {
          id: userMsg.id,
          threadId: opts.threadId,
          text: opts.text,
          status: "completed",
          createdAt: userMsg.createdAt,
          completedAt: new Date().toISOString(),
          blocks,
          actions: runtime.actions,
        };
        const metrics = {
          model: modelLabel,
          route,
          latencyMs,
          firstTokenMs: firstTokenMs ?? "",
          steps: steps.length,
          toolCalls,
          inputTokens,
          outputTokens,
          cacheRead,
        };
        emit({ type: "done", at: new Date().toISOString(), final, metrics });
        console.info("[ai-direct]", JSON.stringify({ threadId: opts.threadId, ...metrics }));
      } catch (e) {
        const aborted = opts.signal.aborted;
        const message = aborted ? "Stopped." : clientError(e);
        if (!aborted) console.error("[ai-direct] failed", e instanceof Error ? e.message : e);
        if (assistantId) {
          await finishAssistantMessage(opts.ctx, assistantId, { status: "failed", error: message }).catch(
            () => undefined,
          );
        }
        if (!aborted) emit({ type: "error", message });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed or cancelled
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
