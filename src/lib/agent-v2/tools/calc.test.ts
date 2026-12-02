import assert from "node:assert/strict";
import test from "node:test";

import {
  calc_allocation_drift,
  calc_cagr,
  calc_capital_gains,
  calc_xirr,
} from "@/lib/agent-v2/tools/calc";
import type { ToolContext } from "@/lib/agent-v2/types";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token",
  now: new Date("2026-01-01T00:00:00.000Z"),
};

test("calc_xirr tool wraps calculator", async () => {
  const r = await calc_xirr.execute(
    {
      cashflows: [
        { date: "2008-01-01", amount: -10_000 },
        { date: "2009-04-01", amount: 11_000 },
      ],
    },
    ctx,
  );
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.source.name, "pocketedge.calculators");
  assert.equal(r.asOf, null);
});

test("calc_cagr requires years or dates", async () => {
  const r = await calc_cagr.execute({ startValue: 100, endValue: 110 }, ctx);
  assert.equal(r.ok, false);
});