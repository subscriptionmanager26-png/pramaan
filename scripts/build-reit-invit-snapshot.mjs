#!/usr/bin/env node
/**
 * Build NSE closes, names, and distributions for listed REITs (series RR)
 * and InvITs (series IV). /reit-invit-tracker reads this snapshot on each
 * request and does not call NSE while a visitor waits.
 *
 * Daily files are required: several InvITs trade only a few days a month, so a
 * weekly sample leaves gaps that break the 1-year lookback.
 *
 * Default: refresh only sessions after the saved as-of date, then refresh
 * distributions. Pass --full to rebuild the 3-year price history.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MONTHS = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

const DISTRIBUTION_AMOUNT =
  /distribution\s*-?\s*(?:rs\.?|re\.?|inr)?\s*([0-9]+(?:\.[0-9]+)?)/i;

function isoTodayIst() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function addCalendarYears(isoDate, years) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const targetYear = y + years;
  const lastDay = new Date(Date.UTC(targetYear, m, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${targetYear}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function ddmmyyyy(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}${m}${y}`;
}

function nseDate(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}-${m}-${y}`;
}

function parseCsvLine(line) {
  return line.split(",").map((cell) => cell.trim());
}

function parseNseDate(raw) {
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(raw || "").trim());
  if (!m || !MONTHS[m[2]]) return null;
  return `${m[3]}-${MONTHS[m[2]]}-${m[1].padStart(2, "0")}`;
}

function parseDistributionAmount(subject) {
  const text = String(subject || "");
  if (!/distribution/i.test(text)) return null;
  const m = DISTRIBUTION_AMOUNT.exec(text);
  if (!m) return null;
  const amount = Number(m[1]);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function parseTrusts(csv) {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const header = parseCsvLine(lines[0]).map((h) => h.toUpperCase());
  const iSymbol = header.indexOf("SYMBOL");
  const iSeries = header.indexOf("SERIES");
  const iDate = header.indexOf("DATE1");
  const iClose = header.indexOf("CLOSE_PRICE");
  const out = [];
  for (const line of lines.slice(1)) {
    const cols = parseCsvLine(line);
    const series = (cols[iSeries] || "").toUpperCase();
    if (series !== "RR" && series !== "IV") continue;
    const close = Number(cols[iClose]);
    if (!Number.isFinite(close) || close <= 0) continue;
    out.push({
      symbol: (cols[iSymbol] || "").toUpperCase(),
      series,
      close,
      asOfDate: parseNseDate(cols[iDate] || ""),
    });
  }
  return out;
}

async function fetchBhavcopy(isoDate) {
  const url = `https://nsearchives.nseindia.com/products/content/sec_bhavdata_full_${ddmmyyyy(isoDate)}.csv`;
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/csv,*/*" } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`bhavcopy ${isoDate} ${res.status}`);
  return res.text();
}

async function fetchDistributions(symbol, fromIso, toIso) {
  const url =
    "https://www.nseindia.com/api/corporates-corporateActions" +
    `?index=equities&symbol=${encodeURIComponent(symbol)}` +
    `&from_date=${nseDate(fromIso)}&to_date=${nseDate(toIso)}`;
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json, text/plain, */*",
      Referer: "https://www.nseindia.com/",
    },
  });
  if (!res.ok) throw new Error(`corporate actions ${symbol} ${res.status}`);
  const rows = await res.json();
  const distributions = [];
  let name = null;
  for (const row of rows || []) {
    if (!name && row.comp) name = String(row.comp).trim();
    const amount = parseDistributionAmount(row.subject || "");
    const exDate = parseNseDate(row.exDate || "");
    if (amount == null || !exDate) continue;
    distributions.push({ exDate, amount, subject: row.subject || "" });
  }
  distributions.sort((a, b) => a.exDate.localeCompare(b.exDate));
  return { name, distributions };
}

async function mapPool(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return out;
}

function mergeSession(history, session) {
  for (const trust of session.trusts) {
    if (!history[trust.symbol]) history[trust.symbol] = [];
    const date = trust.asOfDate || session.asOfDate;
    const prev = history[trust.symbol][history[trust.symbol].length - 1];
    if (prev?.date === date) {
      prev.close = trust.close;
    } else {
      history[trust.symbol].push({ date, close: trust.close });
    }
  }
}

async function readExisting(outFile) {
  try {
    return JSON.parse(await readFile(outFile, "utf8"));
  } catch {
    return null;
  }
}

const full = process.argv.includes("--full");
const today = isoTodayIst();
const outDir = path.join(process.cwd(), "src/data");
const outFile = path.join(outDir, "reit-invit-snapshot.json");
const existing = full ? null : await readExisting(outFile);

const history = existing?.history ? structuredClone(existing.history) : {};
let sessionsFetched = 0;
let latestAsOf = existing?.asOfDate || null;
let latestTrusts = existing?.universe || [];

const start = existing?.asOfDate
  ? addDaysIso(existing.asOfDate, 1)
  : addDaysIso(today, -365 * 3 - 21);
const days = [];
for (let day = start; day <= today; day = addDaysIso(day, 1)) {
  days.push(day);
}

if (days.length) {
  console.log(
    existing
      ? `Refreshing ${days.length} NSE bhavcopy days from ${start} to ${today}`
      : `Fetching ${days.length} NSE bhavcopy days from ${start} to ${today}`,
  );
  const sessions = (
    await mapPool(days, 10, async (day) => {
      try {
        const csv = await fetchBhavcopy(day);
        if (!csv) return null;
        const trusts = parseTrusts(csv);
        if (!trusts.length) return null;
        return { asOfDate: trusts[0].asOfDate || day, trusts };
      } catch (err) {
        console.warn(`skip ${day}: ${err.message}`);
        return null;
      }
    })
  ).filter(Boolean);

  sessions.sort((a, b) => a.asOfDate.localeCompare(b.asOfDate));
  for (const session of sessions) mergeSession(history, session);
  sessionsFetched = sessions.length;
  const latest = sessions[sessions.length - 1];
  if (latest) {
    latestAsOf = latest.asOfDate;
    latestTrusts = latest.trusts;
  }
} else {
  console.log(`Price history already current through ${latestAsOf}`);
}

if (!latestAsOf || !latestTrusts.length) {
  throw new Error("No REIT/InvIT closes available to write");
}

const previousBySymbol = new Map((existing?.universe || []).map((row) => [row.symbol, row]));
const fromIso = addCalendarYears(latestAsOf, -3);
console.log(`Refreshing distributions for ${latestTrusts.length} trusts`);

const universe = (
  await mapPool(latestTrusts, 6, async (trust) => {
    const previous = previousBySymbol.get(trust.symbol);
    let name = previous?.name || trust.symbol;
    let distributions = previous?.distributions || [];
    try {
      const paid = await fetchDistributions(trust.symbol, fromIso, today);
      if (paid.name) name = paid.name;
      distributions = paid.distributions;
    } catch (err) {
      console.warn(`keep saved distributions for ${trust.symbol}: ${err.message}`);
    }
    return {
      symbol: trust.symbol,
      series: trust.series,
      kind: trust.series === "RR" ? "reit" : "invit",
      name,
      close: trust.close,
      asOfDate: trust.asOfDate || latestAsOf,
      distributions,
    };
  })
).sort((a, b) => a.symbol.localeCompare(b.symbol));

const payload = {
  builtAt: new Date().toISOString(),
  asOfDate: latestAsOf,
  historyWeeks: (existing?.historyWeeks || 0) + sessionsFetched,
  universe,
  history,
};

await mkdir(outDir, { recursive: true });
await writeFile(outFile, `${JSON.stringify(payload)}\n`);
console.log(
  `Wrote ${outFile} (${payload.universe.length} trusts, ${payload.historyWeeks} sessions, as of ${payload.asOfDate})`,
);
