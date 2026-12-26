import crypto from "node:crypto";

function base64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64url");
}

function decodeBase64url(input: string): Buffer | null {
  try {
    return Buffer.from(input, "base64url");
  } catch {
    return null;
  }
}

function tokenSigningKey(): Buffer {
  const secret = process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "";
  return crypto.createHmac("sha256", secret).update("pocketedge-agent-data-token-v1").digest();
}

/** Short-lived HMAC token for agent-data URLs (no R2 credentials in the VM). */
export function makeDataToken(ttlSeconds = 900, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const expPart = base64url(String(exp));
  const sig = crypto.createHmac("sha256", tokenSigningKey()).update(String(exp)).digest();
  return `${expPart}.${base64url(sig)}`;
}

export function verifyDataToken(token: string, now = Date.now()): boolean {
  if (!token || typeof token !== "string") return false;
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return false;
  const expPart = token.slice(0, dot);
  const sigPart = token.slice(dot + 1);
  const expBuf = decodeBase64url(expPart);
  const sigBuf = decodeBase64url(sigPart);
  if (!expBuf || !sigBuf) return false;
  const expStr = expBuf.toString("utf8");
  if (!/^\d+$/.test(expStr)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= Math.floor(now / 1000)) return false;

  const expected = crypto.createHmac("sha256", tokenSigningKey()).update(expStr).digest();
  if (expected.length !== sigBuf.length) return false;
  return crypto.timingSafeEqual(expected, sigBuf);
}