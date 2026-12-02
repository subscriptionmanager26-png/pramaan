import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";

import { toAiSdkTools } from "@/lib/agent-v2/adapters/ai-sdk";
import { defineTool, ok, type ToolContext, type ToolResult } from "@/lib/agent-v2/types";

const ctx: ToolContext = {
  userId: "user-1",
  accessToken: "token",
  now: new Date("2026-06-01T10:00:00.000Z"),
};

test("adapter validates input, records result, returns ToolResult", async () => {
  const fake = defineTool({
    name: "fake_echo",
    description: "Echo a value",
    input: z.object({ value: z.number() }),
    execute: async (input) => ok({ echo: input.value }, null, { name: "test" }),
  });

  const recorded: ToolResult[] = [];
  const set = toAiSdkTools([fake], ctx, (r) => recorded.push(r));
  const toolDef = set.fake_echo;
  assert.ok(toolDef);
  assert.equal(typeof toolDef.execute, "function");

  const out = (await toolDef.execute!({ value: 42 }, {} as never)) as ToolResult<{ echo: number }>;
  assert.equal(out.ok, true);
  if (out.ok) assert.equal(out.data.echo, 42);
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0]?.ok, true);

  const bad = (await toolDef.execute!({ value: "nope" }, {} as never)) as ToolResult;
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.error, /^Invalid tool input: /);
    assert.match(bad.error, /value/);
  }
  assert.equal(recorded.length, 2);
});