import { z } from "zod";

import {
  fallbackHolidaysPayload,
  istToday,
  parseNseTradingDate,
  type MarketHoliday,
  type NseHolidayRow,
} from "@/lib/market-tools/nseHolidays";
import fallbackJson from "@/lib/market-tools/nse-holidays-fallback.json";
import { defineTool, ok, fail, type AgentTool } from "@/lib/agent-v2/types";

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

const IST = "Asia/Kolkata";
const PRE_OPEN_START = 9 * 60;
const PRE_OPEN_END = 9 * 60 + 15;
const SESSION_OPEN = 9 * 60 + 15;
const SESSION_CLOSE = 15 * 60 + 30;

type IstParts = {
  y: number;
  m: number;
  d: number;
  dow: number;
  hour: number;
  minute: number;
  second: number;
  weekdayShort: string;
  day: number;
  monthShort: string;
};

let cachedHolidays: MarketHoliday[] | null = null;
let cachedMuhuratSessions: Map<string, { morning?: string; evening?: string }> | null = null;

function loadHolidaysSync(): MarketHoliday[] {
  if (!cachedHolidays) {
    cachedHolidays = fallbackHolidaysPayload().holidays;
  }
  return cachedHolidays;
}

function loadMuhuratSessions(): Map<string, { morning?: string; evening?: string }> {
  if (!cachedMuhuratSessions) {
    const map = new Map<string, { morning?: string; evening?: string }>();
    for (const row of fallbackJson.holidays as NseHolidayRow[]) {
      const date = parseNseTradingDate(row.tradingDate);
      if (!date) continue;
      const morning = row.morning_session?.trim() || undefined;
      const evening = row.evening_session?.trim() || undefined;
      if (morning || evening) map.set(date, { morning, evening });
    }
    cachedMuhuratSessions = map;
  }
  return cachedMuhuratSessions;
}

function istParts(now: Date): IstParts {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const y = Number(parts.year);
  const m = Number(parts.month);
  const d = Number(parts.day);
  const utcDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    y,
    m,
    d,
    dow: utcDow,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
    weekdayShort: parts.weekday ?? "",
    day: d,
    monthShort: new Intl.DateTimeFormat("en-GB", { timeZone: IST, month: "short" }).format(now),
  };
}

function formatIstNow(now: Date, p: IstParts): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}+05:30`;
}

function minutesSinceMidnight(p: IstParts): number {
  return p.hour * 60 + p.minute;
}

function holidayByDate(holidays: MarketHoliday[]): Map<string, MarketHoliday> {
  return new Map(holidays.map((h) => [h.date, h]));
}

function isWeekend(dow: number): boolean {
  return dow === 0 || dow === 6;
}

/** Parse e.g. "09:00 to 09:15" or "18:00 - 19:15" into minute ranges. */
function parseSessionWindow(raw: string): { start: number; end: number } | null {
  const m = /(\d{1,2}):(\d{2})\s*(?:to|-|–)\s*(\d{1,2}):(\d{2})/i.exec(raw.trim());
  if (!m) return null;
  const start = Number(m[1]) * 60 + Number(m[2]);
  const end = Number(m[3]) * 60 + Number(m[4]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

function sessionInMuhuratWindows(
  nowMinutes: number,
  sessions: { morning?: string; evening?: string },
): "open" | "closed" {
  for (const raw of [sessions.morning, sessions.evening]) {
    if (!raw) continue;
    const w = parseSessionWindow(raw);
    if (w && nowMinutes >= w.start && nowMinutes < w.end) return "open";
  }
  return "closed";
}

function regularCashSession(nowMinutes: number): "pre_open" | "open" | "closed" {
  if (nowMinutes >= PRE_OPEN_START && nowMinutes < PRE_OPEN_END) return "pre_open";
  if (nowMinutes >= SESSION_OPEN && nowMinutes < SESSION_CLOSE) return "open";
  return "closed";
}

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function isRegularTradingDate(dateIso: string, byDate: Map<string, MarketHoliday>): boolean {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (dow === 0 || dow === 6) return false;
  const h = byDate.get(dateIso);
  if (h) return false;
  return true;
}

function computeNextTradingDay(
  today: string,
  byDate: Map<string, MarketHoliday>,
  nowMinutes: number,
  regularToday: boolean,
): string {
  if (regularToday && nowMinutes < SESSION_OPEN) return today;
  return findNextTradingDay(addDaysIso(today, 1), byDate);
}

function findNextTradingDay(fromIso: string, byDate: Map<string, MarketHoliday>, max = 366): string {
  let cur = fromIso;
  for (let i = 0; i < max; i++) {
    if (isRegularTradingDate(cur, byDate)) return cur;
    cur = addDaysIso(cur, 1);
  }
  return fromIso;
}

function findLastSessionDate(fromIso: string, byDate: Map<string, MarketHoliday>, max = 366): string {
  let cur = fromIso;
  for (let i = 0; i < max; i++) {
    if (isRegularTradingDate(cur, byDate)) return cur;
    cur = addDaysIso(cur, -1);
  }
  return fromIso;
}

function sessionCompletedToday(nowMinutes: number, session: "pre_open" | "open" | "closed"): boolean {
  if (session === "open" || session === "pre_open") return false;
  return nowMinutes >= SESSION_CLOSE;
}

/** Owned by the market-clock task. */
export function getMarketClock(now: Date): MarketClock {
  const holidays = loadHolidaysSync();
  const byDate = holidayByDate(holidays);
  const today = istToday(now);
  const p = istParts(now);
  const istNow = formatIstNow(now, p);
  const nowMinutes = minutesSinceMidnight(p);
  const todayHoliday = byDate.get(today);
  const muhuratSessions = loadMuhuratSessions();
  const muhuratToday = muhuratSessions.get(today);

  let session: "pre_open" | "open" | "closed" = "closed";
  let isTradingDay = false;
  let holiday: string | undefined;

  if (isWeekend(p.dow)) {
    session = "closed";
    isTradingDay = false;
  } else if (todayHoliday && !todayHoliday.muhurat) {
    session = "closed";
    isTradingDay = false;
    holiday = todayHoliday.description;
  } else if (todayHoliday?.muhurat && muhuratToday) {
    isTradingDay = false;
    holiday = todayHoliday.description;
    session = sessionInMuhuratWindows(nowMinutes, muhuratToday);
    if (session === "open") isTradingDay = true;
  } else if (todayHoliday?.muhurat) {
    session = "closed";
    isTradingDay = false;
    holiday = todayHoliday.description;
  } else {
    isTradingDay = true;
    session = regularCashSession(nowMinutes);
  }

  const regularToday = isRegularTradingDate(today, byDate);
  const nextTradingDay = computeNextTradingDay(today, byDate, nowMinutes, regularToday);

  let lastSessionDate: string;
  if (isTradingDay && (session === "open" || session === "pre_open")) {
    lastSessionDate = findLastSessionDate(addDaysIso(today, -1), byDate);
  } else if (isRegularTradingDate(today, byDate) && sessionCompletedToday(nowMinutes, session)) {
    lastSessionDate = today;
  } else {
    lastSessionDate = findLastSessionDate(addDaysIso(today, -1), byDate);
  }

  return {
    istNow,
    session,
    isTradingDay,
    holiday,
    nextTradingDay,
    lastSessionDate,
  };
}

/** One-line summary injected at the top of every turn. Owned by the market-clock task. */
export function marketClockLine(now: Date): string {
  const clock = getMarketClock(now);
  const p = istParts(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const time = `${pad(p.hour)}:${pad(p.minute)}`;
  const dateBit = `${p.weekdayShort} ${p.day} ${p.monthShort} ${p.y}`;
  const pricesLive = clock.session === "open";
  const priceBit = pricesLive
    ? "Prices are live."
    : `Prices are end-of-day from ${clock.lastSessionDate}.`;

  let marketBit: string;
  if (clock.session === "open") {
    marketBit = `NSE is open (closes 15:30).`;
  } else if (clock.session === "pre_open") {
    marketBit = `NSE pre-open (regular open 09:15).`;
  } else if (clock.holiday) {
    marketBit = `NSE is closed (${clock.holiday}).`;
  } else if (isWeekend(p.dow)) {
    marketBit = `NSE is closed (weekend).`;
  } else if (clock.session === "closed" && clock.isTradingDay) {
    marketBit = `NSE is closed (cash session 09:15–15:30).`;
  } else {
    marketBit = `NSE is closed.`;
  }

  const line = `Now: ${dateBit}, ${time} IST. ${marketBit} ${priceBit}`;
  return line.length > 199 ? `${line.slice(0, 196)}...` : line;
}

const clockInput = z.object({});

export const clockTools: AgentTool[] = [
  defineTool({
    name: "get_market_clock",
    description:
      "Current NSE cash-market session in IST (pre-open, open, closed), trading-day flags, and the last completed session date for end-of-day prices.",
    input: clockInput,
    async execute(_input, ctx) {
      try {
        const data = getMarketClock(ctx.now);
        return ok(data, data.istNow, { name: "nse-market-clock" });
      } catch {
        return fail("Could not determine NSE market clock.");
      }
    },
  }),
];