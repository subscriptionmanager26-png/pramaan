import assert from "node:assert/strict";
import test from "node:test";

import {
  AGENT_V2_COMPLIANCE_MARKERS,
  buildSystemPrompt,
  composeAgentSystem,
} from "@/lib/agent-v2/prompt";

test("prompt includes compliance markers in stable section", () => {
  const { stable } = buildSystemPrompt({ clockLine: "", portfolioSnapshot: "" });
  for (const marker of AGENT_V2_COMPLIANCE_MARKERS) {
    assert.match(stable, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(stable, /Should I buy HDFC Bank/);
});

test("prompt puts clock and portfolio in trailing context", () => {
  const { stable, context } = buildSystemPrompt({
    clockLine: "NSE session: closed",
    portfolioSnapshot: "Holdings: 3 symbols",
  });
  assert.match(context, /## Current context/);
  assert.match(context, /NSE session: closed/);
  assert.match(context, /Holdings: 3 symbols/);
  assert.doesNotMatch(stable, /NSE session/);
});

test("anthropic compose applies cache control only on stable block", () => {
  const parts = buildSystemPrompt({
    clockLine: "NSE session: closed",
    portfolioSnapshot: "",
  });
  const system = composeAgentSystem(parts, "anthropic");
  assert.ok(Array.isArray(system));
  assert.equal(system.length, 2);
  const cached = system[0]!;
  assert.equal(cached.role, "system");
  const anthropicOpts = cached.providerOptions?.anthropic as { cacheControl?: { type: string } } | undefined;
  assert.equal(anthropicOpts?.cacheControl?.type, "ephemeral");
  assert.doesNotMatch(system[1]!.content, /Educational analysis only/);
});