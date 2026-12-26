export type PricePoint = {
  date: string; // YYYY-MM-DD
  close: number;
};

export type Distribution = {
  exDate: string; // YYYY-MM-DD
  amount: number;
  subject: string;
};

export type RollingReturnStats = {
  latestPct: number | null;
  minPct: number | null;
  medianPct: number | null;
  maxPct: number | null;
  sampleCount: number;
  lookbackDays: number | null;
};

const MONTHS: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};

const DISTRIBUTION_AMOUNT =
  /distribution\s*-?\s*(?:rs\.?|re\.?|inr)?\s*([0-9]+(?:\.[0-9]+)?)/i;

export function parseNseExDate(raw: string): string | null {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(raw || "").trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = MONTHS[m[2]];
  const year = Number(m[3]);
  if (month == null || !Number.isFinite(day) || !Number.isFinite(year)) return null;
  const d = new Date(Date.UTC(year, month, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month || d.getUTCDate() !== day) {
    return null;
  }
  return d.toISOString().slice(0, 10);
}

export function parseBhavcopyDate(raw: string): string | null {
  // 24-Dec-2026
  return parseNseExDate(raw);
}

export function parseDistributionAmount(subject: string): number | null {
  const text = String(subject || "");
  if (!/distribution/i.test(text)) return null;
  const m = DISTRIBUTION_AMOUNT.exec(text);
  if (!m) return null;
  const amount = Number(m[1]);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86_400_000);
}

export function trailingDistributions(
  distributions: Distribution[],
  asOf: string,
  windowDays = 365,
): Distribution[] {
  const start = addDaysIso(asOf, -windowDays);
  return distributions
    .filter((row) => row.exDate > start && row.exDate <= asOf)
    .sort((a, b) => a.exDate.localeCompare(b.exDate));
}

export function lastYearYieldPct(
  distributions: Distribution[],
  price: number | null,
  asOf: string,
): { yieldPct: number | null; paidLast12m: number; payoutCount: number } {
  const rows = trailingDistributions(distributions, asOf, 365);
  const paidLast12m = rows.reduce((sum, row) => sum + row.amount, 0);
  if (price == null || !Number.isFinite(price) || price <= 0) {
    return { yieldPct: null, paidLast12m, payoutCount: rows.length };
  }
  return {
    yieldPct: (paidLast12m / price) * 100,
    paidLast12m,
    payoutCount: rows.length,
  };
}

function closeOnOrBefore(series: PricePoint[], target: string): PricePoint | null {
  let found: PricePoint | null = null;
  for (const point of series) {
    if (point.date > target) break;
    found = point;
  }
  return found;
}

export function oneYearPriceReturnPct(
  series: PricePoint[],
  asOf: string,
  lookbackDays = 365,
  maxGapDays = 60,
): number | null {
  if (!series.length) return null;
  const end = closeOnOrBefore(series, asOf);
  if (!end) return null;
  const target = addDaysIso(end.date, -lookbackDays);
  const start = closeOnOrBefore(series, target);
  if (!start || start.close <= 0) return null;
  if (Math.abs(daysBetween(start.date, target)) > maxGapDays) return null;
  return ((end.close / start.close) - 1) * 100;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Rolling 1-year price returns using the last 3 years of closes.
 * Each observation is close(t) / close(t-1y) - 1. The first year of the
 * window is lookback only, so a full 3-year history yields about 2 years
 * of rolling 1-year returns.
 */
export function rollingOneYearPriceReturns(
  series: PricePoint[],
  asOf: string,
  historyDays = 365 * 3,
  lookbackDays = 365,
): RollingReturnStats {
  const clean = series
    .filter((p) => p.close > 0 && p.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date));
  const windowStart = addDaysIso(asOf, -historyDays);
  const inWindow = clean.filter((p) => p.date >= windowStart);
  const returns: number[] = [];

  for (const point of inWindow) {
    const ret = oneYearPriceReturnPct(clean, point.date, lookbackDays);
    if (ret != null) returns.push(ret);
  }

  const latestPct = oneYearPriceReturnPct(clean, asOf, lookbackDays);
  const first = inWindow[0]?.date ?? null;
  const last = inWindow[inWindow.length - 1]?.date ?? null;

  return {
    latestPct,
    minPct: returns.length ? Math.min(...returns) : null,
    medianPct: median(returns),
    maxPct: returns.length ? Math.max(...returns) : null,
    sampleCount: returns.length,
    lookbackDays: first && last ? daysBetween(first, last) : null,
  };
}

export function formatPct(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

export function formatYieldPct(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function formatInr(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function returnTone(value: number | null): string {
  if (value == null || !Number.isFinite(value) || value === 0) {
    return "text-[var(--fv-text)]";
  }
  return value > 0 ? "text-[var(--fv-positive)]" : "text-[var(--fv-negative)]";
}
