import assert from "node:assert/strict";
import test from "node:test";

import { decideBufferedTextFlush, isTextStreamPart } from "@/lib/agent-v2/answer-buffer";
import { pass1ReadyToEmit } from "@/lib/agent-v2/compliance";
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

test("buffer: text parts are buffered; tool/step parts are not", () => {
  assert.equal(isTextStreamPart({ type: "text-start", id: "a" }), true);
  assert.equal(isTextStreamPart({ type: "text-delta", id: "a", delta: "x" }), true);
  assert.equal(isTextStreamPart({ type: "text-end", id: "a" }), true);
  assert.equal(isTextStreamPart({ type: "start-step" }), false);
  assert.equal(isTextStreamPart({ type: "tool-input-start", toolCallId: "1", toolName: "x" }), false);
});

test("buffer: flush policy after number check passes", () => {
  assert.deepEqual(decideBufferedTextFlush(1, true), {
    emitBufferedText: true,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(1, pass1ReadyToEmit(true, false)), {
    emitBufferedText: false,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(1, false), {
    emitBufferedText: false,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(2, true), {
    emitBufferedText: true,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(2, false), {
    emitBufferedText: true,
    appendVerificationWarning: true,
  });
});