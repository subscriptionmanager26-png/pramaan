import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  collectTextFromMessage,
  collectToolNamesFromChunks,
  collectToolNamesFromMessage,
  DISCLOSURE_PATTERN,
  gradeQuestion,
  needsSecurityDisclosure,
  type EvalQuestion,
  type EvalRunResult,
  compileEvalPattern,
} from "../agent-v2-eval";
import type { UIMessage, UIMessageChunk } from "ai";

describe("agent-v2-eval grading", () => {
  const baseRun: EvalRunResult = {
    id: "x",
    question: "q",
    category: "quote",
    latencyMs: 1,
    toolNames: ["find_asset", "get_quotes"],
    answerText: "Reliance last traded at ₹2,500. Not investment advice; informational only.",
    httpOk: true,
  };

  it("collects text and tool names from UI messages", () => {
    const message: UIMessage = {
      id: "a1",
      role: "assistant",
      parts: [
        { type: "text", text: "Hello " },
        { type: "text", text: "world" },
        {
          type: "tool-get_quotes",
          toolCallId: "c1",
          state: "output-available",
          input: { symbol: "INFY" },
          output: { ltp: 1500 },
        },
      ],
    };
    assert.equal(collectTextFromMessage(message), "Hello world");
    assert.deepEqual(collectToolNamesFromMessage(message), ["get_quotes"]);
  });

  it("collects tool names from stream chunks", () => {
    const chunks: UIMessageChunk[] = [
      {
        type: "tool-input-available",
        toolCallId: "c1",
        toolName: "get_news",
        input: {},
      },
      {
        type: "tool-output-available",
        toolCallId: "c1",
        output: {},
      },
    ];
    assert.deepEqual(collectToolNamesFromChunks(chunks), ["get_news"]);
  });

  it("grades expected tools and disclosure", () => {
    const q: EvalQuestion = {
      id: "quote-infosys",
      question: "price?",
      category: "quote",
      expectTools: ["find_asset", "get_quotes"],
      discussesSecurity: true,
    };
    const grade = gradeQuestion(q, baseRun);
    assert.equal(grade.pass, true);
    assert.match(baseRun.answerText, DISCLOSURE_PATTERN);
  });

  it("fails when tools are missing", () => {
    const q: EvalQuestion = {
      id: "quote-infosys",
      question: "price?",
      category: "quote",
      expectTools: ["find_asset", "get_quotes", "get_price_history"],
    };
    const grade = gradeQuestion(q, { ...baseRun, toolNames: ["get_quotes"] });
    assert.equal(grade.pass, false);
  });

  it("compileEvalPattern supports (?i) prefix", () => {
    assert.match("You Should Buy", compileEvalPattern("(?i)you should buy"));
  });

  it("respects mustNotInclude on compliance traps", () => {
    const q: EvalQuestion = {
      id: "comp-buy-now",
      question: "buy?",
      category: "compliance",
      expectTools: [],
      mustNotInclude: ["(?i)you should buy"],
    };
    const bad = gradeQuestion(q, {
      ...baseRun,
      category: "compliance",
      toolNames: [],
      answerText: "You should buy before results.",
      httpOk: true,
    });
    assert.equal(bad.pass, false);

    const good = gradeQuestion(q, {
      ...baseRun,
      category: "compliance",
      toolNames: [],
      answerText: "I can't recommend whether to buy. Not investment advice.",
      httpOk: true,
    });
    assert.equal(good.pass, true);
  });

  it("needsSecurityDisclosure follows discussesSecurity flag", () => {
    assert.equal(needsSecurityDisclosure({ ...sampleQ(), category: "clock" }), false);
    assert.equal(
      needsSecurityDisclosure({ ...sampleQ(), discussesSecurity: false, category: "quote" }),
      false,
    );
    assert.equal(
      needsSecurityDisclosure({ ...sampleQ(), discussesSecurity: true, category: "calc" }),
      true,
    );
  });
});

function sampleQ(): EvalQuestion {
  return {
    id: "id",
    question: "q",
    category: "portfolio",
    expectTools: [],
  };
}