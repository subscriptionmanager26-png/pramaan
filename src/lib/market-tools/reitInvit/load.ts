import snapshot from "@/data/reit-invit-snapshot.json";
import {
  lastYearYieldPct,
  rollingOneYearPriceReturns,
  type PricePoint,
} from "./metrics";
import {
  fetchDistributions,
  fetchLatestBhavcopy,
  fetchTrustQuote,
  istToday,
  mapPool,
  type ListedTrust,
} from "./nse";
import type { ReitInvitRow, ReitInvitTrackerPayload } from "./types";

type SnapshotFile = {
  builtAt: string;
  asOfDate: string;
  historyWeeks: number;
  universe: Array<{
    symbol: string;
    series: "RR" | "IV";
    kind: "reit" | "invit";
    close: number;
    asOfDate: string;
  }>;
  history: Record<string, PricePoint[]>;
};

const SNAPSHOT = snapshot as SnapshotFile;

function mergeHistory(base: PricePoint[], extra: PricePoint | null): PricePoint[] {
  const byDate = new Map<string, number>();
  for (const point of base) byDate.set(point.date, point.close);
  if (extra) byDate.set(extra.date, extra.close);
  return [...byDate.entries()]
    .map(([date, close]) => ({ date, close }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export async function loadReitInvitTracker(): Promise<ReitInvitTrackerPayload> {
  const today = istToday();
  let liveTrusts: ListedTrust[] = [];
  let asOfDate = SNAPSHOT.asOfDate || today;
  let note: string | null = null;

  try {
    const latest = await fetchLatestBhavcopy(today);
    liveTrusts = latest.trusts;
    asOfDate = latest.asOfDate;
  } catch {
    liveTrusts = SNAPSHOT.universe.map((row) => ({
      symbol: row.symbol,
      series: row.series,
      kind: row.kind,
      name: row.symbol,
      close: row.close,
      last: row.close,
      asOfDate: row.asOfDate,
    }));
    note = "Live NSE bhavcopy was unavailable. Showing the last saved closes.";
  }

  const universe = liveTrusts.length
    ? liveTrusts
    : SNAPSHOT.universe.map((row) => ({
        symbol: row.symbol,
        series: row.series,
        kind: row.kind,
        name: row.symbol,
        close: row.close,
        last: row.close,
        asOfDate: row.asOfDate,
      }));

  const fromIso = addDaysIso(asOfDate, -365 * 3 - 14);

  const items = await mapPool(universe, 6, async (trust) => {
    let name = trust.name;
    let price = trust.last ?? trust.close;
    try {
      const quote = await fetchTrustQuote(trust.symbol, trust.series);
      if (quote.name) name = quote.name;
      price = quote.last ?? quote.close ?? price;
    } catch {
      // Keep the bhavcopy close when the quote endpoint is unavailable.
    }

    let distributionsPaid = { name: null as string | null, distributions: [] as Awaited<
      ReturnType<typeof fetchDistributions>
    >["distributions"] };
    try {
      distributionsPaid = await fetchDistributions(trust.symbol, fromIso, today);
      if (distributionsPaid.name) name = distributionsPaid.name;
    } catch {
      // Yield stays blank if corporate actions cannot be loaded.
    }

    const history = mergeHistory(
      SNAPSHOT.history[trust.symbol] || [],
      trust.close != null && trust.asOfDate
        ? { date: trust.asOfDate, close: trust.close }
        : null,
    );
    const yieldStats = lastYearYieldPct(distributionsPaid.distributions, price, asOfDate);
    const rolling = rollingOneYearPriceReturns(history, asOfDate);

    const row: ReitInvitRow = {
      symbol: trust.symbol,
      name,
      kind: trust.kind,
      series: trust.series,
      price,
      asOfDate: trust.asOfDate || asOfDate,
      paidLast12m: yieldStats.paidLast12m,
      payoutCount: yieldStats.payoutCount,
      yieldPct: yieldStats.yieldPct,
      rolling,
    };
    return row;
  });

  items.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "reit" ? -1 : 1;
    return a.symbol.localeCompare(b.symbol);
  });

  return {
    asOfDate,
    fetchedAt: new Date().toISOString(),
    source: "nse",
    historyWeeks: SNAPSHOT.historyWeeks,
    items,
    note,
  };
}
