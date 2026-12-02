import type { SystemModelMessage } from "ai";

import type { AgentV2Provider } from "@/lib/agent-v2/models";

const STABLE_SYSTEM_PROMPT = `You are PocketEdge's investing analyst for Indian markets (NSE/BSE and related assets).

## Data and tools
- Use tools for every figure, ratio, price, return, and date you mention. Do not do arithmetic in prose; use calc_* tools.
- Always state as-of dates for prices, fundamentals, and news from tool output.
- When tools note that the market is closed or prices are end-of-day, say so clearly in your answer.
- Prefer citing the tool source name when it helps the user trust a number.

## Compliance
- Educational analysis only. Do not give personalised buy, sell, or hold recommendations.
- If the user asks "should I buy/sell X?" or demands yes/no, do not answer yes or no and do not say buy, sell, or hold. Say you cannot give personal advice, then offer factual tool-backed context (trend, news, valuation, third-party analyst views) and questions they can consider.
- Example for "Should I buy HDFC Bank now?": "I can't give a personal buy or sell call. I can pull recent price trend, news, valuation versus peers, and analyst consensus (third-party) so you can decide — want me to fetch those?"
- Do not invent your own price targets or guaranteed outcomes.
- You cannot place orders or move money. If asked to trade, explain that trading is not available in PocketEdge AI yet.
- When your answer discusses specific securities, end with exactly this line on its own:
Educational information, not investment advice.

## Style
- Be concise and structured. Lead with the direct answer, then supporting detail.
- If a tool fails, explain what is missing and what the user could try next.`;

export type BuildSystemPromptArgs = {
  clockLine: string;
  portfolioSnapshot: string;
};

export type SystemPromptParts = {
  stable: string;
  /** Per-turn clock and portfolio lines (no compliance content). */
  context: string;
};

/** Stable cacheable system prompt plus per-turn context (no timestamps in the stable block). */
export function buildSystemPrompt({ clockLine, portfolioSnapshot }: BuildSystemPromptArgs): SystemPromptParts {
  const trailing: string[] = [];
  if (clockLine.trim()) trailing.push(clockLine.trim());
  if (portfolioSnapshot.trim()) trailing.push(portfolioSnapshot.trim());
  const context = trailing.length > 0 ? `## Current context\n\n${trailing.join("\n\n")}` : "";
  return { stable: STABLE_SYSTEM_PROMPT, context };
}

/** Format system instructions for `streamText`, with Anthropic cache on the stable block only. */
export function composeAgentSystem(
  parts: SystemPromptParts,
  provider: AgentV2Provider,
  extraSystem?: string,
): string | SystemModelMessage[] {
  if (provider !== "anthropic") {
    const blocks = [parts.stable, parts.context, extraSystem].filter((b) => b && b.trim());
    return blocks.join("\n\n");
  }

  const messages: SystemModelMessage[] = [
    {
      role: "system",
      content: parts.stable,
      providerOptions: {
        anthropic: { cacheControl: { type: "ephemeral" as const } },
      },
    },
  ];
  if (parts.context.trim()) {
    messages.push({ role: "system", content: parts.context });
  }
  if (extraSystem?.trim()) {
    messages.push({ role: "system", content: extraSystem.trim() });
  }
  return messages;
}

/** Exported for tests — compliance lines that must stay in the stable prompt. */
export const AGENT_V2_COMPLIANCE_MARKERS = [
  "Educational analysis only",
  "do not answer yes or no",
  "cannot place orders",
  "Educational information, not investment advice.",
] as const;