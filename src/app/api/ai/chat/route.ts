import { NextResponse } from "next/server";

import { aiAgentsAllowed, aiDirectAllowed, aiDirectChatEnabled, aiFastAgentAllowed } from "@/lib/ai-direct/flag";
import { isMfAdvisorThread } from "@/lib/ai-fast/thread";
import { runFastMfChat } from "@/lib/ai-fast/run-fast";
import { cursorConfigured } from "@/lib/ai-direct/cursor";
import { settleThread } from "@/lib/ai-direct/delegate";
import { listThreadMessages } from "@/lib/ai-direct/store";
import { runDirectChat } from "@/lib/ai-direct/run";
import { isValidThreadId } from "@/lib/agent/thread-id";
import { accessTokenFromRequest, pocketedgeUserFromRequest } from "@/lib/pocketedge/session";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function notFound() {
  return NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function GET(request: Request) {
  if (!aiDirectChatEnabled()) return notFound();

  const user = await pocketedgeUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!aiDirectAllowed(user)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const accessToken = accessTokenFromRequest(request);
  if (!accessToken) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(request.url);
  // Access probe: the UI shows the toggle only when this returns 200.
  if (url.searchParams.get("access") === "1") return NextResponse.json({ allowed: true });
  const threadId = url.searchParams.get("threadId") ?? "";
  if (!isValidThreadId(threadId)) {
    return NextResponse.json({ error: "invalid_thread" }, { status: 400 });
  }

  try {
    const ctx = { userId: user.id, accessToken, now: new Date() };
    if (cursorConfigured() && aiAgentsAllowed(user)) {
      try {
        await settleThread(ctx, threadId);
      } catch (e) {
        console.error("[ai-direct] settleThread failed", e instanceof Error ? e.message : e);
      }
    }
    const messages = await listThreadMessages(ctx, threadId);
    return NextResponse.json({ messages });
  } catch (e) {
    console.error("[ai-direct] history load failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "history_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!aiDirectChatEnabled()) return notFound();

  const user = await pocketedgeUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!aiDirectAllowed(user)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const accessToken = accessTokenFromRequest(request);
  if (!accessToken) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { threadId?: string; advisorId?: string; text?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const threadId = typeof body.threadId === "string" ? body.threadId : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const advisorId = typeof body.advisorId === "string" && body.advisorId.trim() ? body.advisorId.trim() : "default";

  if (!isValidThreadId(threadId)) {
    return NextResponse.json({ error: "invalid_thread" }, { status: 400 });
  }
  if (text.length < 1 || text.length > 8000) {
    return NextResponse.json({ error: "invalid_text" }, { status: 400 });
  }

  const now = new Date();
  const ctx = { userId: user.id, accessToken, now };
  if (aiFastAgentAllowed(user) && isMfAdvisorThread(advisorId, threadId)) {
    return runFastMfChat({
      ctx,
      user,
      threadId,
      advisorId,
      text,
      signal: request.signal,
    });
  }
  return runDirectChat({
    ctx,
    user,
    threadId,
    advisorId,
    text,
    signal: request.signal,
  });
}