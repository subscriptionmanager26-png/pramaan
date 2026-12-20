import assert from "node:assert/strict";
import test from "node:test";

import { aiFastAgentAllowed } from "@/lib/ai-direct/flag";

const USER_IDS = "AI_FAST_AGENT_USER_IDS";
const API_KEY = "CURSOR_API_KEY";

function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const key of [USER_IDS, API_KEY]) {
    prev[key] = process.env[key];
  }
  try {
    for (const [key, value] of Object.entries(vars)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    fn();
  } finally {
    for (const key of [USER_IDS, API_KEY]) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  }
}

test("aiFastAgentAllowed fails closed when unset", () => {
  withEnv({ [USER_IDS]: undefined, [API_KEY]: "test-key" }, () => {
    assert.equal(
      aiFastAgentAllowed({ id: "11111111-1111-1111-1111-111111111111", email: "a@b.c" }),
      false,
    );
  });
});

test("aiFastAgentAllowed requires cursor key", () => {
  withEnv(
    {
      [USER_IDS]: "11111111-1111-1111-1111-111111111111",
      [API_KEY]: undefined,
    },
    () => {
      assert.equal(
        aiFastAgentAllowed({ id: "11111111-1111-1111-1111-111111111111", email: "a@b.c" }),
        false,
      );
    },
  );
});

test("aiFastAgentAllowed allows listed user id", () => {
  withEnv(
    {
      [USER_IDS]: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee,11111111-1111-1111-1111-111111111111",
      [API_KEY]: "test-key",
    },
    () => {
      assert.equal(
        aiFastAgentAllowed({ id: "11111111-1111-1111-1111-111111111111", email: "a@b.c" }),
        true,
      );
    },
  );
});