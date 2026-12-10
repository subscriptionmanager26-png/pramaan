import type { PocketedgeUser } from "@/lib/pocketedge/session";

export function aiDirectChatEnabled(): boolean {
  return process.env.AI_DIRECT_CHAT === "1";
}

export function aiDirectAllowed(user: PocketedgeUser): boolean {
  const allowed = (process.env.AI_DIRECT_CHAT_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  // Production fails closed: without an allow-list nobody gets the prototype.
  if (allowed.length === 0) return process.env.NODE_ENV !== "production";
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && allowed.includes(email));
}
