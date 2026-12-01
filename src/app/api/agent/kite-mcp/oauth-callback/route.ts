import { NextResponse } from "next/server";

import { connectKite, kiteLoggedInAs } from "@/lib/zerodha/kite";
import { completeKiteMcpOAuth } from "@/lib/zerodha/kite-mcp-oauth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const preferredRegion = ["bom1"];

function withFlag(path: string, flag: string, extra?: Record<string, string>) {
  const url = path.startsWith("/") && !path.startsWith("//") ? path : "/ai/connections";
  const [pathname, search = ""] = url.split("?");
  const params = new URLSearchParams(search);
  params.set("zerodha", flag);
  if (extra) for (const [k, v] of Object.entries(extra)) params.set(k, v);
  return `${pathname}?${params.toString()}`;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (error) {
    return NextResponse.redirect(new URL(withFlag("/ai/connections", "error", { msg: error }), request.url));
  }
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) {
    return NextResponse.redirect(new URL(withFlag("/ai/connections", "error", { msg: "missing_code" }), request.url));
  }
  try {
    const { userId, returnTo } = await completeKiteMcpOAuth({ code, state });
    await connectKite(userId);
    await kiteLoggedInAs(userId).catch(() => undefined);
    return NextResponse.redirect(new URL(withFlag(returnTo, "ready"), request.url));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "token_exchange_failed";
    return NextResponse.redirect(new URL(withFlag("/ai/connections", "error", { msg }), request.url));
  }
}
