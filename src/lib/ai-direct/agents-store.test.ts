import assert from "node:assert/strict";
import test from "node:test";

import { isAgentStale, specialistMaxAgeHours } from "@/lib/ai-direct/agents-store";

const ENV_KEY = "AI_AGENT_MAX_AGE_HOURS";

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

test("specialistMaxAgeHours defaults to 20 when unset", () => {
  withEnv(undefined, () => {
    assert.equal(specialistMaxAgeHours(), 20);
  });
});

test("specialistMaxAgeHours reads valid positive env", () => {
  withEnv("48", () => {
    assert.equal(specialistMaxAgeHours(), 48);
  });
});

test("specialistMaxAgeHours ignores invalid or non-positive values", () => {
  withEnv("0", () => {
    assert.equal(specialistMaxAgeHours(), 20);
  });
  withEnv("-5", () => {
    assert.equal(specialistMaxAgeHours(), 20);
  });
  withEnv("not-a-number", () => {
    assert.equal(specialistMaxAgeHours(), 20);
  });
});

test("isAgentStale: missing or invalid created_at is stale", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");
  withEnv("20", () => {
    assert.equal(isAgentStale({ created_at: "" }, now), true);
    assert.equal(isAgentStale({ created_at: "not-a-date" }, now), true);
  });
});

test("isAgentStale: fresh within max age, stale at or beyond", () => {
  const now = new Date("2026-12-19T12:00:00.000Z");
  withEnv("20", () => {
    const nineteenHoursAgo = new Date(now.getTime() - 19 * 60 * 60 * 1000).toISOString();
    assert.equal(isAgentStale({ created_at: nineteenHoursAgo }, now), false);

    const twentyHoursAgo = new Date(now.getTime() - 20 * 60 * 60 * 1000).toISOString();
    assert.equal(isAgentStale({ created_at: twentyHoursAgo }, now), true);

    const older = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
    assert.equal(isAgentStale({ created_at: older }, now), true);
  });
});