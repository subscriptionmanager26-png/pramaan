#!/usr/bin/env node
/**
 * Build NSE closes for listed REITs (series RR) and InvITs (series IV).
 * Used by /reit-invit-tracker for rolling 1-year price returns.
 *
 * Daily files are required: several InvITs trade only a few days a month, so a
 * weekly sample leaves gaps that break the 1-year lookback.
 */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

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

function ddmmyyyy(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}${m}${y}`;
}

function parseCsvLine(line) {
  return line.split(",").map((cell) => cell.trim());
}

function parseBhavcopyDate(raw) {
  const months = {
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
  const m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(String(raw || "").trim());
  if (!m || !months[m[2]]) return null;
  return `${m[3]}-${months[m[2]]}-${m[1].padStart(2, "0")}`;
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
      asOfDate: parseBhavcopyDate(cols[iDate] || ""),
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

const today = isoTodayIst();
const start = addDaysIso(today, -365 * 3 - 21);
const days = [];
for (let day = today; day >= start; day = addDaysIso(day, -1)) {
  days.push(day);
}

console.log(`Fetching ${days.length} NSE bhavcopy days from ${start} to ${today}`);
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

const history = {};
for (const session of sessions) {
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

const latest = sessions[sessions.length - 1];
const universe = (latest?.trusts || [])
  .map((trust) => ({
    symbol: trust.symbol,
    series: trust.series,
    kind: trust.series === "RR" ? "reit" : "invit",
    close: trust.close,
    asOfDate: trust.asOfDate || latest.asOfDate,
  }))
  .sort((a, b) => a.symbol.localeCompare(b.symbol));

const payload = {
  builtAt: new Date().toISOString(),
  asOfDate: latest?.asOfDate || today,
  historyWeeks: sessions.length,
  universe,
  history,
};

const outDir = path.join(process.cwd(), "src/data");
await mkdir(outDir, { recursive: true });
const outFile = path.join(outDir, "reit-invit-snapshot.json");
await writeFile(outFile, `${JSON.stringify(payload)}\n`);
console.log(
  `Wrote ${outFile} (${payload.universe.length} trusts, ${payload.historyWeeks} sessions, as of ${payload.asOfDate})`,
);
