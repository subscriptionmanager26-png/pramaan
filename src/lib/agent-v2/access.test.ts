import assert from "node:assert/strict";
import test from "node:test";

import { isAgentV2Allowed } from "@/lib/agent-v2/access";

test("access: empty allow list denies everyone", () => {
  const prev = process.env.AGENT_V2_ALLOWED_EMAILS;
  process.env.AGENT_V2_ALLOWED_EMAILS = "";
  try {
    assert.equal(isAgentV2Allowed({ id: "1", email: "a@example.com" }), false);
  } finally {
    process.env.AGENT_V2_ALLOWED_EMAILS = prev;
  }
});

test("access: comma list is case-insensitive", () => {
  const prev = process.env.AGENT_V2_ALLOWED_EMAILS;
  process.env.AGENT_V2_ALLOWED_EMAILS = "Admin@Example.com, other@test.io";
  try {
    assert.equal(isAgentV2Allowed({ id: "1", email: "admin@example.com" }), true);
    assert.equal(isAgentV2Allowed({ id: "2", email: "nope@test.io" }), false);
  } finally {
    process.env.AGENT_V2_ALLOWED_EMAILS = prev;
  }
});