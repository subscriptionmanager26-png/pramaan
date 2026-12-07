import assert from "node:assert/strict";
import test from "node:test";

import { formatToolChipLabel, toolActionLabel, toolInputDetail } from "@/components/agent-v2/tool-labels";
import type { DynamicToolUIPart } from "ai";

test("toolActionLabel maps known tools", () => {
  assert.equal(toolActionLabel("get_stock_quotes"), "Checked quotes");
  assert.equal(toolActionLabel("search_news"), "Searched news");
});

test("toolActionLabel humanizes unknown tools", () => {
  assert.equal(toolActionLabel("fetch_something_new"), "Fetch something new");
});

test("toolInputDetail counts symbols", () => {
  assert.equal(toolInputDetail({ symbols: ["RELIANCE", "TCS", "INFY"] }), "3 symbols");
  assert.equal(toolInputDetail({ ticker: "HDFCBANK" }), "HDFCBANK");
});

test("formatToolChipLabel joins action and detail", () => {
  const part: DynamicToolUIPart = {
    type: "dynamic-tool",
    toolName: "get_stock_quotes",
    toolCallId: "t1",
    state: "output-available",
    input: { symbols: ["RELIANCE", "TCS", "INFY"] },
    output: { ok: true },
  };
  assert.equal(formatToolChipLabel(part), "Checked quotes · 3 symbols");
});