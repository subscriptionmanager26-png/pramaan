import { createAnthropic } from "@ai-sdk/anthropic";
import { createXai } from "@ai-sdk/xai";
import type { LanguageModel } from "ai";

export type AgentModelRoute = "fast" | "deep";
export type AgentV2Provider = "anthropic" | "xai";

const ANTHROPIC_DEFAULTS: Record<AgentModelRoute, string> = {
  fast: "claude-haiku-5-5",
  deep: "claude-opus-5-5",
};

/** Defaults: fast non-reasoning; deep flagship — see agent-v2 report. */
const XAI_DEFAULTS: Record<AgentModelRoute, string> = {
  fast: "grok-4-fast-non-reasoning",
  deep: "grok-4.7",
};

export function resolveAgentV2Provider(): AgentV2Provider {
  const forced = process.env.AGENT_V2_PROVIDER?.trim().toLowerCase();
  if (forced === "anthropic" || forced === "xai") return forced;
  // Grok is PocketEdge's provider; Claude is used only if no xAI key is set.
  if (process.env.XAI_API_KEY?.trim()) return "xai";
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  throw new Error(
    "Agent v2 is not configured: set XAI_API_KEY (or ANTHROPIC_API_KEY, or AGENT_V2_PROVIDER with the matching key).",
  );
}

export function modelIdForRoute(route: AgentModelRoute, provider: AgentV2Provider): string {
  const envKey = route === "fast" ? process.env.AGENT_V2_MODEL_FAST : process.env.AGENT_V2_MODEL_DEEP;
  const trimmed = envKey?.trim();
  if (trimmed) return trimmed;
  return provider === "anthropic" ? ANTHROPIC_DEFAULTS[route] : XAI_DEFAULTS[route];
}

/** Provider-scoped model instance (never plain gateway strings). */
export function getModel(route: AgentModelRoute): LanguageModel {
  const provider = resolveAgentV2Provider();
  const modelId = modelIdForRoute(route, provider);

  if (provider === "anthropic") {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new Error("AGENT_V2_PROVIDER is anthropic but ANTHROPIC_API_KEY is not set.");
    }
    return createAnthropic({ apiKey })(modelId);
  }

  const apiKey = process.env.XAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("AGENT_V2_PROVIDER is xai but XAI_API_KEY is not set.");
  }
  return createXai({ apiKey })(modelId);
}

export function describeModel(route: AgentModelRoute): string {
  const provider = resolveAgentV2Provider();
  return `${provider}/${modelIdForRoute(route, provider)}`;
}