import assert from "node:assert/strict";
import test from "node:test";

import { cardBlock, chartBlock, tableBlock } from "@/lib/ai-direct/ui-blocks";

test("tableBlock: requires columns", () => {
  const r = tableBlock({ rows: [] });
  assert.ok("error" in r);
});

test("tableBlock: accepts valid table", () => {
  const r = tableBlock({
    columns: [{ key: "sym", label: "Symbol" }],
    rows: [{ sym: "INFY" }],
  });
  assert.ok("block" in r);
  assert.equal(r.block.kind, "table");
});

test("chartBlock: requires series and data", () => {
  const r = chartBlock({ x_key: "date", series: [], data: [] });
  assert.ok("error" in r);
});

test("chartBlock: accepts valid chart", () => {
  const r = chartBlock({
    x_key: "date",
    series: [{ key: "v", label: "Value" }],
    data: [{ date: "2024-01-01", v: 1 }],
  });
  assert.ok("block" in r);
  assert.equal(r.block.kind, "chart");
});

test("cardBlock: requires title", () => {
  assert.ok("error" in cardBlock({}));
});

test("cardBlock: accepts title", () => {
  const r = cardBlock({ title: "Hello" });
  assert.ok("block" in r);
  assert.equal(r.block.kind, "card");
});