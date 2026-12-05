import type { PocketedgeUser } from "@/lib/pocketedge/session";

/** Allow-list for agent v2; empty env list means nobody. */
export function isAgentV2Allowed(user: PocketedgeUser): boolean {
  const raw = process.env.AGENT_V2_ALLOWED_EMAILS ?? "";
  const allowed = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return false;
  const email = user.email?.trim().toLowerCase();
  if (!email) return false;
  return allowed.includes(email);
}