import assert from "node:assert/strict";
import test from "node:test";

import type { AgentStreamEvent } from "@/lib/agent/sse";
import { buildDirectTools } from "@/lib/ai-direct/tools";

test("buildDirectTools: no zerodha tool when zerodha false", () => {
  const tools = buildDirectTools({ zerodha: false });
  assert.equal(
    tools.some((t) => t.def.name === "zerodha"),
    false,
  );
});

test("buildDirectTools: unique names and object input_schema without $schema", () => {
  const tools = buildDirectTools({ zerodha: false });
  const names = new Set<string>();
  for (const t of tools) {
    assert.ok(!names.has(t.def.name), t.def.name);
    names.add(t.def.name);
    const schema = t.def.input_schema as Record<string, unknown>;
    assert.equal(schema.type, "object");
    assert.equal("$schema" in schema, false);
    assert.equal(t.def.eager_input_streaming, true);
  }
});

test("propose_order: LIMIT without price is error", async () => {
  const tool = buildDirectTools({ zerodha: false }).find((t) => t.def.name === "propose_order");
  assert.ok(tool);
  const out = await tool.run(
    { symbol: "INFY", side: "BUY", quantity: 1, order_type: "LIMIT", rationale: "test" },
  {
      ctx: { userId: "u", accessToken: "t", now: new Date() },
      emit: () => undefined,
      zerodha: false,
      blocks: [],
      actions: [],
    },
  );
  assert.equal(out.isError, true);
});

test("propose_portfolio_holdings: dedupes tickers last wins and emits action", async () => {
  const tool = buildDirectTools({ zerodha: false }).find((t) => t.def.name === "propose_portfolio_holdings");
  assert.ok(tool);
  const events: AgentStreamEvent[] = [];
  const actions: import("@/lib/agent/types").AgentAction[] = [];
  const rt = {
    ctx: { userId: "u", accessToken: "t", now: new Date() },
    emit: (e: AgentStreamEvent) => events.push(e),
    zerodha: false,
    blocks: [],
    actions,
  };
  const out = await tool.run(
    {
      summary: "Update book",
      holdings: [
        { ticker: "infy", qty: 5 },
        { ticker: "INFY", qty: 10 },
      ],
    },
    rt,
  );
  assert.equal(out.isError, undefined);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.type, "action_required");
  assert.equal(rt.actions.length, 1);
  const pf = rt.actions[0];
  assert.equal(pf?.kind, "portfolio_confirmation");
  if (pf?.kind === "portfolio_confirmation") {
    assert.equal(pf.holdings.length, 1);
    assert.equal(pf.holdings[0]?.ticker, "INFY");
    assert.equal(pf.holdings[0]?.qty, 10);
  }
});

test("show_table: pushes block and emits", async () => {
  const tool = buildDirectTools({ zerodha: false }).find((t) => t.def.name === "show_table");
  assert.ok(tool);
  const events: AgentStreamEvent[] = [];
  const rt = {
    ctx: { userId: "u", accessToken: "t", now: new Date() },
    emit: (e: AgentStreamEvent) => events.push(e),
    zerodha: false,
    blocks: [],
    actions: [],
  };
  const out = await tool.run(
    {
      columns: [{ key: "a", label: "A" }],
      rows: [{ a: 1 }],
    },
    rt,
  );
  assert.equal(out.content, "shown");
  assert.equal(rt.blocks.length, 1);
  assert.equal(events[0]?.type, "block");
});