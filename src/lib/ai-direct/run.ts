import Anthropic from "@anthropic-ai/sdk";
import type { BetaContentBlock, BetaMessageParam, BetaToolUseBlock } from "@anthropic-ai/sdk/resources/beta/messages/messages";

import type { AgentMessage, UiBlock } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";
import type { ToolContext } from "@/lib/agent-v2/types";
import { aiDirectEffort, aiDirectModel } from "@/lib/ai-direct/flag";
import { buildDirectSystem } from "@/lib/ai-direct/prompt";
import {
  finishAssistantMessage,
  insertAssistantMessage,
  insertUserMessage,
  memoryPack,
  recentHistory,
  upsertThread,
} from "@/lib/ai-direct/store";
import { buildDirectTools, type DirectToolRuntime } from "@/lib/ai-direct/tools";
import type { PocketedgeUser } from "@/lib/pocketedge/session";
import { getKiteConnection } from "@/lib/zerodha/user-store";

let anthropicClient: Anthropic | undefined;

function getClient() {
  if (!anthropicClient) anthropicClient = new Anthropic();
  return anthropicClient;
}

function sseFrame(event: AgentStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

function mergeHistoryRows(
  rows: Array<{ role: string; text: string; id: string }>,
  excludeId: string,
): BetaMessageParam[] {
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
  return merged.map((m) => ({ role: m.role, content: m.content }));
}

function toolLabel(name: string): string {
  const map: Record<string, string> = {
    zerodha: "Reading Zerodha",
    memory_search: "Searching memory",
    memory_save: "Saving to memory",
    memory_update: "Saving to memory",
    memory_forget: "Saving to memory",
    propose_portfolio_holdings: "Reading your portfolio",
    show_table: "Checking market data",
    show_chart: "Checking market data",
  };
  if (map[name]) return map[name];
  if (name.startsWith("get_") || name.includes("market") || name.includes("quote") || name.includes("price")) {
    return "Checking market data";
  }
  if (name.includes("portfolio") || name.includes("holding")) return "Reading your portfolio";
  return "Working";
}

function isToolUseBlock(b: BetaContentBlock): b is BetaToolUseBlock {
  return b.type === "tool_use";
}

function computeCostUsd(
  model: string,
  input: number,
  output: number,
  cacheRead: number,
  cacheWrite: number,
): number {
  let inRate = 0;
  let outRate = 0;
  let readRate = 0;
  let writeRate = 0;
  if (model.startsWith("claude-sonnet-5-5")) {
    inRate = 2;
    outRate = 10;
    readRate = 0.1;
    writeRate = 2.5;
  } else if (model.startsWith("claude-opus-5-5")) {
    inRate = 4;
    outRate = 20;
    readRate = 0.2;
    writeRate = 5;
  } else if (model.startsWith("claude-haiku-5-5")) {
    inRate = 0.1;
    outRate = 0.5;
    readRate = 0.01;
    writeRate = 0.125;
  } else {
    return 0;
  }
  return (
    (input * inRate + output * outRate + cacheRead * readRate + cacheWrite * writeRate) / 1_000_000
  );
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
      const emit = (event: AgentStreamEvent) => {
        controller.enqueue(encoder.encode(sseFrame(event)));
      };

      let assistantId = "";
      let userMsgId = "";
      let userCreatedAt = "";
      let firstTokenMs: number | null = null;
      let firstTokenRecorded = false;
      const recordFirstToken = () => {
        if (!firstTokenRecorded) {
          firstTokenRecorded = true;
          firstTokenMs = Date.now() - started;
        }
      };

      try {
        await upsertThread(opts.ctx, { id: opts.threadId, advisorId: opts.advisorId, title: opts.text.slice(0, 80) });
        const userMsg = await insertUserMessage(opts.ctx, opts.threadId, opts.text);
        userMsgId = userMsg.id;
        userCreatedAt = userMsg.createdAt;
        assistantId = await insertAssistantMessage(opts.ctx, { threadId: opts.threadId, replyTo: userMsg.id });
        emit({ type: "status", label: "Thinking…", messageId: userMsgId });

        const [historyRows, memory, kiteConn] = await Promise.all([
          recentHistory(opts.ctx, opts.threadId, 20),
          memoryPack(opts.ctx, 12),
          getKiteConnection(opts.ctx.userId).catch(() => null),
        ]);
        const zerodha = Boolean(kiteConn);
        const clientName = opts.user.name || opts.user.email || "Client";
        const system = buildDirectSystem({
          clientName,
          advisorId: opts.advisorId,
          threadId: opts.threadId,
          zerodha,
          memory,
          now: opts.ctx.now,
        });

        const tools = buildDirectTools({ zerodha });
        const toolByName = new Map(tools.map((t) => [t.def.name, t]));
        const toolDefs = tools.map((t) => t.def);

        const messages: BetaMessageParam[] = [
          ...mergeHistoryRows(historyRows, userMsg.id),
          { role: "user", content: opts.text },
        ];

        const runtime: DirectToolRuntime = {
          ctx: opts.ctx,
          emit,
          zerodha,
          blocks: [],
          actions: [],
        };

        const turnTexts: string[] = [];
        let currentAnswer = "";
        let toolIterations = 0;
        let toolCalls = 0;
        let finalModel = aiDirectModel();
        let inputTokens = 0;
        let outputTokens = 0;
        let cacheRead = 0;
        let cacheWrite = 0;
        let forceFinal = false;

        const baseParams = {
          model: aiDirectModel(),
          max_tokens: 16_000,
          // Second breakpoint: caches the growing conversation across tool iterations of one turn
          // (the first, on the stable system block, caches tools + instructions across users).
          cache_control: { type: "ephemeral" as const },
          betas: ["server-side-fallback-2026-07-01" as const],
          fallbacks: "default" as const,
          output_config: { effort: aiDirectEffort() },
          system,
          tools: toolDefs,
        };

        outer: while (true) {
          if (opts.signal.aborted) throw new DOMException("aborted", "AbortError");
          let streamAnswer = "";
          const message = await (async () => {
            let retries = 0;
            while (true) {
              let lastEmit = 0;
              // A retried turn re-streams from scratch; drop the partial text of the failed attempt.
              streamAnswer = "";
              const stream = getClient().beta.messages.stream({ ...baseParams, messages, stream: true }, { signal: opts.signal });
              stream.on("text", (delta) => {
                recordFirstToken();
                streamAnswer += delta;
                currentAnswer = streamAnswer;
                const now = Date.now();
                if (now - lastEmit >= 120) {
                  lastEmit = now;
                  emit({ type: "block", block: { kind: "markdown", text: streamAnswer } });
                }
              });
              try {
                const msg = await stream.finalMessage();
                if (streamAnswer) emit({ type: "block", block: { kind: "markdown", text: streamAnswer } });
                return msg;
              } catch (e) {
                if (e instanceof Anthropic.APIError) throw e;
                if (retries >= 2) throw e;
                retries++;
              }
            }
          })();

          finalModel = message.model ?? finalModel;
          inputTokens += message.usage?.input_tokens ?? 0;
          outputTokens += message.usage?.output_tokens ?? 0;
          cacheRead += message.usage?.cache_read_input_tokens ?? 0;
          cacheWrite += message.usage?.cache_creation_input_tokens ?? 0;

          if (message.stop_reason === "refusal") {
            currentAnswer += currentAnswer ? "\n\n" : "";
            currentAnswer += "I’m sorry — I can’t help with that request.";
            break outer;
          }

          if (message.stop_reason === "pause_turn") {
            messages.push({ role: "assistant", content: message.content });
            continue;
          }

          if (message.stop_reason === "end_turn") {
            if (currentAnswer.trim()) turnTexts.push(currentAnswer.trim());
            break outer;
          }

          if (message.stop_reason === "max_tokens") {
            const hasTools = message.content.some((b) => b.type === "tool_use");
            if (hasTools) {
              if (currentAnswer.trim()) turnTexts.push(currentAnswer.trim());
              currentAnswer = "(answer cut short)";
              break outer;
            }
            if (currentAnswer.trim()) turnTexts.push(currentAnswer.trim());
            break outer;
          }

          if (message.stop_reason === "tool_use") {
            if (forceFinal) {
              if (currentAnswer.trim()) turnTexts.push(currentAnswer.trim());
              currentAnswer = "(answer cut short)";
              break outer;
            }
            if (currentAnswer.trim()) {
              turnTexts.push(currentAnswer.trim());
              currentAnswer = "";
            }
            messages.push({ role: "assistant", content: message.content });
            const uses = message.content.filter(isToolUseBlock);
            const results = await Promise.all(
              uses.map(async (tu) => {
                emit({ type: "status", label: toolLabel(tu.name) });
                toolCalls++;
                const tool = toolByName.get(tu.name);
                if (!tool) {
                  return {
                    type: "tool_result" as const,
                    tool_use_id: tu.id,
                    content: "Unknown tool.",
                    is_error: true,
                  };
                }
                const out = await tool.run(tu.input, runtime);
                return {
                  type: "tool_result" as const,
                  tool_use_id: tu.id,
                  content: out.content,
                  is_error: Boolean(out.isError),
                };
              }),
            );
            toolIterations++;
            const userContent: BetaMessageParam["content"] = results;
            if (toolIterations >= 10) {
              forceFinal = true;
              userContent.push({
                type: "text",
                text: "Tool budget reached — answer now with what you have.",
              });
            }
            messages.push({ role: "user", content: userContent });
            continue;
          }

          if (currentAnswer.trim()) turnTexts.push(currentAnswer.trim());
          break outer;
        }

        const markdownAnswer = [...turnTexts, currentAnswer.trim()].filter(Boolean).join("\n\n");
        const finalBlocks: UiBlock[] = [...runtime.blocks];
        if (markdownAnswer) finalBlocks.push({ kind: "markdown", text: markdownAnswer });

        const latencyMs = Date.now() - started;
        const costUsd = computeCostUsd(finalModel, inputTokens, outputTokens, cacheRead, cacheWrite);

        await finishAssistantMessage(opts.ctx, assistantId, {
          status: "completed",
          blocks: finalBlocks,
          actions: runtime.actions,
          model: finalModel,
          input_tokens: inputTokens,
          output_tokens: outputTokens,
          cache_read_tokens: cacheRead,
          cache_write_tokens: cacheWrite,
          cost_usd: costUsd,
          latency_ms: latencyMs,
          first_token_ms: firstTokenMs,
          tool_calls: toolCalls,
          text: markdownAnswer.slice(0, 60_000),
        });

        const final: AgentMessage = {
          id: userMsgId,
          threadId: opts.threadId,
          text: opts.text,
          status: "completed",
          createdAt: userCreatedAt,
          completedAt: new Date().toISOString(),
          blocks: finalBlocks,
          actions: runtime.actions,
        };

        const metrics: Record<string, number | string> = {
          model: finalModel,
          latencyMs,
          firstTokenMs: firstTokenMs ?? "",
          toolCalls,
          toolIterations,
          inputTokens,
          outputTokens,
          cacheRead,
          cacheWrite,
          costUsd,
        };

        emit({ type: "done", at: new Date().toISOString(), final, metrics });
        console.info(
          "[ai-direct]",
          JSON.stringify({
            threadId: opts.threadId,
            model: finalModel,
            latencyMs,
            firstTokenMs,
            toolCalls,
            iterations: toolIterations,
            inputTokens,
            outputTokens,
            cacheRead,
            cacheWrite,
            costUsd,
          }),
        );
      } catch (e) {
        if (opts.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) {
          if (assistantId) {
            await finishAssistantMessage(opts.ctx, assistantId, {
              status: "failed",
              error: "Stopped.",
            }).catch(() => undefined);
          }
          return;
        }
        let message = "The assistant could not finish this message.";
        if (e instanceof Anthropic.RateLimitError) message = "The assistant is busy, try again in a minute.";
        else if (e instanceof Anthropic.AuthenticationError) message = "AI is not configured on this server.";
        if (assistantId) {
          await finishAssistantMessage(opts.ctx, assistantId, {
            status: "failed",
            error: message,
          }).catch(() => undefined);
        }
        emit({ type: "error", message });
      } finally {
        controller.close();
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