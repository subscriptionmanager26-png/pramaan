import type { PocketedgeUser } from "@/lib/pocketedge/session";

/**
 * Every signed-in PocketEdge user may use agent v2 (sign-in is enforced by the routes).
 * Optional AGENT_V2_ALLOWED_EMAILS (comma list, case-insensitive) narrows access, e.g. during an incident.
 */
export function isAgentV2Allowed(user: PocketedgeUser): boolean {
  const allowed = (process.env.AGENT_V2_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && allowed.includes(email));
}
