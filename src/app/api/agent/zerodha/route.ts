import { NextResponse } from "next/server";

import { requirePocketedgeAgentUser } from "@/lib/agent/require-pocketedge-user";
import {
  connectKite,
  disconnectKiteWithSession,
  getKiteConnection,
  kiteHoldings,
  kiteLogin,
} from "@/lib/zerodha/kite";
import {
  assertKiteMcpBearerOrConsent,
  KiteMcpConsentRequired,
  KiteMcpUnauthorized,
  restartKiteMcpOAuth,
} from "@/lib/zerodha/kite-mcp-oauth";
import { zerodhaStoreConfigured } from "@/lib/zerodha/supabase";

function kiteConsentResponse(url: string) {
  return NextResponse.json({ ok: true, url, consentRequired: true });
}

function safeReturnTo(raw: unknown) {
  const t = typeof raw === "string" ? raw.trim() : "";
  if (!t.startsWith("/") || t.startsWith("//")) return "/ai/connections";
  return t;
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const preferredRegion = ["bom1"];

export async function POST(request: Request) {
  if (!zerodhaStoreConfigured()) {
    return NextResponse.json(
      { error: { code: "zerodha_unconfigured", message: "Zerodha is not configured on this server." } },
      { status: 503 },
    );
  }
  const auth = await requirePocketedgeAgentUser(request);
  if ("response" in auth) return auth.response;
  const userId = auth.user.id;
  const payload = (await request.json().catch(() => ({}))) as { action?: string; returnTo?: string };
  const action = typeof payload.action === "string" ? payload.action : "";
  const returnTo = safeReturnTo(payload.returnTo);

  try {
    if (action === "connect") {
      try {
        await assertKiteMcpBearerOrConsent(request, userId, returnTo);
      } catch (err) {
        if (err instanceof KiteMcpConsentRequired) return kiteConsentResponse(err.url);
        throw err;
      }
      await connectKite(userId);
      const login = await kiteLogin(userId);
      if ("url" in login) return NextResponse.json({ ok: true, url: login.url });
      return NextResponse.json({ ok: true, loggedInAs: login.loggedInAs });
    }
    if (action === "disconnect") {
      await disconnectKiteWithSession(userId);
      return NextResponse.json({ ok: true });
    }
    if (action === "login") {
      try {
        await assertKiteMcpBearerOrConsent(request, userId, returnTo);
      } catch (err) {
        if (err instanceof KiteMcpConsentRequired) return kiteConsentResponse(err.url);
        throw err;
      }
      const login = await kiteLogin(userId);
      if ("url" in login) return NextResponse.json({ url: login.url });
      return NextResponse.json({ loggedInAs: login.loggedInAs });
    }
    if (action === "holdings") {
      if (!(await getKiteConnection(userId))) {
        return NextResponse.json(
          { error: { code: "zerodha_not_connected", message: "Connect Zerodha first." } },
          { status: 404 },
        );
      }
      try {
        await assertKiteMcpBearerOrConsent(request, userId, returnTo);
      } catch (err) {
        if (err instanceof KiteMcpConsentRequired) return kiteConsentResponse(err.url);
        throw err;
      }
      const result = await kiteHoldings(userId);
      if ("needsLogin" in result) {
        const url = await restartKiteMcpOAuth(request, userId, returnTo);
        return NextResponse.json({
          ok: true,
          url,
          consentRequired: true,
          needsLogin: true,
          error: { code: "zerodha_login_required", message: result.message },
        });
      }
      return NextResponse.json({ ok: true, holdings: result.holdings });
    }
    return NextResponse.json(
      { error: { code: "invalid_action", message: "action must be connect, disconnect, login, or holdings." } },
      { status: 400 },
    );
  } catch (err) {
    if (err instanceof KiteMcpConsentRequired) return kiteConsentResponse(err.url);
    if (err instanceof KiteMcpUnauthorized) {
      const url = await restartKiteMcpOAuth(request, userId, returnTo);
      return kiteConsentResponse(url);
    }
    const message = err instanceof Error ? err.message : "Zerodha action failed.";
    return NextResponse.json({ error: { code: "zerodha_failed", message } }, { status: 502 });
  }
}
