import assert from "node:assert/strict";
import test from "node:test";

import { cagr, cagrFromDates } from "@/lib/agent-v2/calc/cagr";

test("CAGR from values over explicit years", () => {
  assert.equal(cagr(100, 121, 2), 0.1);
});

test("CAGR from dates uses actual/365", () => {
  const rate = cagrFromDates(1000, 1100, "2020-01-01", "2021-01-01");
  assert.ok(Math.abs(rate - 0.1) < 0.002);
});