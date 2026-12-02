import assert from "node:assert/strict";
import test from "node:test";

import { xirr } from "@/lib/agent-v2/calc/xirr";

test("XIRR matches Excel example (Microsoft docs)", () => {
  const cashflows = [
    { date: "2008-01-01", amount: -10_000 },
    { date: "2008-03-01", amount: 2750 },
    { date: "2008-10-30", amount: 4250 },
    { date: "2009-02-15", amount: 3250 },
    { date: "2009-04-01", amount: 2750 },
  ];
  const r = xirr(cashflows);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.ok(Math.abs(r.rate - 0.3734) < 0.0002);
});

test("XIRR rejects when cash flows do not change sign", () => {
  const r = xirr([
    { date: "2020-01-01", amount: 100 },
    { date: "2020-06-01", amount: 200 },
  ]);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.match(r.error, /positive and negative/i);
});

test("XIRR does not converge for degenerate single-sign bracket", () => {
  const r = xirr([
    { date: "2020-01-01", amount: -1000 },
    { date: "2020-02-01", amount: -10 },
  ]);
  assert.equal(r.ok, false);
});