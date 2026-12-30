import assert from "node:assert/strict";
import test from "node:test";

import { makeDataToken, verifyDataToken } from "@/lib/ai-fast/data-token";

const KEY = "R2_SECRET_ACCESS_KEY";

function withSecret(secret: string | undefined, fn: () => void) {
  const prev = process.env[KEY];
  try {
    if (secret === undefined) delete process.env[KEY];
    else process.env[KEY] = secret;
    fn();
  } finally {
    if (prev === undefined) delete process.env[KEY];
    else process.env[KEY] = prev;
  }
}

test("data token round trip", () => {
  withSecret("test-secret", () => {
    const now = 1_700_000_000_000;
    const token = makeDataToken(900, now);
    assert.equal(verifyDataToken(token, now), true);
    assert.equal(verifyDataToken(token, now + 899_000), true);
  });
});

test("data token rejects expired", () => {
  withSecret("test-secret", () => {
    const now = 1_700_000_000_000;
    const token = makeDataToken(10, now);
    assert.equal(verifyDataToken(token, now + 11_000), false);
  });
});

test("data token rejects tamper", () => {
  withSecret("test-secret", () => {
    const token = makeDataToken(900);
    const tampered = token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");
    assert.equal(verifyDataToken(tampered), false);
  });
});

test("data token rejects malformed", () => {
  withSecret("test-secret", () => {
    assert.equal(verifyDataToken(""), false);
    assert.equal(verifyDataToken("nodot"), false);
    assert.equal(verifyDataToken("!!!.!!!"), false);
  });
});