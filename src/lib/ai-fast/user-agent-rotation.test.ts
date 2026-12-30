import assert from "node:assert/strict";
import test from "node:test";

import {
  isUserAgentRotationDue,
  mfUserAgentMaxAgeDays,
} from "@/lib/ai-direct/agents-store";

const ENV_KEY = "AI_FAST_AGENT_MAX_AGE_DAYS";

function withEnv(value: string | undefined, fn: () => void) {
  const prev = process.env[ENV_KEY];
  if (value === undefined) delete process.env[ENV_KEY];
  else process.env[ENV_KEY] = value;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env[ENV_KEY];
    else process.env[ENV_KEY] = prev;
  }
}

test("mfUserAgentMaxAgeDays defaults to 7", () => {
  withEnv(undefined, () => {
    assert.equal(mfUserAgentMaxAgeDays(), 7);
  });
});

test("isUserAgentRotationDue respects max age days", () => {
  const now = new Date("2026-12-20T12:00:00.000Z");
  withEnv("7", () => {
    const sixDaysAgo = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
    assert.equal(isUserAgentRotationDue({ created_at: sixDaysAgo }, now), false);

    const eightDaysAgo = new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000).toISOString();
    assert.equal(isUserAgentRotationDue({ created_at: eightDaysAgo }, now), true);
  });
});