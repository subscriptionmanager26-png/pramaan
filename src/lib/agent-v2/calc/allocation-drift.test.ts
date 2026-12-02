import assert from "node:assert/strict";
import test from "node:test";

import { allocationDrift } from "@/lib/agent-v2/calc/allocation-drift";

test("allocation drift and rebalance amounts", () => {
  const out = allocationDrift(
    [
      { name: "Equity", value: 60_000 },
      { name: "Debt", value: 40_000 },
    ],
    [
      { name: "Equity", pct: 50 },
      { name: "Debt", pct: 50 },
    ],
  );
  assert.equal(out.totalInr, 100_000);
  const equity = out.buckets.find((b) => b.name === "Equity");
  assert.equal(equity!.driftPp, 10);
  assert.equal(equity!.rebalanceInr, -10_000);
});