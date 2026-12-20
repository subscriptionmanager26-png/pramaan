import type { AgentMessage } from "@/lib/agent/types";
import type { AgentStreamEvent } from "@/lib/agent/sse";

function mergeSteps(steps: string[], label: string | undefined) {
  if (!label) return steps;
  const next = [...steps];
  if (next[next.length - 1] !== label) next.push(label);
  return next.slice(-12);
}

/** Apply one SSE payload to the in-flight assistant message (live streaming UI). */
export function applyStreamEvent(message: AgentMessage, event: AgentStreamEvent): AgentMessage {
  switch (event.type) {
    case "status":
      return {
        ...message,
        status: "working",
        steps: mergeSteps(message.steps ?? [], event.label),
        stepDetail: event.detail !== undefined ? event.detail : message.stepDetail,
        expectedSeconds: event.expectedSeconds ?? message.expectedSeconds,
      };
    case "block":
      if (!event.block) return message;
      const blocks = [...(message.blocks ?? [])];
      const last = blocks[blocks.length - 1];
      if (
        event.block.kind === "markdown" &&
        last &&
        last.kind === "markdown" &&
        typeof last.text === "string" &&
        "text" in event.block
      ) {
        blocks[blocks.length - 1] = event.block;
      } else {
        blocks.push(event.block);
      }
      return {
        ...message,
        status: "working",
        blocks,
      };
    case "action_required":
      if (!event.action) return message;
      return {
        ...message,
        status: "working",
        actions: [...message.actions, event.action],
      };
    case "error":
      return {
        ...message,
        status: "failed",
        error: event.message || "The agent could not finish this message.",
        completedAt: event.at ?? new Date().toISOString(),
        stepDetail: undefined,
      };
    case "done":
      return event.final
        ? { ...event.final, stepDetail: undefined }
        : {
            ...message,
            status: "completed",
            completedAt: event.at ?? new Date().toISOString(),
            stepDetail: undefined,
          };
    default:
      return message;
  }
}
