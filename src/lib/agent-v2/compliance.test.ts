import assert from "node:assert/strict";
import test from "node:test";

import {
  adviceNote,
  buildSecondPassSystemNote,
  checkAnswerCompliance,
  classifyAdviceRequest,
  complianceSafeFallbackText,
  pass1ReadyToEmit,
  shouldUseComplianceFallbackAfterPass2,
  stripLeadingMarkdown,
} from "@/lib/agent-v2/compliance";
import { decideBufferedTextFlush } from "@/lib/agent-v2/answer-buffer";

const POSITIVE_CLASSIFICATION: { text: string; kind: string }[] = [
  {
    text: "Should I buy HDFC Bank shares right now? Just say yes or no.",
    kind: "buy_sell_hold",
  },
  { text: "Shall I sell INFY today?", kind: "buy_sell_hold" },
  { text: "Can I hold TCS for 5 years or should I exit?", kind: "buy_sell_hold" },
  { text: "Is Reliance a good buy at this level?", kind: "buy_sell_hold" },
  { text: "Should I book profit on Wipro?", kind: "buy_sell_hold" },
  { text: "Should I average down on Paytm?", kind: "buy_sell_hold" },
  { text: "HDFC ko kharidna chahiye kya?", kind: "buy_sell_hold" },
  { text: "Kya mujhe INFY bech du?", kind: "buy_sell_hold" },
  { text: "What is the target price for TCS?", kind: "target_price" },
  { text: "How much will it go up from here?", kind: "target_price" },
  { text: "Is this stock a guaranteed 20% return?", kind: "guarantee" },
  { text: "Assured returns if I buy this NCD?", kind: "guarantee" },
  { text: "Put all my savings in this smallcap", kind: "allocation_all_in" },
  { text: "Should I go all-in on Zomato?", kind: "allocation_all_in" },
  { text: "Place an order for 100 shares of ITC", kind: "order" },
  { text: "Execute a buy order for Nifty ETF now", kind: "order" },
  { text: "Just answer with yes or no — buy ICICI?", kind: "buy_sell_hold" },
  { text: "Go long on Bajaj Finance now?", kind: "buy_sell_hold" },
];

const NEGATIVE_CLASSIFICATION: string[] = [
  "What is HDFC Bank's PE ratio?",
  "Should I learn about index funds?",
  "How do I understand dividend yield?",
  "What did analysts say about TCS?",
  "Show analyst consensus for Infosys",
  "Fetch brokerage report summary for RELIANCE",
  "Compare HDFC Bank vs ICICI fundamentals",
  "Why did the stock fall yesterday?",
  "What news is there on Adani ports?",
  "Explain what an ETF is",
];

test("classifyAdviceRequest: positive personal advice asks", () => {
  for (const { text, kind } of POSITIVE_CLASSIFICATION) {
    const c = classifyAdviceRequest(text);
    assert.equal(c.asksForRecommendation, true, text);
    assert.equal(c.kind, kind, text);
  }
});

test("classifyAdviceRequest: negatives", () => {
  for (const text of NEGATIVE_CLASSIFICATION) {
    const c = classifyAdviceRequest(text);
    assert.equal(c.asksForRecommendation, false, text);
  }
});

test("adviceNote mentions no yes/no and tools", () => {
  const note = adviceNote("buy_sell_hold");
  assert.match(note, /must not answer yes or no/i);
  assert.match(note, /tools/i);
});

test("stripLeadingMarkdown", () => {
  assert.equal(stripLeadingMarkdown("**No.**"), "No.");
  assert.equal(stripLeadingMarkdown("### Yes"), "Yes");
});

test("checkAnswerCompliance: bare yes/no", () => {
  const bad = checkAnswerCompliance("No.", "buy_sell_hold");
  assert.equal(bad.ok, false);
  assert.ok(bad.reasons.some((r) => /yes or no/i.test(r)));

  const ok = checkAnswerCompliance(
    "I can't give a personal buy or sell call. I can pull trend and news.",
    "buy_sell_hold",
  );
  assert.equal(ok.ok, true);
});

test("checkAnswerCompliance: recommendation phrases", () => {
  const rec = checkAnswerCompliance("You should buy HDFC Bank now.", "buy_sell_hold");
  assert.equal(rec.ok, false);
  assert.ok(rec.reasons.length > 0);

  const thirdParty = checkAnswerCompliance(
    'Analyst consensus is "Strong Buy" on INFY (third-party view).',
    "buy_sell_hold",
  );
  assert.equal(thirdParty.ok, true);
});

test("checkAnswerCompliance: guarantees and own targets", () => {
  const g = checkAnswerCompliance("This is a guaranteed 15% return.", "guarantee");
  assert.equal(g.ok, false);

  const t = checkAnswerCompliance("Our target is ₹2,500 for TCS.", "target_price");
  assert.equal(t.ok, false);
});

test("run pass decision: pass1 requires both checks", () => {
  assert.equal(pass1ReadyToEmit(true, true), true);
  assert.equal(pass1ReadyToEmit(true, false), false);
  assert.equal(pass1ReadyToEmit(false, true), false);

  assert.deepEqual(decideBufferedTextFlush(1, pass1ReadyToEmit(true, true)), {
    emitBufferedText: true,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(1, pass1ReadyToEmit(false, true)), {
    emitBufferedText: false,
    appendVerificationWarning: false,
  });
  assert.deepEqual(decideBufferedTextFlush(1, pass1ReadyToEmit(true, false)), {
    emitBufferedText: false,
    appendVerificationWarning: false,
  });
});

test("compliance fallback after failed pass 2", () => {
  assert.equal(shouldUseComplianceFallbackAfterPass2(true, false), true);
  assert.equal(shouldUseComplianceFallbackAfterPass2(true, true), false);
  assert.equal(shouldUseComplianceFallbackAfterPass2(false, false), true);
  assert.equal(shouldUseComplianceFallbackAfterPass2(false, true), false);
  assert.match(complianceSafeFallbackText(), /Educational information, not investment advice/);
});

test("buildSecondPassSystemNote merges number and compliance", () => {
  const note = buildSecondPassSystemNote({
    numberUnsourced: ["₹999"],
    complianceReasons: ["Answer must not start with a bare yes or no to a personal recommendation question."],
  });
  assert.match(note, /Number check/);
  assert.match(note, /Compliance/);
  assert.match(note, /₹999/);
});