import type { AgentMessage, UiBlock } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";
import {
  countRecentRunningMfFastAgents,
  findMfFastAgentForUser,
  getUserAgent,
  insertAgent,
  isUserAgentRotationDue,
  touchAgent,
  type UserAgentRow,
} from "@/lib/ai-direct/agents-store";
import { isSuccessRunStatus, isTerminalRunStatus } from "@/lib/ai-direct/cursor";
import {
  finishAssistantMessage,
  getThreadTitle,
  insertAssistantMessage,
  insertUserMessage,
  upsertThread,
} from "@/lib/ai-direct/store";
import type { ToolContext } from "@/lib/agent-v2/types";
import type { PocketedgeUser } from "@/lib/pocketedge/session";
import { makeDataToken } from "@/lib/ai-fast/data-token";
import { buildTurnPrompt } from "@/lib/ai-fast/guide";
import {
  archiveAgent,
  createFastAgent,
  createFollowupRun,
  getRun,
  streamRun,
  unarchiveAgent,
  type FastStreamEvent,
} from "@/lib/ai-fast/cursor-fast";
import { firstSentence, thinkingPreview, toolLabel } from "@/lib/ai-fast/progress";
import { r2Configured } from "@/lib/ai-fast/r2";
import { MF_HELPER_FAST_AGENT_TITLE, MF_USER_FAST_AGENT_TITLE } from "@/lib/ai-fast/thread";

const TEXT_EMIT_MS = 250;
const THINKING_EMIT_MS = 700;
const POLL_MS = 2_000;
const STREAM_WAIT_MS = 240_000;
const BUSY_WINDOW_MS = 5 * 60 * 1000;
const ROTATION_POLL_MS = 2_000;
const ROTATION_MAX_MS = 60_000;
const ARCHIVE_WAIT_MS = 45_000;
const ARCHIVING_WAIT_MS = 60_000;

const ROTATION_SUMMARY_PROMPT =
  "In at most 10 bullets, summarise what you know about this user (goals, risk appetite, funds they hold or asked about, preferences). No fund figures.";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sseFrame(event: AgentStreamEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

function fastDataOrigin(): string {
  const raw = process.env.AI_FAST_DATA_ORIGIN?.trim();
  return (raw ? raw.replace(/\/$/, "") : null) || "https://www.pocketedge.in";
}

function buildDataUrl(): string | undefined {
  if (!r2Configured()) return undefined;
  return `${fastDataOrigin()}/api/agent-data/${makeDataToken(900)}`;
}

async function retireAgent(ctx: ToolContext, row: Pick<UserAgentRow, "id" | "cursor_agent_id">) {
  await touchAgent(ctx, row.id, { status: "expired" });
  await archiveAgent(row.cursor_agent_id).catch(() => undefined);
}

/** Archive and report whether Cursor confirmed it within the wait. */
async function awaitArchive(agentId: string): Promise<boolean> {
  const archivePromise = archiveAgent(agentId).then(
    () => true,
    () => false,
  );
  return Promise.race([archivePromise, sleep(ARCHIVE_WAIT_MS).then(() => false)]);
}

/**
 * A previous answer may still be archiving the agent. Wait for it (bounded) so a late archive
 * call cannot land on top of this question's unarchive + run.
 */
async function waitWhileArchiving(ctx: ToolContext, row: UserAgentRow | null): Promise<UserAgentRow | null> {
  let current = row;
  while (
    current &&
    current.status === "archiving" &&
    Date.now() - agentLastUsedMs(current) < ARCHIVING_WAIT_MS
  ) {
    await sleep(1_000);
    current = await getUserAgent(ctx, current.id);
  }
  return current;
}

function isAgentBusyError(e: unknown): boolean {
  return e instanceof Error && /busy/i.test(e.message);
}

function agentLastUsedMs(row: Pick<UserAgentRow, "last_used_at">): number {
  const ts = new Date(row.last_used_at).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function isMainAgentBusy(row: UserAgentRow, now = Date.now()): boolean {
  return row.status === "running" && now - agentLastUsedMs(row) < BUSY_WINDOW_MS;
}

async function extractUserSummaryViaCursor(
  cursorAgentId: string,
): Promise<string | undefined> {
  const deadline = Date.now() + ROTATION_MAX_MS;
  try {
    await unarchiveAgent(cursorAgentId);
    const runId = await createFollowupRun(cursorAgentId, ROTATION_SUMMARY_PROMPT);
    let run = await getRun(cursorAgentId, runId);
    while (!isTerminalRunStatus(run.status) && Date.now() < deadline) {
      await sleep(ROTATION_POLL_MS);
      run = await getRun(cursorAgentId, runId);
    }
    if (isSuccessRunStatus(run.status) && run.result?.trim()) {
      return run.result.trim().slice(0, 2000);
    }
  } catch (e) {
    console.warn("[ai-fast] rotation summary failed", e instanceof Error ? e.message : e);
  }
  return undefined;
}

type AgentPlan = {
  dbAgentId: string;
  cursorAgentId: string;
  runId: string;
  isHelper: boolean;
  archiveWhenDone: boolean;
};

export function runFastMfChat(opts: {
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
          closed = true;
        }
      };

      let assistantId = "";
      const steps: string[] = [];
      let currentLabel = "";
      let runningMs: number | null = null;
      let firstAnswerMs: number | null = null;
      let plan: AgentPlan | null = null;

      const pushStep = (label: string) => {
        currentLabel = label;
        if (steps[steps.length - 1] !== label) steps.push(label);
      };

      try {
        const runningCount = await countRecentRunningMfFastAgents(opts.ctx);
        if (runningCount >= 3) {
          const message = "You have a few questions running already — wait for one to finish.";
          emit({ type: "error", message });
          return;
        }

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

        const conversationTitle = await getThreadTitle(opts.ctx, opts.threadId);
        const dataUrl = buildDataUrl();

        pushStep("Starting the analyst…");
        emit({
          type: "status",
          label: currentLabel,
          messageId: userMsg.id,
          expectedSeconds: 30,
        });

        const mainRow = await waitWhileArchiving(opts.ctx, await findMfFastAgentForUser(opts.ctx));
        const userSummary = mainRow?.summary?.trim() || undefined;
        let isNewAgent = !mainRow;
        let isHelper = false;

        const promptCommon = {
          question: opts.text,
          conversationTitle,
          dataUrl,
        };

        const startHelper = async (): Promise<AgentPlan> => {
          isHelper = true;
          isNewAgent = true;
          pushStep("Starting a second analyst (your main one is busy)…");
          emit({ type: "status", label: currentLabel });
          const created = await createFastAgent(
            buildTurnPrompt({ isNewAgent: true, ...promptCommon, userSummary }),
          );
          const dbAgentId = await insertAgent(opts.ctx, {
            kind: "mf_fast",
            cursorAgentId: created.agentId,
            title: MF_HELPER_FAST_AGENT_TITLE,
          });
          return {
            dbAgentId,
            cursorAgentId: created.agentId,
            runId: created.runId,
            isHelper: true,
            archiveWhenDone: true,
          };
        };

        if (mainRow && isMainAgentBusy(mainRow)) {
          plan = await startHelper();
        } else if (mainRow && isUserAgentRotationDue(mainRow, opts.ctx.now)) {
          pushStep("Refreshing your analyst…");
          emit({ type: "status", label: currentLabel });

          const freshSummary =
            (await extractUserSummaryViaCursor(mainRow.cursor_agent_id)) || userSummary;
          await retireAgent(opts.ctx, mainRow);

          const prompt = buildTurnPrompt({
            isNewAgent: true,
            ...promptCommon,
            userSummary: freshSummary,
          });
          const created = await createFastAgent(prompt);
          const dbAgentId = await insertAgent(opts.ctx, {
            kind: "mf_fast",
            cursorAgentId: created.agentId,
            title: MF_USER_FAST_AGENT_TITLE,
          });
          if (freshSummary) {
            await touchAgent(opts.ctx, dbAgentId, { summary: freshSummary });
          }
          plan = {
            dbAgentId,
            cursorAgentId: created.agentId,
            runId: created.runId,
            isHelper: false,
            archiveWhenDone: true,
          };
        } else if (mainRow) {
          const followupPrompt = buildTurnPrompt({
            isNewAgent: false,
            ...promptCommon,
          });
          try {
            await unarchiveAgent(mainRow.cursor_agent_id);
            const runId = await createFollowupRun(mainRow.cursor_agent_id, followupPrompt);
            plan = {
              dbAgentId: mainRow.id,
              cursorAgentId: mainRow.cursor_agent_id,
              runId,
              isHelper: false,
              archiveWhenDone: true,
            };
          } catch (e) {
            if (isAgentBusyError(e)) {
              plan = await startHelper();
            }
          }
          if (!plan) {
            await retireAgent(opts.ctx, mainRow);
            isNewAgent = true;
            const prompt = buildTurnPrompt({
              isNewAgent: true,
              ...promptCommon,
              userSummary,
            });
            const created = await createFastAgent(prompt);
            const dbAgentId = await insertAgent(opts.ctx, {
              kind: "mf_fast",
              cursorAgentId: created.agentId,
              title: MF_USER_FAST_AGENT_TITLE,
            });
            if (userSummary) {
              await touchAgent(opts.ctx, dbAgentId, { summary: userSummary });
            }
            plan = {
              dbAgentId,
              cursorAgentId: created.agentId,
              runId: created.runId,
              isHelper: false,
              archiveWhenDone: true,
            };
          }
        } else {
          const prompt = buildTurnPrompt({
            isNewAgent: true,
            ...promptCommon,
          });
          const created = await createFastAgent(prompt);
          const dbAgentId = await insertAgent(opts.ctx, {
            kind: "mf_fast",
            cursorAgentId: created.agentId,
            title: MF_USER_FAST_AGENT_TITLE,
          });
          plan = {
            dbAgentId,
            cursorAgentId: created.agentId,
            runId: created.runId,
            isHelper: false,
            archiveWhenDone: true,
          };
        }

        if (!plan) throw new Error("No agent plan");

        const { dbAgentId, cursorAgentId, runId } = plan;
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
        const failed =
          (!isSuccessRunStatus(run.status) && !answer) ||
          (isTerminalRunStatus(run.status) && !isSuccessRunStatus(run.status) && !answer);

        const blocks: UiBlock[] = answer ? [{ kind: "markdown", text: answer }] : [];

        if (failed) {
          const message = "The analyst could not finish this message. Try again in a moment.";
          await finishAssistantMessage(opts.ctx, assistantId, {
            status: "failed",
            error: message,
          });
          emit({ type: "error", message });
          return;
        }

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
        console.info(
          "[ai-fast]",
          JSON.stringify({ threadId: opts.threadId, helper: isHelper, newAgent: isNewAgent, ...metrics }),
        );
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
        // After the answer is out: archive so idle agents never count toward the Cursor cap.
        // Main agent goes running -> archiving -> idle; a new question waits while it is archiving.
        if (plan?.archiveWhenDone) {
          const done = plan;
          if (done.isHelper) {
            await touchAgent(opts.ctx, done.dbAgentId, { status: "expired" }).catch(() => undefined);
            await awaitArchive(done.cursorAgentId);
          } else {
            await touchAgent(opts.ctx, done.dbAgentId, { status: "archiving" }).catch(() => undefined);
            const archived = await awaitArchive(done.cursorAgentId);
            if (!archived) console.warn("[ai-fast] archive not confirmed", done.cursorAgentId);
            await touchAgent(opts.ctx, done.dbAgentId, { status: "idle" }).catch(() => undefined);
          }
        }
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