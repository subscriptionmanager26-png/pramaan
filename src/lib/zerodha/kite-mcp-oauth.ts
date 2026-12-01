import crypto from "node:crypto";

import { getZerodhaSupabaseAdmin, zerodhaStoreConfigured, ZERODHA_STORE_TABLE } from "@/lib/zerodha/supabase";
import {
  clearKiteAccessToken,
  readKiteAccessToken,
  saveKiteAccessToken,
} from "@/lib/zerodha/user-store";

/** Shared DCR client_id only. User tokens live on pe:zerodha:{userId}. */
const CONFIG_ROW = "pa:config:kite-mcp-oauth";
const AUTHORITY = "https://mcp.kite.trade";
const MCP_RESOURCE = "https://mcp.kite.trade/mcp";
const POCKETEDGE_CALLBACK_PATH = "/api/agent/kite-mcp/oauth-callback";

type StoredKiteMcpOAuth = {
  kind: "kite_mcp_oauth";
  clientId?: string;
  registeredRedirectUris?: string;
};

type PendingKiteOAuth = {
  kind: "kite_oauth_pending";
  userId: string;
  codeVerifier: string;
  redirectUri: string;
  returnTo: string;
  at: number;
};

function trimUrl(base: string) {
  return base.replace(/\/$/, "");
}

function siteOrigins(): string[] {
  const out = new Set<string>();
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.POCKETEDGE_PUBLIC_URL?.trim() ||
    process.env.NEXT_PUBLIC_POCKETEDGE_AI_URL?.replace(/\/ai\/?$/, "") ||
    "https://www.pocketedge.in";
  if (fromEnv) out.add(trimUrl(fromEnv));
  return [...out];
}

function addPocketedgeCallbackOrigin(uris: Set<string>, origin: string) {
  const base = trimUrl(origin);
  if (!base.startsWith("http")) return;
  uris.add(`${base}${POCKETEDGE_CALLBACK_PATH}`);
  try {
    const u = new URL(base);
    const host = u.hostname;
    if (host.startsWith("www.")) {
      uris.add(`${u.protocol}//${host.slice(4)}${POCKETEDGE_CALLBACK_PATH}`);
    } else if (!host.includes("localhost")) {
      uris.add(`${u.protocol}//www.${host}${POCKETEDGE_CALLBACK_PATH}`);
    }
  } catch {
    // ignore
  }
}

export function kiteMcpRedirectUris(extra?: string[]): string[] {
  const uris = new Set<string>();
  for (const origin of siteOrigins()) addPocketedgeCallbackOrigin(uris, origin);
  const more = process.env.KITE_MCP_EXTRA_REDIRECT_URIS?.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean);
  if (more?.length) for (const u of more) uris.add(trimUrl(u));
  if (extra?.length) {
    for (const u of extra) {
      const t = u?.trim();
      if (t?.startsWith("http")) uris.add(trimUrl(t));
    }
  }
  return [...uris];
}

function pickRedirectUri(preferred: string | undefined, registered: string[]) {
  if (preferred?.startsWith("http")) {
    const base = trimUrl(preferred);
    if (registered.includes(base)) return base;
    if (base.endsWith(POCKETEDGE_CALLBACK_PATH)) return base;
  }
  return registered[0];
}

function pkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto.createHash("sha256").update(codeVerifier).digest("base64url");
  return { codeVerifier, codeChallenge };
}

function pendingRowId(state: string) {
  return `pe:kite-oauth-pending:${state}`;
}

function safeReturnTo(raw: string | undefined) {
  const t = raw?.trim() || "/ai/connections";
  if (!t.startsWith("/") || t.startsWith("//")) return "/ai/connections";
  return t;
}

async function readConfig(): Promise<StoredKiteMcpOAuth | null> {
  if (!zerodhaStoreConfigured()) return null;
  const supabase = getZerodhaSupabaseAdmin();
  const { data, error } = await supabase.from(ZERODHA_STORE_TABLE).select("data").eq("id", CONFIG_ROW).maybeSingle();
  if (error) throw error;
  const row = data?.data as StoredKiteMcpOAuth | undefined;
  return row?.kind === "kite_mcp_oauth" ? row : null;
}

async function writeConfig(row: StoredKiteMcpOAuth) {
  if (!zerodhaStoreConfigured()) throw new Error("Supabase store is required for Kite MCP OAuth.");
  const supabase = getZerodhaSupabaseAdmin();
  const { error } = await supabase.from(ZERODHA_STORE_TABLE).upsert({
    id: CONFIG_ROW,
    data: row,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function writePending(state: string, pending: PendingKiteOAuth) {
  const supabase = getZerodhaSupabaseAdmin();
  const { error } = await supabase.from(ZERODHA_STORE_TABLE).upsert({
    id: pendingRowId(state),
    data: pending,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function readPending(state: string): Promise<PendingKiteOAuth | null> {
  const supabase = getZerodhaSupabaseAdmin();
  const { data, error } = await supabase.from(ZERODHA_STORE_TABLE).select("data").eq("id", pendingRowId(state)).maybeSingle();
  if (error) throw error;
  const row = data?.data as PendingKiteOAuth | undefined;
  return row?.kind === "kite_oauth_pending" ? row : null;
}

async function deletePending(state: string) {
  const supabase = getZerodhaSupabaseAdmin();
  await supabase.from(ZERODHA_STORE_TABLE).delete().eq("id", pendingRowId(state));
}

async function clientId(extraRedirect?: string): Promise<string> {
  const env = process.env.KITE_MCP_OAUTH_CLIENT_ID?.trim();
  if (env) return env;
  const redirectUris = kiteMcpRedirectUris(extraRedirect ? [extraRedirect] : undefined);
  const redirectKey = redirectUris.slice().sort().join("|");
  const row = await readConfig();
  if (row?.clientId && row.registeredRedirectUris === redirectKey) return row.clientId;
  const res = await fetch(`${AUTHORITY}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      client_name: "PocketEdge",
      redirect_uris: redirectUris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code"],
      response_types: ["code"],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { client_id?: string; error?: string };
  if (!res.ok || !body.client_id) {
    throw new Error(body.error || `Kite MCP client registration failed (HTTP ${res.status}).`);
  }
  await writeConfig({
    kind: "kite_mcp_oauth",
    clientId: body.client_id,
    registeredRedirectUris: redirectKey,
  });
  return body.client_id;
}

export async function kiteMcpBearer(userId?: string): Promise<string | undefined> {
  const env = process.env.KITE_MCP_BEARER?.trim();
  if (env) return env;
  if (!userId) return undefined;
  return readKiteAccessToken(userId);
}

export async function beginKiteMcpOAuth(opts: {
  userId: string;
  redirectUri?: string;
  returnTo?: string;
}): Promise<{ url: string }> {
  const preferred = opts.redirectUri?.trim();
  const id = await clientId(preferred);
  const registered = kiteMcpRedirectUris(preferred ? [preferred] : undefined);
  const redirectUri = pickRedirectUri(preferred, registered);
  if (!redirectUri) throw new Error("No Kite OAuth redirect URI configured.");
  const { codeVerifier, codeChallenge } = pkcePair();
  const state = crypto.randomBytes(16).toString("base64url");
  const params = new URLSearchParams({
    response_type: "code",
    client_id: id,
    redirect_uri: redirectUri,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    scope: "default",
    resource: MCP_RESOURCE,
  });
  await writePending(state, {
    kind: "kite_oauth_pending",
    userId: opts.userId,
    codeVerifier,
    redirectUri,
    returnTo: safeReturnTo(opts.returnTo),
    at: Date.now(),
  });
  return { url: `${AUTHORITY}/authorize?${params.toString()}` };
}

export async function completeKiteMcpOAuth(input: { code: string; state: string }): Promise<{
  userId: string;
  returnTo: string;
}> {
  const pending = await readPending(input.state);
  if (!pending) {
    throw new Error("OAuth state mismatch — start login again.");
  }
  if (Date.now() - pending.at > 15 * 60_000) {
    await deletePending(input.state);
    throw new Error("OAuth session expired — start login again.");
  }
  const id = (await readConfig())?.clientId || (await clientId());
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: id,
    code: input.code,
    redirect_uri: pending.redirectUri,
    code_verifier: pending.codeVerifier,
    resource: MCP_RESOURCE,
  });
  const res = await fetch(`${AUTHORITY}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    const detail = json.error_description || json.error || `HTTP ${res.status}`;
    throw new Error(`Kite MCP token exchange failed: ${detail}`);
  }
  const expiresIn = Number(json.expires_in);
  const expiresAt =
    Date.now() + (Number.isFinite(expiresIn) && expiresIn > 0 ? expiresIn * 1000 : 7 * 24 * 3600_000);
  await saveKiteAccessToken(pending.userId, json.access_token, expiresAt);
  await deletePending(input.state);
  return { userId: pending.userId, returnTo: pending.returnTo };
}

export async function kiteMcpAuthErrorMessage() {
  if (!zerodhaStoreConfigured()) {
    return "Zerodha is not configured (missing Supabase store on PocketEdge).";
  }
  return undefined;
}

/** Thrown when mcp.kite.trade needs the user to complete hosted OAuth (Allow + Kite login). */
export class KiteMcpConsentRequired extends Error {
  readonly code = "kite_mcp_consent_required" as const;

  constructor(readonly url: string) {
    super("Kite app consent required");
    this.name = "KiteMcpConsentRequired";
  }
}

/** Bearer missing or rejected (401). Caller should restart OAuth. */
export class KiteMcpUnauthorized extends Error {
  readonly code = "kite_mcp_unauthorized" as const;

  constructor() {
    super("Kite MCP authorization expired");
    this.name = "KiteMcpUnauthorized";
  }
}

export function kiteMcpOAuthCallbackUrl(request: Request) {
  return new URL("/api/agent/kite-mcp/oauth-callback", request.url).toString();
}

export async function assertKiteMcpBearerOrConsent(
  request: Request,
  userId: string,
  returnTo?: string,
): Promise<void> {
  if (await kiteMcpBearer(userId)) return;
  const { url } = await beginKiteMcpOAuth({
    userId,
    redirectUri: kiteMcpOAuthCallbackUrl(request),
    returnTo,
  });
  throw new KiteMcpConsentRequired(url);
}

export async function restartKiteMcpOAuth(request: Request, userId: string, returnTo?: string): Promise<string> {
  await clearKiteAccessToken(userId);
  const { url } = await beginKiteMcpOAuth({
    userId,
    redirectUri: kiteMcpOAuthCallbackUrl(request),
    returnTo,
  });
  return url;
}
