import { calcTools } from "@/lib/agent-v2/tools/calc";
import { marketTools } from "@/lib/agent-v2/tools/market";
import { newsTools } from "@/lib/agent-v2/tools/news";
import { portfolioTools } from "@/lib/agent-v2/tools/portfolio";
import { clockTools } from "@/lib/agent-v2/clock";
import type { AgentTool } from "@/lib/agent-v2/types";

/** Every tool the agent may call. Read-only, user-scoped through ToolContext. */
export function allTools(): AgentTool[] {
  const tools = [...marketTools, ...portfolioTools, ...newsTools, ...calcTools, ...clockTools];
  const seen = new Set<string>();
  for (const t of tools) {
    if (seen.has(t.name)) throw new Error(`duplicate agent tool name: ${t.name}`);
    seen.add(t.name);
  }
  return tools;
}
