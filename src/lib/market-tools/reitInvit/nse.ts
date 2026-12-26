import {
  parseBhavcopyDate,
  parseDistributionAmount,
  parseNseExDate,
  type Distribution,
  type PricePoint,
} from "./metrics";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export type TrustKind = "reit" | "invit";

export type ListedTrust = {
  symbol: string;
  series: "RR" | "IV";
  kind: TrustKind;
  name: string;
  close: number | null;
  last: number | null;
  asOfDate: string | null;
};

const BHAVCOPY = (ddmmyyyy: string) =>
  `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${ddmmyyyy}.csv`;

function nseHeaders(): Record<string, string> {
  return {
    "User-Agent": UA,
    Accept: "application/json, text/plain, */*",
    Referer: "https://www.nseindia.com/",
  };
}

export function ddmmyyyyFromIso(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}${m}${y}`;
}

export function istToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function parseCsvLine(line: string): string[] {
  return line.split(",").map((cell) => cell.trim());
}

export function parseBhavcopyTrusts(csv: string): ListedTrust[] {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const header = parseCsvLine(lines[0]).map((h) => h.toUpperCase());
  const idx = (name: string) => header.indexOf(name);
  const iSymbol = idx("SYMBOL");
  const iSeries = idx("SERIES");
  const iDate = idx("DATE1");
  const iClose = idx("CLOSE_PRICE");
  const iLast = idx("LAST_PRICE");
  if (iSymbol < 0 || iSeries < 0 || iClose < 0) return [];

  const out: ListedTrust[] = [];
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line);
    const series = (cols[iSeries] || "").toUpperCase();
    if (series !== "RR" && series !== "IV") continue;
    const symbol = (cols[iSymbol] || "").toUpperCase();
    if (!symbol) continue;
    const close = Number(cols[iClose]);
    const last = iLast >= 0 ? Number(cols[iLast]) : NaN;
    const asOfDate = iDate >= 0 ? parseBhavcopyDate(cols[iDate] || "") : null;
    out.push({
      symbol,
      series,
      kind: series === "RR" ? "reit" : "invit",
      name: symbol,
      close: Number.isFinite(close) && close > 0 ? close : null,
      last: Number.isFinite(last) && last > 0 ? last : null,
      asOfDate,
    });
  }
  return out.sort((a, b) => a.symbol.localeCompare(b.symbol));
}

export async function fetchBhavcopy(isoDate: string): Promise<string | null> {
  const res = await fetch(BHAVCOPY(ddmmyyyyFromIso(isoDate)), {
    headers: { "User-Agent": UA, Accept: "text/csv,*/*" },
    cache: "no-store",
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`NSE bhavcopy ${isoDate} returned ${res.status}`);
  return res.text();
}

export async function fetchLatestBhavcopy(today = istToday()): Promise<{
  asOfDate: string;
  trusts: ListedTrust[];
}> {
  for (let i = 0; i < 10; i += 1) {
    const iso = addDaysIso(today, -i);
    const csv = await fetchBhavcopy(iso);
    if (!csv) continue;
    const trusts = parseBhavcopyTrusts(csv);
    if (!trusts.length) continue;
    return { asOfDate: trusts[0]?.asOfDate || iso, trusts };
  }
  throw new Error("No recent NSE bhavcopy with REIT/InvIT rows");
}

type QuotePayload = {
  equityResponse?: Array<{
    metaData?: { companyName?: string; closePrice?: number; previousClose?: number };
    tradeInfo?: { lastPrice?: number };
    lastUpdateTime?: string;
  }>;
};

export async function fetchTrustQuote(
  symbol: string,
  series: "RR" | "IV",
): Promise<{ name: string | null; last: number | null; close: number | null }> {
  const url =
    "https://www.nseindia.com/api/NextApi/apiClient/GetQuoteApi" +
    `?functionName=getSymbolData&marketType=N&series=${encodeURIComponent(series)}` +
    `&symbol=${encodeURIComponent(symbol)}`;
  const res = await fetch(url, { headers: nseHeaders(), cache: "no-store" });
  if (!res.ok) throw new Error(`NSE quote ${symbol} ${res.status}`);
  const body = (await res.json()) as QuotePayload;
  const row = body.equityResponse?.[0];
  const last = Number(row?.tradeInfo?.lastPrice);
  const close = Number(row?.metaData?.closePrice);
  return {
    name: row?.metaData?.companyName?.trim() || null,
    last: Number.isFinite(last) && last > 0 ? last : null,
    close: Number.isFinite(close) && close > 0 ? close : null,
  };
}

type CorporateActionRow = {
  exDate?: string;
  subject?: string;
  comp?: string;
};

export async function fetchDistributions(
  symbol: string,
  fromIso: string,
  toIso: string,
): Promise<{ name: string | null; distributions: Distribution[] }> {
  const from = fromIso.split("-").reverse().join("-");
  const to = toIso.split("-").reverse().join("-");
  const url =
    "https://www.nseindia.com/api/corporates-corporateActions" +
    `?index=equities&symbol=${encodeURIComponent(symbol)}` +
    `&from_date=${from}&to_date=${to}`;
  const res = await fetch(url, { headers: nseHeaders(), cache: "no-store" });
  if (!res.ok) throw new Error(`NSE corporate actions ${symbol} ${res.status}`);
  const rows = (await res.json()) as CorporateActionRow[];
  const distributions: Distribution[] = [];
  let name: string | null = null;
  for (const row of rows || []) {
    if (!name && row.comp) name = row.comp;
    const amount = parseDistributionAmount(row.subject || "");
    const exDate = parseNseExDate(row.exDate || "");
    if (amount == null || !exDate) continue;
    distributions.push({ exDate, amount, subject: row.subject || "" });
  }
  distributions.sort((a, b) => a.exDate.localeCompare(b.exDate));
  return { name, distributions };
}

export async function mapPool<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await worker(items[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return out;
}

export function weeklyHistoryFromBhavcopies(
  snapshots: Array<{ asOfDate: string; trusts: ListedTrust[] }>,
): Record<string, PricePoint[]> {
  const history: Record<string, PricePoint[]> = {};
  for (const snap of snapshots) {
    for (const trust of snap.trusts) {
      if (trust.close == null) continue;
      const date = trust.asOfDate || snap.asOfDate;
      if (!history[trust.symbol]) history[trust.symbol] = [];
      history[trust.symbol].push({ date, close: trust.close });
    }
  }
  for (const symbol of Object.keys(history)) {
    history[symbol].sort((a, b) => a.date.localeCompare(b.date));
  }
  return history;
}
