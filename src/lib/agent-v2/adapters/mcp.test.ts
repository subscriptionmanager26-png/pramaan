import assert from "node:assert/strict";
import test from "node:test";

import { z } from "zod";

import {
  mcpInputJsonSchema,
  mcpInputSchemaForAgentTool,
  runAgentToolForMcp,
  toolResultToMcpCallResult,
} from "@/lib/agent-v2/adapters/mcp";
import { defineTool, fail, ok, type ToolContext } from "@/lib/agent-v2/types";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token-1",
  now: new Date("2026-01-15T12:00:00.000Z"),
};

test("mcpInputSchemaForAgentTool preserves zod and emits JSON Schema", () => {
  const input = z.object({
    symbol: z.string().describe("Ticker"),
    limit: z.number().int().optional(),
  });
  const preserved = mcpInputSchemaForAgentTool(input);
  assert.equal(preserved, input);
  const jsonSchema = mcpInputJsonSchema(input);
  assert.equal(jsonSchema.type, "object");
  assert.ok(jsonSchema.properties && typeof jsonSchema.properties === "object");
  assert.ok("symbol" in (jsonSchema.properties as Record<string, unknown>));
});

test("toolResultToMcpCallResult marks ToolErr as isError", () => {
  const out = toolResultToMcpCallResult(fail("not found"));
  assert.equal(out.isError, true);
  const parsed = JSON.parse(out.content[0]!.text) as { ok: boolean; error?: string };
  assert.equal(parsed.ok, false);
  assert.equal(parsed.error, "not found");
});

test("toolResultToMcpCallResult serializes ToolOk without isError", () => {
  const out = toolResultToMcpCallResult(
    ok({ rows: [] }, "2026-01-15T00:00:00.000Z", { name: "test.source" }),
  );
  assert.equal(out.isError, undefined);
  const parsed = JSON.parse(out.content[0]!.text) as { ok: boolean; data: { rows: unknown[] } };
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.data.rows, []);
});

test("runAgentToolForMcp covers ok and fail execute paths", async () => {
  const echo = defineTool({
    name: "test_echo",
    description: "echo",
    input: z.object({ q: z.string() }),
    execute: async ({ q }) => ok({ q }, null, { name: "test" }),
  });
  const broken = defineTool({
    name: "test_boom",
    description: "boom",
    input: z.object({}),
    execute: async () => fail("broken"),
  });
  const throws = defineTool({
    name: "test_throw",
    description: "throw",
    input: z.object({}),
    execute: async () => {
      throw new Error("secret stack");
    },
  });

  const good = await runAgentToolForMcp(echo, { q: "hi" }, ctx);
  assert.equal(good.isError, undefined);
  assert.match(good.content[0]!.text, /"q":"hi"/);

  const bad = await runAgentToolForMcp(broken, {}, ctx);
  assert.equal(bad.isError, true);
  assert.match(bad.content[0]!.text, /broken/);
  assert.doesNotMatch(bad.content[0]!.text, /stack/i);

  const caught = await runAgentToolForMcp(throws, {}, ctx);
  assert.equal(caught.isError, true);
  assert.match(caught.content[0]!.text, /Tool failed unexpectedly/);
});