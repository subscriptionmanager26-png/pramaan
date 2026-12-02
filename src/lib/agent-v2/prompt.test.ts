import assert from "node:assert/strict";
import test from "node:test";

import { AGENT_V2_COMPLIANCE_MARKERS, buildSystemPrompt } from "@/lib/agent-v2/prompt";

test("prompt includes compliance markers in stable section", () => {
  const text = buildSystemPrompt({ clockLine: "", portfolioSnapshot: "" });
  for (const marker of AGENT_V2_COMPLIANCE_MARKERS) {
    assert.match(text, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("prompt puts clock and portfolio in trailing context", () => {
  const text = buildSystemPrompt({
    clockLine: "NSE session: closed",
    portfolioSnapshot: "Holdings: 3 symbols",
  });
  assert.match(text, /## Current context/);
  assert.match(text, /NSE session: closed/);
  assert.match(text, /Holdings: 3 symbols/);
  const stableEnd = text.indexOf("## Current context");
  assert.ok(stableEnd > 0);
  assert.doesNotMatch(text.slice(0, stableEnd), /NSE session/);
});