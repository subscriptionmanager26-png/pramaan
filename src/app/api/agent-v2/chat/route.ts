import { NextResponse } from "next/server";
import type { UIMessage } from "ai";

import { isAgentV2Allowed } from "@/lib/agent-v2/access";
import { chooseAgentRoute, lastUserMessageText, runAgent } from "@/lib/agent-v2/run";
import { accessTokenFromRequest, pocketedgeUserFromRequest } from "@/lib/pocketedge/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_MESSAGES = 40;

export async function POST(request: Request) {
  const user = await pocketedgeUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isAgentV2Allowed(user)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const accessToken = accessTokenFromRequest(request);
  if (!accessToken) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { messages?: UIMessage[] };
  try {
    body = (await request.json()) as { messages?: UIMessage[] };
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages : [];
  if (messages.length === 0) {
    return NextResponse.json({ error: "messages_required" }, { status: 400 });
  }
  if (messages.length > MAX_MESSAGES) {
    return NextResponse.json({ error: "too_many_messages" }, { status: 400 });
  }

  const route = chooseAgentRoute(lastUserMessageText(messages));
  const now = new Date();

  return runAgent({
    messages,
    route,
    ctx: {
      userId: user.id,
      accessToken,
      now,
    },
  });
}