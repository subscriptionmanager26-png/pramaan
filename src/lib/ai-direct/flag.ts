import type { PocketedgeUser } from "@/lib/pocketedge/session";

export function aiDirectChatEnabled(): boolean {
  return process.env.AI_DIRECT_CHAT === "1";
}

function emailList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function aiDirectAllowed(user: PocketedgeUser): boolean {
  const allowed = emailList("AI_DIRECT_CHAT_ALLOWED_EMAILS");
  // Production fails closed: without an allow-list nobody gets the prototype.
  if (allowed.length === 0) return process.env.NODE_ENV !== "production";
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && allowed.includes(email));
}

/**
 * Specialist cloud agents cost Cursor credits per run, so they have their own allow-list and always
 * fail closed: with AI_AGENTS_ALLOWED_EMAILS unset, nobody gets them, in any environment.
 */
export function aiAgentsAllowed(user: PocketedgeUser): boolean {
  const email = user.email?.trim().toLowerCase();
  return Boolean(email && emailList("AI_AGENTS_ALLOWED_EMAILS").includes(email));
}
