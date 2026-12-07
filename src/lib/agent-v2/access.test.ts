import assert from "node:assert/strict";
import test from "node:test";

import { isAgentV2Allowed } from "@/lib/agent-v2/access";

function withList(value: string | undefined, fn: () => void) {
  const prev = process.env.AGENT_V2_ALLOWED_EMAILS;
  if (value === undefined) delete process.env.AGENT_V2_ALLOWED_EMAILS;
  else process.env.AGENT_V2_ALLOWED_EMAILS = value;
  try {
    fn();
  } finally {
    if (prev === undefined) delete process.env.AGENT_V2_ALLOWED_EMAILS;
    else process.env.AGENT_V2_ALLOWED_EMAILS = prev;
  }
}

test("access: no list allows every signed-in user", () => {
  withList(undefined, () => assert.equal(isAgentV2Allowed({ id: "1", email: "a@example.com" }), true));
  withList("", () => assert.equal(isAgentV2Allowed({ id: "2" }), true));
});

test("access: an optional list narrows access, case-insensitive", () => {
  withList("Admin@Example.com, other@test.io", () => {
    assert.equal(isAgentV2Allowed({ id: "1", email: "admin@example.com" }), true);
    assert.equal(isAgentV2Allowed({ id: "2", email: "nope@test.io" }), false);
    assert.equal(isAgentV2Allowed({ id: "3" }), false);
  });
});
