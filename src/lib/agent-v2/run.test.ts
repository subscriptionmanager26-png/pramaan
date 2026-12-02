import assert from "node:assert/strict";
import test from "node:test";

import { chooseAgentRoute } from "@/lib/agent-v2/run";

test("route: short greeting stays fast", () => {
  assert.equal(chooseAgentRoute("What is INFY?"), "fast");
});

test("route: long user message uses deep", () => {
  assert.equal(chooseAgentRoute("x".repeat(401)), "deep");
});

test("route: analysis keywords use deep", () => {
  assert.equal(chooseAgentRoute("Please compare RELIANCE and ONGC"), "deep");
  assert.equal(chooseAgentRoute("Backtest this strategy on Nifty 50"), "deep");
  assert.equal(chooseAgentRoute("Give me a quick price"), "fast");
});