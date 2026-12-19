import type { UiBlock } from "@/lib/agent/types";
import type { ToolContext } from "@/lib/agent-v2/types";
import {
  finishTask,
  getTask,
  getUserAgent,
  insertAgent,
  insertTask,
  isAgentStale,
  runningTaskCount,
  runningTasksForAssistant,
  runningTasksForThread,
  touchAgent,
  type AgentTaskRow,
} from "@/lib/ai-direct/agents-store";
import {
  createCloudAgent,
  createCloudRun,
  cursorConfigured,
  getCloudRun,
  getLatestRunId,
  isSuccessRunStatus,
  isTerminalRunStatus,
  safeErrorText,
} from "@/lib/ai-direct/cursor";
import { getSpecialist } from "@/lib/ai-direct/specialists";
import { getAssistantRow, updateAssistantRow } from "@/lib/ai-direct/store";

const TASK_TIMEOUT_MS = 30 * 60 * 1000;

function specialistPrompt(instructions: string, task: string): string {
  return `${instructions}\n\n## Task\n${task}`;
}

export async function startSpecialistTask(
  ctx: ToolContext,
  opts: {
    kind: string;
    task: string;
    agentId?: string;
    threadId: string;
    assistantMessageId: string;
  },
): Promise<{
  taskId: string;
  agentId: string;
  specialistName: string;
  typicalMinutes: string;
}> {
  if (!cursorConfigured()) throw new Error("Specialist agents are not configured on this server.");
  const specialist = getSpecialist(opts.kind);
  if (!specialist) throw new Error(`Unknown specialist kind: ${opts.kind}`);
  const task = opts.task.trim();
  if (task.length < 10 || task.length > 8000) {
    throw new Error("Task must be between 10 and 8000 characters.");
  }
  const running = await runningTaskCount(ctx);
  if (running >= 2) {
    throw new Error("Two specialist tasks are already running; wait for one to finish");
  }

  const promptText = specialistPrompt(specialist.instructions, task);
  let dbAgentId = opts.agentId;
  let cursorAgentId: string | undefined;
  let cursorRunId: string | undefined;

  if (dbAgentId) {
    const agent = await getUserAgent(ctx, dbAgentId);
    if (!agent || agent.kind !== specialist.kind) {
      throw new Error("That agent id is not available for this specialist.");
    }
    if (agent.status === "running") {
      throw new Error("That agent is already running a task.");
    }
    if (isAgentStale(agent)) {
      await touchAgent(ctx, dbAgentId, { status: "expired" });
      dbAgentId = undefined;
    } else {
      cursorAgentId = agent.cursor_agent_id;
      const run = await createCloudRun(cursorAgentId, promptText);
      if (run.status === 404) {
        await touchAgent(ctx, dbAgentId, { status: "expired" });
        dbAgentId = undefined;
        cursorAgentId = undefined;
      } else if (run.status === 409) {
        throw new Error("that agent is busy");
      } else if (run.runId) {
        cursorRunId = run.runId;
      } else {
        throw new Error("Could not start a run on that agent.");
      }
    }
  }

  if (!dbAgentId || !cursorAgentId) {
    const created = await createCloudAgent({ promptText, repo: specialist.repo });
    cursorAgentId = created.agentId;
    cursorRunId = created.runId ?? (await getLatestRunId(created.agentId));
    dbAgentId = await insertAgent(ctx, {
      kind: specialist.kind,
      cursorAgentId,
      title: task.slice(0, 80),
    });
  }

  await touchAgent(ctx, dbAgentId, { status: "running" });
  const taskId = await insertTask(ctx, {
    agentId: dbAgentId,
    threadId: opts.threadId,
    assistantMessageId: opts.assistantMessageId,
    cursorRunId,
    task,
  });

  return {
    taskId,
    agentId: dbAgentId,
    specialistName: specialist.name,
    typicalMinutes: specialist.typicalMinutes,
  };
}

type Settled = { done: boolean; ok?: boolean; result?: string };

/**
 * Checks one task with Cursor and, if it finished, records the outcome and appends it to the chat message.
 * Safe to call from several places at once: only the caller that flips the task out of `running` delivers.
 */
export async function settleAndDeliver(ctx: ToolContext, taskRow: AgentTaskRow): Promise<Settled> {
  if (taskRow.status !== "running") {
    return { done: true, ok: taskRow.status === "completed", result: taskRow.result ?? taskRow.error ?? undefined };
  }
  const agent = await getUserAgent(ctx, taskRow.agent_id);
  const specialistName = getSpecialist(agent?.kind ?? "")?.name ?? "Specialist";
  const cursorAgentId = taskRow.cursor_agent_id ?? agent?.cursor_agent_id;

  let outcome: { ok: boolean; result?: string; error?: string } | undefined;
  if (Date.now() - new Date(taskRow.created_at).getTime() > TASK_TIMEOUT_MS) {
    outcome = { ok: false, error: "timed out" };
  } else {
    let runId = taskRow.cursor_run_id ?? undefined;
    if (!runId && cursorAgentId) runId = await getLatestRunId(cursorAgentId);
    if (!cursorAgentId || !runId) return { done: false };
    try {
      const run = await getCloudRun(cursorAgentId, runId);
      if (!isTerminalRunStatus(run.status)) return { done: false };
      outcome = isSuccessRunStatus(run.status)
        ? { ok: true, result: (run.result?.trim() || "The specialist finished without a reply.").slice(0, 60_000) }
        : { ok: false, error: `Specialist run ended with status ${run.status}` };
    } catch (e) {
      console.warn(
        "[ai-direct] specialist status check failed",
        JSON.stringify({ taskId: taskRow.id, error: safeErrorText(e) }),
      );
      return { done: false }; // network blip: try again on the next check
    }
  }

  if (!outcome.ok) {
    console.warn("[ai-direct] specialist task failed", JSON.stringify({ taskId: taskRow.id, error: outcome.error }));
  } else {
    console.info(
      "[ai-direct] specialist task completed",
      JSON.stringify({ taskId: taskRow.id, secs: Math.round((Date.now() - new Date(taskRow.created_at).getTime()) / 1000) }),
    );
  }
  const transitioned = await finishTask(ctx, taskRow.id, {
    status: outcome.ok ? "completed" : "failed",
    result: outcome.result,
    error: outcome.error,
  });
  if (!transitioned) {
    const latest = await getTask(ctx, taskRow.id);
    return { done: true, ok: latest?.status === "completed", result: latest?.result ?? latest?.error ?? undefined };
  }
  await touchAgent(ctx, taskRow.agent_id, {
    status: "idle",
    ...(outcome.ok ? { summary: `${taskRow.task.slice(0, 600)} → ${(outcome.result ?? "").slice(0, 600)}` } : {}),
  });
  await appendSpecialistResult(ctx, taskRow.assistant_message_id, {
    specialistName,
    result: outcome.result,
    error: !outcome.ok,
  });
  return { done: true, ok: outcome.ok, result: outcome.result ?? outcome.error };
}

async function appendSpecialistResult(
  ctx: ToolContext,
  assistantMessageId: string,
  opts: { specialistName: string; result?: string; error?: boolean },
) {
  const row = await getAssistantRow(ctx, assistantMessageId);
  if (!row) return;

  const blocks: UiBlock[] = [...(row.blocks ?? [])];
  const body = opts.error
    ? `The ${opts.specialistName} couldn't finish this one. Ask me to try again.`
    : opts.result ?? "";
  const appendix = `**From the ${opts.specialistName}**\n\n${body}`;
  blocks.push({ kind: "markdown", text: appendix });

  const priorText = row.text?.trim() ?? "";
  const text = [priorText, appendix].filter(Boolean).join("\n\n").slice(0, 60_000);

  const stillRunning = (await runningTasksForAssistant(ctx, assistantMessageId)) > 0;
  await updateAssistantRow(ctx, assistantMessageId, { blocks, text, status: stillRunning ? "working" : "completed" });
}

/** Settles every running task of a thread (at most 5). Called when the chat history is loaded. */
export async function settleThread(ctx: ToolContext, threadId: string) {
  const tasks = await runningTasksForThread(ctx, threadId);
  for (const task of tasks) {
    await settleAndDeliver(ctx, task).catch((e) =>
      console.warn("[ai-direct] settle failed", e instanceof Error ? e.message : e),
    );
  }
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}