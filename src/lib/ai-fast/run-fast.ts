import type { AgentMessage, UiBlock } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";
import {
  findMfFastAgentForThread,
  insertAgent,
  isAgentStale,
  touchAgent,
} from "@/lib/ai-direct/agents-store";
import { isSuccessRunStatus, isTerminalRunStatus } from "@/lib/ai-direct/cursor";
import {
  finishAssistantMessage,
  insertAssistantMessage,
  insertUserMessage,
  upsertThread,
} from "@/lib/ai-direct/store";
import type { ToolContext } from "@/lib/agent-v2/types";
import type { PocketedgeUser } from "@/lib/pocketedge/session";
import { FAST_MF_GUIDE } from "@/lib/ai-fast/guide";
import {
  archiveAgent,
  createFastAgent,
  createFollowupRun,
  getRun,
  streamRun,
  type FastStreamEvent,
} from "@/lib/ai-fast/cursor-fast";
import { firstSentence, thinkingPreview, toolLabel } from "@/lib/ai-fast/progress";
import { mfFastAgentTitle } from "@/lib/ai-fast/thread";

const TEXT_EMIT_MS = 250;
const THINKING_EMIT_MS = 700;
const POLL_MS = 2_000;
const STREAM_WAIT_MS = 240_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sseFrame(event: AgentStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

async function retireAgent(ctx: ToolContext, row: { id: string; cursor_agent_id: string }) {
  await touchAgent(ctx, row.id, { status: "expired" });
  await archiveAgent(row.cursor_agent_id).catch(() => undefined);
}

export function runFastMfChat(opts: {
  ctx: ToolContext;
  user: PocketedgeUser; // reserved for future per-user routing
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
          closed = true;
        }
      };

      let assistantId = "";
      const steps: string[] = [];
      let currentLabel = "";
      let runningMs: number | null = null;
      let firstAnswerMs: number | null = null;

      const pushStep = (label: string) => {
        currentLabel = label;
        if (steps[steps.length - 1] !== label) steps.push(label);
      };

      try {
        await upsertThread(opts.ctx, {
          id: opts.threadId,
          advisorId: opts.advisorId,
          title: opts.text.slice(0, 80),
        });
        const userMsg = await insertUserMessage(opts.ctx, opts.threadId, opts.text);
        assistantId = await insertAssistantMessage(opts.ctx, {
          threadId: opts.threadId,
          replyTo: userMsg.id,
          model: "mf-fast",
        });

        pushStep("Starting the analyst…");
        emit({
          type: "status",
          label: currentLabel,
          messageId: userMsg.id,
          expectedSeconds: 30,
        });

        let existing = await findMfFastAgentForThread(opts.ctx, opts.threadId);
        if (existing && isAgentStale(existing)) {
          await retireAgent(opts.ctx, existing);
          existing = null;
        } else if (existing?.status === "running") {
          existing = null;
        }

        const isFollowup = Boolean(existing);
        const agentPrompt = isFollowup ? opts.text : `${FAST_MF_GUIDE}\n\n## Question\n${opts.text}`;

        let dbAgentId: string;
        let cursorAgentId: string;
        let runId: string;

        if (existing) {
          dbAgentId = existing.id;
          cursorAgentId = existing.cursor_agent_id;
          try {
            runId = await createFollowupRun(cursorAgentId, agentPrompt);
          } catch {
            await retireAgent(opts.ctx, existing);
            const created = await createFastAgent(`${FAST_MF_GUIDE}\n\n## Question\n${opts.text}`);
            cursorAgentId = created.agentId;
            runId = created.runId;
            dbAgentId = await insertAgent(opts.ctx, {
              kind: "mf_fast",
              cursorAgentId,
              title: mfFastAgentTitle(opts.threadId),
            });
          }
        } else {
          const created = await createFastAgent(agentPrompt);
          cursorAgentId = created.agentId;
          runId = created.runId;
          dbAgentId = await insertAgent(opts.ctx, {
            kind: "mf_fast",
            cursorAgentId,
            title: mfFastAgentTitle(opts.threadId),
          });
        }

        await touchAgent(opts.ctx, dbAgentId, { status: "running" });

        let thinkingBuffer = "";
        let lastThinkingEmit = 0;
        let answerSoFar = "";
        let preToolNarration = "";
        let toolPhaseStarted = false;
        let activeToolCount = 0;
        let lastTextEmit = 0;
        let streamTerminal = false;
        let streamSuccess = false;

        const flushAnswer = (force = false) => {
          if (!force && Date.now() - lastTextEmit < TEXT_EMIT_MS) return;
          emit({ type: "block", block: { kind: "markdown", text: answerSoFar } });
          lastTextEmit = Date.now();
        };

        const handleEvent = (ev: FastStreamEvent) => {
          if (ev.kind === "running") {
            if (runningMs === null) runningMs = Date.now() - started;
            pushStep("Analyst started");
            emit({ type: "status", label: currentLabel });
            return;
          }
          if (ev.kind === "thinking") {
            thinkingBuffer += ev.text;
            const now = Date.now();
            if (currentLabel && now - lastThinkingEmit >= THINKING_EMIT_MS) {
              const detail = thinkingPreview(thinkingBuffer);
              if (detail) emit({ type: "status", label: currentLabel, detail });
              lastThinkingEmit = now;
            }
            return;
          }
          if (ev.kind === "tool") {
            if (ev.phase === "running") {
              activeToolCount++;
              toolPhaseStarted = true;
              const narr = (preToolNarration + answerSoFar).trim();
              preToolNarration = "";
              answerSoFar = "";
              emit({ type: "block", block: { kind: "markdown", text: "" } });
              const label = narr ? firstSentence(narr) || toolLabel(ev.command) : toolLabel(ev.command);
              pushStep(label);
              emit({ type: "status", label: currentLabel });
              return;
            }
            if (ev.phase === "completed") {
              activeToolCount = Math.max(0, activeToolCount - 1);
              return;
            }
          }
          if (ev.kind === "text") {
            if (!toolPhaseStarted) {
              preToolNarration += ev.text;
              answerSoFar += ev.text;
            } else if (activeToolCount === 0) {
              if (firstAnswerMs === null) firstAnswerMs = Date.now() - started;
              answerSoFar += ev.text;
              if (answerSoFar.length === ev.text.length) {
                pushStep("Writing the answer…");
                emit({ type: "status", label: currentLabel });
              }
            }
            flushAnswer();
            return;
          }
          if (ev.kind === "status") {
            const s = ev.status.toUpperCase();
            if (s === "FINISHED") {
              streamTerminal = true;
              streamSuccess = true;
            } else if (s === "ERROR" || s === "FAILED" || s === "CANCELLED") {
              streamTerminal = true;
              streamSuccess = false;
            }
            return;
          }
          if (ev.kind === "turn_end") {
            streamTerminal = true;
          }
        };

        try {
          for await (const ev of streamRun(cursorAgentId, runId, AbortSignal.timeout(STREAM_WAIT_MS))) {
            handleEvent(ev);
            if (streamTerminal && streamSuccess) break;
          }
        } catch (e) {
          console.warn("[ai-fast] stream ended", e instanceof Error ? e.message : e);
        }

        flushAnswer(true);

        const pollUntil = started + STREAM_WAIT_MS;
        let run = await getRun(cursorAgentId, runId).catch(() => ({
          status: "unknown",
          result: undefined as string | undefined,
        }));

        while (!isTerminalRunStatus(run.status) && Date.now() < pollUntil) {
          await sleep(POLL_MS);
          run = await getRun(cursorAgentId, runId);
        }

        const latencyMs = Date.now() - started;
        const answer =
          (isSuccessRunStatus(run.status) && run.result?.trim()) || answerSoFar.trim() || "";
        // A client disconnect does not stop the analyst: finish and save, so a reload shows the answer.
        const failed =
          (!isSuccessRunStatus(run.status) && !answer) ||
          (isTerminalRunStatus(run.status) && !isSuccessRunStatus(run.status) && !answer);

        const blocks: UiBlock[] = answer ? [{ kind: "markdown", text: answer }] : [];

        if (failed) {
          await touchAgent(opts.ctx, dbAgentId, { status: "idle" }).catch(() => undefined);
          const message = "The analyst could not finish this message. Try again in a moment.";
          await finishAssistantMessage(opts.ctx, assistantId, {
            status: "failed",
            error: message,
          });
          emit({ type: "error", message });
          return;
        }

        await touchAgent(opts.ctx, dbAgentId, {
          status: "idle",
          summary: answer.slice(0, 200),
        });
        await finishAssistantMessage(opts.ctx, assistantId, {
          status: "completed",
          blocks,
          actions: [],
          model: "mf-fast",
          latency_ms: latencyMs,
          first_token_ms: firstAnswerMs,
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
          actions: [],
          steps: [...steps],
          expectedSeconds: 30,
        };

        const metrics = {
          runningMs: runningMs ?? "",
          firstAnswerMs: firstAnswerMs ?? "",
          totalMs: latencyMs,
        };
        emit({ type: "done", at: new Date().toISOString(), final, metrics });
        console.info("[ai-fast]", JSON.stringify({ threadId: opts.threadId, ...metrics }));
      } catch (e) {
        const aborted = opts.signal.aborted;
        const message = aborted ? "Stopped." : "The analyst could not finish this message.";
        if (!aborted) console.error("[ai-fast] failed", e instanceof Error ? e.message : e);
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
          // already closed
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