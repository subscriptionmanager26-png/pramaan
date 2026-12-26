import type { RollingReturnStats } from "./metrics";
import type { TrustKind } from "./nse";

export type ReitInvitRow = {
  symbol: string;
  name: string;
  kind: TrustKind;
  series: "RR" | "IV";
  asOfDate: string | null;
  yieldPct: number | null;
  rolling: RollingReturnStats;
  volatilityPct: number | null;
  maxDrawdownPct: number | null;
};

export type ReitInvitTrackerPayload = {
  asOfDate: string | null;
  fetchedAt: string;
  source: "nse";
  historyWeeks: number;
  items: ReitInvitRow[];
  note: string | null;
};
