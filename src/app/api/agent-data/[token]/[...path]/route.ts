import { NextResponse } from "next/server";

import { isAllowedAgentDataPath } from "@/lib/ai-fast/agent-data-path";
import { verifyDataToken } from "@/lib/ai-fast/data-token";
import { presignR2Get, r2Configured } from "@/lib/ai-fast/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ token: string; path: string[] }> };

export async function GET(_request: Request, { params }: Params) {
  if (!r2Configured()) {
    return new NextResponse(null, { status: 404 });
  }

  const { token, path: segments } = await params;
  if (!verifyDataToken(token)) {
    return new NextResponse(null, { status: 403 });
  }

  const relativePath = (segments ?? []).join("/");
  if (!relativePath || !isAllowedAgentDataPath(relativePath)) {
    return new NextResponse(null, { status: 404 });
  }

  const location = presignR2Get(relativePath, 120);
  return NextResponse.redirect(location, {
    status: 302,
    headers: { "Cache-Control": "no-store" },
  });
}