import { NextResponse } from "next/server";

import { requirePocketedgeAgentUser } from "@/lib/agent/require-pocketedge-user";
import { beginKiteMcpOAuth, kiteMcpBearer, kiteMcpOAuthCallbackUrl } from "@/lib/zerodha/kite-mcp-oauth";
import { zerodhaStoreConfigured } from "@/lib/zerodha/supabase";

export const dynamic = "force-dynamic";

function wantsJsonResponse(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "json") return true;
  return (request.headers.get("accept") || "").includes("application/json");
}

function authRequestFrom(request: Request, formToken?: string) {
  const headers = new Headers(request.headers);
  const token = formToken?.trim();
  if (token && !headers.get("authorization")) headers.set("authorization", `Bearer ${token}`);
  return new Request(request.url, { headers, method: "GET" });
}

function returnToFrom(request: Request, form?: FormData | null) {
  const fromForm = String(form?.get("returnTo") || "").trim();
  const fromQuery = new URL(request.url).searchParams.get("returnTo")?.trim() || "";
  const raw = fromForm || fromQuery || "/ai/connections";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/ai/connections";
  return raw;
}

async function startKiteMcpOAuth(request: Request, form?: FormData | null) {
  const jsonOut = wantsJsonResponse(request);
  if (!zerodhaStoreConfigured()) {
    return NextResponse.json({ error: "zerodha_store_unconfigured" }, { status: 503 });
  }
  const auth = await requirePocketedgeAgentUser(request);
  if ("response" in auth) return auth.response;

  const bearer = await kiteMcpBearer(auth.user.id);
  if (bearer) {
    if (jsonOut) return NextResponse.json({ ready: true });
    return NextResponse.redirect(new URL("/ai/connections?zerodha=ready", request.url));
  }

  try {
    const { url } = await beginKiteMcpOAuth({
      userId: auth.user.id,
      redirectUri: kiteMcpOAuthCallbackUrl(request),
      returnTo: returnToFrom(request, form),
    });
    if (jsonOut) return NextResponse.json({ ready: false, url });
    return NextResponse.redirect(url);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start Kite MCP OAuth.";
    return NextResponse.json({ error: { message } }, { status: 502 });
  }
}

export async function GET(request: Request) {
  return startKiteMcpOAuth(request);
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const formToken = String(form?.get("access_token") || "");
  return startKiteMcpOAuth(authRequestFrom(request, formToken), form);
}
