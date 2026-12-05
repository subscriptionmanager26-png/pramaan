import { tool, type ToolSet } from "ai";

import type { AgentTool, ToolContext, ToolResult } from "@/lib/agent-v2/types";
import { fail } from "@/lib/agent-v2/types";

export type ToolResultRecorder = (result: ToolResult) => void;

/** Adapt PocketEdge AgentTools to an AI SDK ToolSet for streamText / generateText. */
export function toAiSdkTools(
  tools: AgentTool[],
  ctx: ToolContext,
  onResult: ToolResultRecorder,
): ToolSet {
  const set: ToolSet = {};

  for (const agentTool of tools) {
    set[agentTool.name] = tool({
      description: agentTool.description,
      inputSchema: agentTool.input,
      execute: async (rawInput) => {
        try {
          const parsed = agentTool.input.safeParse(rawInput);
          if (!parsed.success) {
            const summary = parsed.error.issues
              .slice(0, 3)
              .map((issue) => {
                const path = issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)";
                return `${path}: ${issue.message}`;
              })
              .join("; ");
            const result = fail(`Invalid tool input: ${summary}`);
            onResult(result);
            return result;
          }
          const result = await agentTool.execute(parsed.data, ctx);
          onResult(result);
          return result;
        } catch {
          const result = fail("Tool failed.");
          onResult(result);
          return result;
        }
      },
    });
  }

  return set;
}