import assert from "node:assert/strict";
import test from "node:test";

import { isAllowedAgentDataPath } from "@/lib/ai-fast/agent-data-path";

test("agent data path allowlist", () => {
  assert.equal(isAllowedAgentDataPath("mf.sqlite.gz"), true);
  assert.equal(isAllowedAgentDataPath("manifest.json"), true);
  assert.equal(isAllowedAgentDataPath("nav/00.sqlite.gz"), true);
  assert.equal(isAllowedAgentDataPath("nav/63.sqlite.gz"), true);
  assert.equal(isAllowedAgentDataPath("nav/64.sqlite.gz"), false);
  assert.equal(isAllowedAgentDataPath("nav/7.sqlite.gz"), false);
  assert.equal(isAllowedAgentDataPath("../mf.sqlite.gz"), false);
  assert.equal(isAllowedAgentDataPath("secrets.json"), false);
});