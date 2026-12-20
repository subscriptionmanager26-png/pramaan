import assert from "node:assert/strict";
import test from "node:test";

import { buildTurnPrompt, FAST_MF_GUIDE } from "@/lib/ai-fast/guide";

const R2_ENVS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
] as const;

function withR2(enabled: boolean, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const key of R2_ENVS) {
    prev[key] = process.env[key];
  }
  try {
    if (enabled) {
      process.env.R2_ACCOUNT_ID = "a";
      process.env.R2_ACCESS_KEY_ID = "k";
      process.env.R2_SECRET_ACCESS_KEY = "s";
      process.env.R2_BUCKET = "b";
    } else {
      for (const key of R2_ENVS) delete process.env[key];
    }
    fn();
  } finally {
    for (const key of R2_ENVS) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  }
}

test("buildTurnPrompt without R2: new vs follow-up", () => {
  withR2(false, () => {
    const neu = buildTurnPrompt({
      isNewAgent: true,
      question: "Best ELSS?",
      conversationTitle: "ELSS chat",
    });
    assert.ok(neu.startsWith(FAST_MF_GUIDE.slice(0, 40)));
    assert.ok(neu.includes("## Question\nBest ELSS?"));
    assert.ok(!neu.includes("DATA="));

    const follow = buildTurnPrompt({
      isNewAgent: false,
      question: "And fees?",
      conversationTitle: "ELSS chat",
    });
    assert.ok(follow.startsWith("Conversation: ELSS chat\n"));
    assert.ok(follow.includes("Re-query fund data before quoting any number"));
    assert.ok(follow.endsWith("## Question\nAnd fees?"));
    assert.ok(!follow.includes("DATA="));
  });
});

test("buildTurnPrompt with R2: DATA line and titles", () => {
  withR2(true, () => {
    const dataUrl = "https://www.pocketedge.in/api/agent-data/tok";
    const neu = buildTurnPrompt({
      isNewAgent: true,
      question: "Compare flexi cap",
      conversationTitle: "Flexi thread",
      dataUrl,
      userSummary: "- Likes direct plans",
    });
    assert.ok(neu.includes("DATA=https://www.pocketedge.in/api/agent-data/tok"));
    assert.ok(neu.includes("Conversation: Flexi thread"));
    assert.ok(neu.includes("## What you know about this user"));
    assert.ok(/re-query fund data before quoting/i.test(neu));
    assert.ok(neu.includes("## Question\nCompare flexi cap"));

    const follow = buildTurnPrompt({
      isNewAgent: false,
      question: "Sharpe ratio?",
      conversationTitle: "Flexi thread",
      dataUrl,
    });
    assert.ok(!follow.includes("PocketEdge fast MF analyst"));
    assert.ok(follow.includes("DATA="));
    assert.ok(follow.includes("Conversation: Flexi thread"));
    assert.ok(follow.includes("## Question\nSharpe ratio?"));
  });
});
test("R2 guide lists the funds columns the agent must query", () => {
  withR2(true, () => {
    const neu = buildTurnPrompt({
      isNewAgent: true,
      question: "q",
      conversationTitle: "t",
      dataUrl: "https://x/api/agent-data/tok",
    });
    for (const col of ["ret_3y_pct", "sharpe_3y", "ter_pct", "sebi_category", "rank_ret_1y_category_pctile"]) {
      assert.ok(neu.includes(col), col);
    }
  });
});
