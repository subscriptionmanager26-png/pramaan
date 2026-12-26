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

const THREE_YEAR_START_GAP_DAYS = 14;
const LOOKBACK_GAP_DAYS = 60;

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

export function addCalendarYears(isoDate: string, years: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const targetYear = y + years;
  const lastDay = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${targetYear}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  const from = Date.UTC(fy, fm - 1, fd);
  const to = Date.UTC(ty, tm - 1, td);
  return Math.round((to - from) / 86_400_000);
}

function cleanSeries(series: PricePoint[], asOf: string): PricePoint[] {
  return series
    .filter((p) => p.close > 0 && p.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date));
}

function closeOnOrBefore(series: PricePoint[], target: string): PricePoint | null {
  let found: PricePoint | null = null;
  for (const point of series) {
    if (point.date > target) break;
    found = point;
  }
  return found;
}

export function hasThreeCalendarYears(series: PricePoint[], asOf: string): boolean {
  const clean = cleanSeries(series, asOf);
  if (!clean.length) return false;
  const start = addCalendarYears(asOf, -3);
  const startPoint = closeOnOrBefore(clean, start);
  if (!startPoint) return false;
  if (daysBetween(startPoint.date, start) > THREE_YEAR_START_GAP_DAYS) return false;
  const last = clean[clean.length - 1];
  return daysBetween(last.date, asOf) <= LOOKBACK_GAP_DAYS;
}

export function trailingDistributions(
  distributions: Distribution[],
  asOf: string,
): Distribution[] {
  const start = addCalendarYears(asOf, -1);
  return distributions
    .filter((row) => row.exDate > start && row.exDate <= asOf)
    .sort((a, b) => a.exDate.localeCompare(b.exDate));
}

export function lastYearYieldPct(
  distributions: Distribution[],
  price: number | null,
  asOf: string,
): { yieldPct: number | null; paidLast12m: number; payoutCount: number } {
  const rows = trailingDistributions(distributions, asOf);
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

export function oneYearPriceReturnPct(
  series: PricePoint[],
  asOf: string,
  maxGapDays = LOOKBACK_GAP_DAYS,
): number | null {
  if (!series.length) return null;
  const end = closeOnOrBefore(series, asOf);
  if (!end) return null;
  const target = addCalendarYears(end.date, -1);
  const start = closeOnOrBefore(series, target);
  if (!start || start.close <= 0) return null;
  if (Math.abs(daysBetween(start.date, target)) > maxGapDays) return null;
  return (end.close / start.close - 1) * 100;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

const EMPTY_ROLLING: RollingReturnStats = {
  latestPct: null,
  minPct: null,
  medianPct: null,
  maxPct: null,
  sampleCount: 0,
};

/**
 * Rolling 1-year price returns from the last 3 calendar years of closes.
 * Each observation is close(t) / close(same calendar date one year earlier) - 1.
 * Requires a full 3-year price history; otherwise every field is null.
 */
export function rollingOneYearPriceReturns(
  series: PricePoint[],
  asOf: string,
): RollingReturnStats {
  const clean = cleanSeries(series, asOf);
  if (!hasThreeCalendarYears(clean, asOf)) return { ...EMPTY_ROLLING };

  const windowStart = addCalendarYears(asOf, -3);
  const inWindow = clean.filter((p) => p.date >= windowStart);
  const returns: number[] = [];

  for (const point of inWindow) {
    const ret = oneYearPriceReturnPct(clean, point.date);
    if (ret != null) returns.push(ret);
  }

  if (!returns.length) return { ...EMPTY_ROLLING };

  return {
    latestPct: oneYearPriceReturnPct(clean, asOf),
    minPct: Math.min(...returns),
    medianPct: median(returns),
    maxPct: Math.max(...returns),
    sampleCount: returns.length,
  };
}

function monthEndIso(year: number, monthIndex: number): string {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function monthEndsBetween(startIso: string, endIso: string): string[] {
  const [sy, sm] = startIso.split("-").map(Number);
  const [ey, em] = endIso.split("-").map(Number);
  const out: string[] = [];
  let year = sy;
  let month = sm - 1;
  while (year < ey || (year === ey && month <= em - 1)) {
    const end = monthEndIso(year, month);
    if (end >= startIso && end <= endIso) out.push(end);
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }
  return out;
}

/**
 * Annualised volatility from 1-month price returns over the last 3 calendar years.
 * Monthly returns use the last close on or before each month-end.
 * Annualised as sample stdev(monthly returns) * sqrt(12).
 */
export function annualisedMonthlyVolatilityPct(
  series: PricePoint[],
  asOf: string,
): number | null {
  const clean = cleanSeries(series, asOf);
  if (!hasThreeCalendarYears(clean, asOf)) return null;

  const windowStart = addCalendarYears(asOf, -3);
  const monthEnds = monthEndsBetween(windowStart, asOf).filter(
    (date) => date > windowStart && date < asOf,
  );
  const ends = [windowStart, ...monthEnds, asOf];

  const closes: number[] = [];
  for (const date of ends) {
    const point = closeOnOrBefore(clean, date);
    if (!point || point.close <= 0) return null;
    if (Math.abs(daysBetween(point.date, date)) > LOOKBACK_GAP_DAYS) return null;
    closes.push(point.close);
  }

  const returns: number[] = [];
  for (let i = 1; i < closes.length; i += 1) {
    returns.push(closes[i] / closes[i - 1] - 1);
  }
  if (returns.length < 24) return null;

  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance =
    returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (returns.length - 1);
  if (!Number.isFinite(variance) || variance < 0) return null;
  return Math.sqrt(variance) * Math.sqrt(12) * 100;
}

/**
 * Maximum peak-to-trough decline on daily closes over the last 3 calendar years.
 * Returned as a negative percent, e.g. -18.4.
 */
export function maxDrawdownPct(series: PricePoint[], asOf: string): number | null {
  const clean = cleanSeries(series, asOf);
  if (!hasThreeCalendarYears(clean, asOf)) return null;

  const windowStart = addCalendarYears(asOf, -3);
  const inWindow = clean.filter((p) => p.date >= windowStart);
  if (inWindow.length < 2) return null;

  let peak = inWindow[0].close;
  let maxDd = 0;
  for (const point of inWindow) {
    if (point.close > peak) peak = point.close;
    const dd = point.close / peak - 1;
    if (dd < maxDd) maxDd = dd;
  }
  return maxDd * 100;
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

export function formatVolPct(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

export function returnTone(value: number | null): string {
  if (value == null || !Number.isFinite(value) || value === 0) {
    return "text-[var(--fv-text)]";
  }
  return value > 0 ? "text-[var(--fv-positive)]" : "text-[var(--fv-negative)]";
}
