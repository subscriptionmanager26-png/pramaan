import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { parseCursorSseBlocks, parseRecordedCursorStream, stripRecordedStreamPrefix } from "@/lib/ai-fast/cursor-fast";

test("parse recorded Cursor SSE sample", () => {
  const samplePath = path.join(process.cwd(), "src/lib/ai-fast/fixtures/cursor-stream-sample.txt");
  const raw = readFileSync(samplePath, "utf8");
  const events = parseRecordedCursorStream(raw);

  assert.ok(events.some((e) => e.kind === "running"));

  const tools = events.filter((e) => e.kind === "tool");
  const running = tools.filter((e) => e.phase === "running");
  const completed = tools.filter((e) => e.phase === "completed");
  assert.ok(running.length >= 1);
  assert.ok(completed.length >= 1);
  // Deduped: one running + one completed per call in the sample's main shell call
  assert.equal(running.length, 1);
  assert.equal(completed.length, 1);
  assert.ok(typeof running[0]?.command === "string" && running[0].command.includes("scheme_name"));

  const firstToolCompletedIdx = events.findIndex((e) => e.kind === "tool" && e.phase === "completed");
  const textAfter = events.slice(firstToolCompletedIdx + 1).filter((e) => e.kind === "text");
  assert.ok(textAfter.length > 0);
  const joined = textAfter.map((e) => (e.kind === "text" ? e.text : "")).join("");
  assert.ok(joined.length > 20);

  assert.ok(events.some((e) => e.kind === "turn_end"));
});
test("dedupe holds when frames arrive one network chunk at a time", () => {
  const raw = readFileSync(path.join(process.cwd(), "src/lib/ai-fast/fixtures/cursor-stream-sample.txt"), "utf8");
  const blocks = raw.split("\n").map(stripRecordedStreamPrefix).join("\n").split("\n\n");
  const seen = new Map();
  const events = blocks.flatMap((b) => [...parseCursorSseBlocks([b], seen)]);
  const running = events.filter((e) => e.kind === "tool" && e.phase === "running");
  const completed = events.filter((e) => e.kind === "tool" && e.phase === "completed");
  assert.equal(running.length, 1);
  assert.equal(completed.length, 1);
});
