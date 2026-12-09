import type { PocketedgeUser } from "@/lib/pocketedge/session";

export function aiDirectChatEnabled(): boolean {
  return process.env.AI_DIRECT_CHAT === "1";
}

export function aiDirectAllowed(user: PocketedgeUser): boolean {
  const allowed = (process.env.AI_DIRECT_CHAT_ALLOWED_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.length === 0) return true;
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && allowed.includes(email));
}

export function aiDirectModel(): string {
  return process.env.AI_DIRECT_CHAT_MODEL?.trim() || "claude-sonnet-5-5";
}

export type AiDirectEffort = "low" | "medium" | "high";

export function aiDirectEffort(): AiDirectEffort {
  const raw = (process.env.AI_DIRECT_CHAT_EFFORT ?? "medium").trim().toLowerCase();
  if (raw === "low" || raw === "high") return raw;
  return "medium";
}