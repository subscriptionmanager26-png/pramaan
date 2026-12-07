/**
 * Shared contracts for the PocketEdge agent (v2).
 *
 * Every tool is read-only, scoped to the signed-in user through `ToolContext`,
 * and returns a `ToolResult` that carries an as-of timestamp and a source so the
 * number checker and the market clock can work on any tool's output.
 *
 * Tools are defined once here and adapted to the AI SDK (chat route) and to MCP
 * (the `pocketedge-data` server) by thin adapters. Never trust a user id that
 * arrives in tool input: always use `ctx.userId`.
 */
import type { z } from "zod";

export type ToolContext = {
  /** Supabase auth user id of the signed-in PocketEdge user. */
  userId: string;
  /** That user's Supabase access token; used for RLS-scoped reads. */
  accessToken: string;
  /** Request time. Tools must use this, not `new Date()`, so tests are deterministic. */
  now: Date;
};

export type ToolSource = {
  /** Short source name, e.g. "pocketedge.social_market_assets" or "india-market-news.mn_news_items". */
  name: string;
  detail?: string;
};

export type ToolOk<T> = {
  ok: true;
  data: T;
  /** ISO timestamp of when the underlying data was true (price sync time, article time). null if timeless. */
  asOf: string | null;
  source: ToolSource;
  /** Optional caveat for the model, e.g. "prices are end-of-day; market is closed". */
  note?: string;
};

export type ToolErr = {
  ok: false;
  /** Plain-language reason the model can relay. Never include secrets or stack traces. */
  error: string;
  retryable?: boolean;
};

export type ToolResult<T = unknown> = ToolOk<T> | ToolErr;

export type AgentTool<I extends z.ZodType = z.ZodType, O = unknown> = {
  /** snake_case, unique across the registry. */
  name: string;
  /** What it returns and when to use it, written for the model. */
  description: string;
  input: I;
  execute: (input: z.infer<I>, ctx: ToolContext) => Promise<ToolResult<O>>;
};

export function defineTool<I extends z.ZodType, O>(tool: AgentTool<I, O>): AgentTool<I, O> {
  return tool;
}

export function ok<T>(data: T, asOf: string | null, source: ToolSource, note?: string): ToolOk<T> {
  return note ? { ok: true, data, asOf, source, note } : { ok: true, data, asOf, source };
}

export function fail(error: string, retryable = false): ToolErr {
  return { ok: false, error, retryable };
}

/** Hard cap on rows any tool may return to the model. */
export const MAX_ROWS = 200;
