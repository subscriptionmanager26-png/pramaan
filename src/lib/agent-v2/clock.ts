import type { AgentTool } from "@/lib/agent-v2/types";

export type MarketClock = {
  /** e.g. "2026-12-02T15:42:00+05:30" */
  istNow: string;
  /** NSE cash-market session state at `now`. */
  session: "pre_open" | "open" | "closed";
  isTradingDay: boolean;
  /** Holiday name when today is an NSE holiday. */
  holiday?: string;
  /** ISO date (YYYY-MM-DD, IST) of the next trading day. */
  nextTradingDay: string;
  /** ISO date of the most recent completed trading session (for end-of-day prices). */
  lastSessionDate: string;
};

/** Owned by the market-clock task. */
export function getMarketClock(now: Date): MarketClock {
  void now;
  throw new Error("not implemented");
}

/** One-line summary injected at the top of every turn. Owned by the market-clock task. */
export function marketClockLine(now: Date): string {
  void now;
  return "";
}

export const clockTools: AgentTool[] = [];
