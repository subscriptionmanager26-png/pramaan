import snapshot from "@/data/reit-invit-snapshot.json";
import {
  annualisedMonthlyVolatilityPct,
  lastYearYieldPct,
  maxDrawdownPct,
  rollingOneYearPriceReturns,
  type Distribution,
  type PricePoint,
} from "./metrics";
import type { ReitInvitRow, ReitInvitTrackerPayload } from "./types";

type SnapshotTrust = {
  symbol: string;
  series: "RR" | "IV";
  kind: "reit" | "invit";
  name?: string;
  close: number;
  asOfDate: string;
  distributions?: Distribution[];
};

type SnapshotFile = {
  builtAt: string;
  asOfDate: string;
  historyWeeks: number;
  universe: SnapshotTrust[];
  history: Record<string, PricePoint[]>;
};

const SNAPSHOT = snapshot as SnapshotFile;

export function loadReitInvitTracker(): ReitInvitTrackerPayload {
  const asOfDate = SNAPSHOT.asOfDate;
  const items: ReitInvitRow[] = SNAPSHOT.universe.map((trust) => {
    const history = SNAPSHOT.history[trust.symbol] || [];
    const price = trust.close > 0 ? trust.close : history[history.length - 1]?.close ?? null;
    const yieldStats = lastYearYieldPct(trust.distributions || [], price, asOfDate);
    return {
      symbol: trust.symbol,
      name: trust.name?.trim() || trust.symbol,
      kind: trust.kind,
      series: trust.series,
      asOfDate: trust.asOfDate || asOfDate,
      yieldPct: yieldStats.yieldPct,
      rolling: rollingOneYearPriceReturns(history, asOfDate),
      volatilityPct: annualisedMonthlyVolatilityPct(history, asOfDate),
      maxDrawdownPct: maxDrawdownPct(history, asOfDate),
    };
  });

  items.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "reit" ? -1 : 1;
    return a.symbol.localeCompare(b.symbol);
  });

  return {
    asOfDate,
    fetchedAt: SNAPSHOT.builtAt,
    source: "nse",
    historyWeeks: SNAPSHOT.historyWeeks,
    items,
    note: null,
  };
}
