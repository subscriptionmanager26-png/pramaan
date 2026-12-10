import assert from "node:assert/strict";
import test from "node:test";

import type { AgentStreamEvent } from "@/lib/agent/sse";
import { buildDirectTools } from "@/lib/ai-direct/tools";

function testRuntime() {
  return {
    ctx: { userId: "u", accessToken: "t", now: new Date() },
    emit: () => undefined,
    zerodha: false,
    blocks: [],
    actions: [] as import("@/lib/agent/types").AgentAction[],
    threadId: "adv_mf",
    assistantMessageId: "00000000-0000-4000-8000-000000000001",
    startedTasks: [] as Array<{ taskId: string; specialistName: string }>,
  };
}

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
  }
});

test("propose_order: LIMIT without price is error", async () => {
  const tool = buildDirectTools({ zerodha: false }).find((t) => t.def.name === "propose_order");
  assert.ok(tool);
  const out = await tool.run(
    { symbol: "INFY", side: "BUY", quantity: 1, order_type: "LIMIT", rationale: "test" },
    testRuntime(),
  );
  assert.equal(out.isError, true);
});

test("propose_portfolio_holdings: dedupes tickers last wins and emits action", async () => {
  const tool = buildDirectTools({ zerodha: false }).find((t) => t.def.name === "propose_portfolio_holdings");
  assert.ok(tool);
  const events: AgentStreamEvent[] = [];
  const actions: import("@/lib/agent/types").AgentAction[] = [];
  const rt = { ...testRuntime(), emit: (e: AgentStreamEvent) => events.push(e), actions };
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
  const rt = { ...testRuntime(), emit: (e: AgentStreamEvent) => events.push(e) };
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

test("buildDirectTools: no specialist tools when specialists flag false", () => {
  const tools = buildDirectTools({ zerodha: false, specialists: false });
  assert.equal(
    tools.some((t) => t.def.name === "delegate_to_specialist"),
    false,
  );
});

test("delegate_to_specialist: rejects bad kind and short task without network", async () => {
  const prev = process.env.CURSOR_API_KEY;
  process.env.CURSOR_API_KEY = "test-key-for-tools";
  try {
    const tools = buildDirectTools({ zerodha: false, specialists: true });
    const delegate = tools.find((t) => t.def.name === "delegate_to_specialist");
    assert.ok(delegate);
    const rt = testRuntime();
    const badKind = await delegate.run(
      { kind: "not_a_kind", task: "Compare HDFC Flexi Cap vs Parag Parikh Flexi Cap over 5 years." },
      rt,
    );
    assert.equal(badKind.isError, true);
    const short = await delegate.run({ kind: "mf", task: "too short" }, rt);
    assert.equal(short.isError, true);
  } finally {
    if (prev === undefined) delete process.env.CURSOR_API_KEY;
    else process.env.CURSOR_API_KEY = prev;
  }
});
test("aiAgentsAllowed: fails closed without a list and matches only listed emails", async () => {
  const { aiAgentsAllowed } = await import("@/lib/ai-direct/flag");
  const user = (email: string) => ({ id: "u", email, name: "" }) as import("@/lib/pocketedge/session").PocketedgeUser;
  const prev = process.env.AI_AGENTS_ALLOWED_EMAILS;
  try {
    delete process.env.AI_AGENTS_ALLOWED_EMAILS;
    assert.equal(aiAgentsAllowed(user("a@example.com")), false);
    process.env.AI_AGENTS_ALLOWED_EMAILS = " A@Example.com , b@example.com";
    assert.equal(aiAgentsAllowed(user("a@example.com")), true);
    assert.equal(aiAgentsAllowed(user("c@example.com")), false);
  } finally {
    if (prev === undefined) delete process.env.AI_AGENTS_ALLOWED_EMAILS;
    else process.env.AI_AGENTS_ALLOWED_EMAILS = prev;
  }
});

test("safeErrorText: masks bearer values and long opaque tokens, caps length", async () => {
  const { safeErrorText } = await import("@/lib/ai-direct/cursor");
  const out = safeErrorText(new Error(`HTTP 401: Bearer key_abc123 rejected; token ${"x".repeat(40)} invalid`));
  assert.ok(!out.includes("key_abc123"));
  assert.ok(!out.includes("x".repeat(40)));
  assert.ok(out.includes("HTTP 401"));
  assert.equal(safeErrorText("y".repeat(10), 5).length, 5);
});
