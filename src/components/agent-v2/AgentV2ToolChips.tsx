"use client";

import type { UIMessage } from "ai";
import { isToolUIPart } from "ai";

import { formatToolChipLabel, isRunningToolPart } from "@/components/agent-v2/tool-labels";

export function AgentV2ToolChips({ message }: { message: UIMessage }) {
  const toolParts = message.parts.filter((part) => isToolUIPart(part));
  if (!toolParts.length) return null;

  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Data lookups">
      {toolParts.map((part) => {
        const running = isRunningToolPart(part);
        const label = formatToolChipLabel(part);
        return (
          <li key={part.toolCallId}>
            <span
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] leading-snug ${
                running
                  ? "border-line bg-paper-2 text-ink-3"
                  : "border-line/80 bg-white text-ink-3"
              }`}
            >
              {running ? (
                <span
                  className="size-2 shrink-0 animate-spin rounded-full border border-line border-t-accent"
                  aria-hidden
                />
              ) : (
                <span className="text-accent" aria-hidden>
                  ✓
                </span>
              )}
              <span className="truncate">{label}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}