import type { RollingReturnStats } from "./metrics";
import type { TrustKind } from "./nse";

export type ReitInvitRow = {
  symbol: string;
  name: string;
  kind: TrustKind;
  series: "RR" | "IV";
  price: number | null;
  asOfDate: string | null;
  paidLast12m: number;
  payoutCount: number;
  yieldPct: number | null;
  rolling: RollingReturnStats;
};

export type ReitInvitTrackerPayload = {
  asOfDate: string | null;
  fetchedAt: string;
  source: "nse";
  historyWeeks: number;
  items: ReitInvitRow[];
  note: string | null;
};
