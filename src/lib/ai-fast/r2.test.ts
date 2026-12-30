import assert from "node:assert/strict";
import test from "node:test";

import {
  encodeRfc3986,
  presignR2Get,
  r2ObjectKey,
  sigV4PresignQuery,
  type SigV4PresignInputs,
} from "@/lib/ai-fast/r2";

const R2_ENVS = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET",
  "R2_PREFIX",
] as const;

function withR2Env(vars: Record<string, string>, fn: () => void) {
  const prev: Record<string, string | undefined> = {};
  for (const key of R2_ENVS) {
    prev[key] = process.env[key];
  }
  try {
    for (const key of R2_ENVS) {
      if (vars[key] !== undefined) process.env[key] = vars[key];
      else delete process.env[key];
    }
    fn();
  } finally {
    for (const key of R2_ENVS) {
      if (prev[key] === undefined) delete process.env[key];
      else process.env[key] = prev[key];
    }
  }
}

test("presignR2Get: deterministic URL and SigV4 query shape", () => {
  withR2Env(
    {
      R2_ACCOUNT_ID: "abc123",
      R2_ACCESS_KEY_ID: "AKIATEST",
      R2_SECRET_ACCESS_KEY: "secretkey",
      R2_BUCKET: "pe-bucket",
      R2_PREFIX: "agent-data/v1",
    },
    () => {
      const now = new Date("2026-01-15T10:30:00.000Z");
      const url = presignR2Get("mf.sqlite.gz", 120, now);
      const parsed = new URL(url);
      assert.equal(parsed.host, "abc123.r2.cloudflarestorage.com");
      assert.equal(parsed.searchParams.get("X-Amz-Algorithm"), "AWS4-HMAC-SHA256");
      const cred = parsed.searchParams.get("X-Amz-Credential");
      assert.ok(cred?.includes("/auto/s3/aws4_request"));
      assert.equal(parsed.searchParams.get("X-Amz-Expires"), "120");
      assert.equal(parsed.searchParams.get("X-Amz-SignedHeaders"), "host");
      const sig = parsed.searchParams.get("X-Amz-Signature");
      assert.match(sig ?? "", /^[0-9a-f]{64}$/);

      const again = presignR2Get("mf.sqlite.gz", 120, now);
      assert.equal(url, again);
    },
  );
});

test("presignR2Get: signature matches recomputed SigV4", () => {
  withR2Env(
    {
      R2_ACCOUNT_ID: "abc123",
      R2_ACCESS_KEY_ID: "AKIATEST",
      R2_SECRET_ACCESS_KEY: "secretkey",
      R2_BUCKET: "pe-bucket",
      R2_PREFIX: "agent-data/v1",
    },
    () => {
      const now = new Date("2026-01-15T10:30:00.000Z");
      const url = presignR2Get("nav/05.sqlite.gz", 120, now);
      const parsed = new URL(url);
      const host = parsed.host;
      const key = r2ObjectKey("nav/05.sqlite.gz");
      const canonicalUri = `/pe-bucket/${key.split("/").map(encodeRfc3986).join("/")}`;
      const amzDate = "20260115T103000Z";
      const inputs: SigV4PresignInputs = {
        method: "GET",
        host,
        canonicalUri,
        expiresSeconds: 120,
        accessKeyId: "AKIATEST",
        secretAccessKey: "secretkey",
        region: "auto",
        service: "s3",
        amzDate,
        dateStamp: "20260115",
      };
      const { signature } = sigV4PresignQuery(inputs);
      assert.equal(parsed.searchParams.get("X-Amz-Signature"), signature);
    },
  );
});