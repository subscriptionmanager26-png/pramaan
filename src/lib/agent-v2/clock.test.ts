import assert from "node:assert/strict";
import test from "node:test";

import { getMarketClock, marketClockLine } from "@/lib/agent-v2/clock";

/** Build a Date that corresponds to the given IST wall clock on the given UTC calendar parts. */
function istInstant(y: number, m: number, d: number, hh: number, mm: number): Date {
  // IST = UTC+5:30
  return new Date(Date.UTC(y, m - 1, d, hh - 5, mm - 30, 0));
}

test("open session on a weekday", () => {
  const now = istInstant(2026, 12, 2, 14, 30);
  const clock = getMarketClock(now);
  assert.equal(clock.session, "open");
  assert.equal(clock.isTradingDay, true);
  assert.match(clock.istNow, /2026-12-02T14:30:00\+05:30/);
});

test("pre-open window", () => {
  const now = istInstant(2026, 12, 2, 9, 5);
  const clock = getMarketClock(now);
  assert.equal(clock.session, "pre_open");
});

test("after cash close on trading day", () => {
  const now = istInstant(2026, 12, 2, 16, 0);
  const clock = getMarketClock(now);
  assert.equal(clock.session, "closed");
  assert.equal(clock.lastSessionDate, "2026-12-02");
});

test("weekend is closed", () => {
  const now = istInstant(2026, 12, 5, 11, 0); // Saturday
  const clock = getMarketClock(now);
  assert.equal(clock.session, "closed");
  assert.equal(clock.isTradingDay, false);
});

test("Republic Day holiday", () => {
  const now = istInstant(2026, 1, 26, 11, 0);
  const clock = getMarketClock(now);
  assert.equal(clock.session, "closed");
  assert.equal(clock.holiday, "Republic Day");
});

test("marketClockLine mentions live vs end-of-day", () => {
  const open = marketClockLine(istInstant(2026, 12, 2, 12, 0));
  assert.match(open, /Prices are live/);
  assert.ok(open.length < 200);

  const closed = marketClockLine(istInstant(2026, 12, 2, 18, 0));
  assert.match(closed, /end-of-day/);
  assert.match(closed, /2026-12-02/);
});

test("lastSessionDate during live session is previous day", () => {
  const now = istInstant(2026, 12, 2, 10, 0);
  const clock = getMarketClock(now);
  assert.equal(clock.lastSessionDate, "2026-12-01");
});