import { kiteMcpBearer, KiteMcpUnauthorized } from "@/lib/zerodha/kite-mcp-oauth";
import { clearKiteSession, kiteHttpCall, type ToolResult } from "@/lib/zerodha/kite-mcp-http";
import {
  connectKite,
  disconnectKite,
  getKiteConnection,
  readKiteSessionEnc,
} from "@/lib/zerodha/user-store";

function kiteUrl() {
  return process.env.KITE_MCP_URL?.trim() || "https://mcp.kite.trade/mcp";
}

function toolResultText(result: ToolResult) {
  return (result.content ?? []).map((c) => c.text ?? "").join("\n");
}

/** Hosted Kite MCP: prefer structuredContent, then JSON text in content. */
function readToolData(result: ToolResult): unknown {
  if (result.isError) {
    throw new Error(toolResultText(result) || "Kite request failed");
  }
  if (result.structuredContent != null) return result.structuredContent;
  const text = toolResultText(result).trim();
  if (text) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  const rec = result as ToolResult & Record<string, unknown>;
  if ("data" in rec || "user_id" in rec || "authenticated" in rec || "user_name" in rec) {
    return rec;
  }
  return undefined;
}

export { connectKite, disconnectKite, getKiteConnection };
export type { ToolResult };

export async function kiteSessionStatus(userId: string): Promise<{
  authenticated: boolean;
  expired: boolean;
}> {
  const result = await kiteHttpCall(userId, "session", { mode: "status" });
  const data = readToolData(result) as
    | {
        authenticated?: boolean;
        status?: string;
        kite_session_expired?: boolean;
      }
    | undefined;
  if (!data || typeof data !== "object") {
    return { authenticated: false, expired: true };
  }
  const expired =
    data.kite_session_expired === true || data.authenticated === false || data.status === "expired";
  return { authenticated: data.authenticated === true && !expired, expired };
}

/** Hosted OAuth is the login. Profile comes from `portfolio` mode=profile. */
export async function kiteLogin(userId: string): Promise<{ loggedInAs: string } | { url: string }> {
  if (!(await kiteMcpBearer(userId))) throw new KiteMcpUnauthorized();
  const status = await kiteSessionStatus(userId).catch((err) => {
    if (err instanceof KiteMcpUnauthorized) throw err;
    return null;
  });
  if (status?.expired) throw new KiteMcpUnauthorized();
  const loggedIn = await kiteLoggedInAs(userId).catch((err) => {
    if (err instanceof KiteMcpUnauthorized) throw err;
    return undefined;
  });
  if (loggedIn) return { loggedInAs: loggedIn };
  if (status?.authenticated) return { loggedInAs: "your account" };
  throw new KiteMcpUnauthorized();
}

export async function kiteLoggedInAs(userId: string) {
  const result = await kiteHttpCall(userId, "portfolio", { mode: "profile" });
  const data = readToolData(result) as
    | { user_name?: string; user_shortname?: string; user_id?: string }
    | undefined;
  if (!data || typeof data !== "object") return undefined;
  return data.user_name || data.user_shortname || data.user_id || "your account";
}

const AUTH_EXPIRED =
  /log ?in first|login required|not logged in|session (has )?expired|invalid (access )?token|authorization expired/i;

export type KiteHoldingDraft = {
  ticker: string;
  qty: number;
  avg?: number;
  name?: string;
  source?: string;
  assetType?: string;
};

function asRows(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  if (!raw || typeof raw !== "object") return [];
  const obj = raw as Record<string, unknown>;
  const rowsRaw = obj.data ?? obj.holdings ?? obj.result;
  return Array.isArray(rowsRaw) ? (rowsRaw as Record<string, unknown>[]) : [];
}

function draftFromEquityRow(raw: Record<string, unknown>): KiteHoldingDraft | null {
  const ticker = String(raw.tradingsymbol ?? raw.trading_symbol ?? raw.symbol ?? raw.ticker ?? "")
    .trim()
    .toUpperCase();
  const realised = Number(raw.realised_quantity ?? 0);
  const t1 = Number(raw.t1_quantity ?? 0);
  const qty = Number(
    raw.quantity ?? raw.qty ?? (Number.isFinite(realised) || Number.isFinite(t1) ? realised + t1 : 0),
  );
  if (!ticker || !Number.isFinite(qty) || qty <= 0) return null;
  const avg = Number(raw.average_price ?? raw.average ?? raw.avg ?? raw.avgPrice);
  const name = typeof raw.name === "string" ? raw.name.trim() : undefined;
  const draft: KiteHoldingDraft = { ticker, qty, source: "zerodha", assetType: "equity" };
  if (Number.isFinite(avg) && avg > 0) draft.avg = avg;
  if (name) draft.name = name;
  return draft;
}

function draftFromMfRow(raw: Record<string, unknown>): KiteHoldingDraft | null {
  const ticker = String(raw.tradingsymbol ?? raw.trading_symbol ?? raw.isin ?? "")
    .trim()
    .toUpperCase();
  const qty = Number(raw.quantity ?? raw.qty ?? 0);
  if (!ticker || !Number.isFinite(qty) || qty <= 0) return null;
  const avg = Number(raw.average_price ?? raw.average ?? raw.avg);
  const fund = typeof raw.fund === "string" ? raw.fund.trim() : undefined;
  const name = fund || (typeof raw.name === "string" ? raw.name.trim() : undefined);
  const folio = raw.folio != null && String(raw.folio).trim() ? String(raw.folio).trim() : "";
  const key = folio ? `${ticker}:${folio}` : ticker;
  return {
    ticker: key,
    qty,
    source: "zerodha",
    assetType: "fund",
    ...(Number.isFinite(avg) && avg > 0 ? { avg } : {}),
    ...(name ? { name } : {}),
  };
}

async function fetchEquityHoldingRows(userId: string): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = [];
  let from = 0;
  for (let page = 0; page < 50; page++) {
    const result = await kiteHttpCall(userId, "portfolio", {
      mode: "holdings",
      type: "full",
      from,
      limit: 100,
    });
    const payload = readToolData(result);
    const pageRows = asRows(payload);
    rows.push(...pageRows);
    const pagination =
      payload && typeof payload === "object"
        ? (payload as { pagination?: { has_more?: boolean; returned?: number } }).pagination
        : undefined;
    const returned = pagination?.returned;
    if (!pagination?.has_more) break;
    if (!Number.isInteger(returned) || !returned || returned <= 0) break;
    from += returned;
  }
  return rows;
}

export async function kiteHoldings(
  userId: string,
): Promise<{ holdings: KiteHoldingDraft[] } | { needsLogin: true; message: string }> {
  if (!(await getKiteConnection(userId))) {
    throw new Error("Zerodha is not connected.");
  }

  const status = await kiteSessionStatus(userId).catch((err) => {
    if (err instanceof KiteMcpUnauthorized) throw err;
    return null;
  });
  if (status && !status.authenticated) {
    return {
      needsLogin: true,
      message: "Your Zerodha session expired. Connect Zerodha again.",
    };
  }

  const byKey = new Map<string, KiteHoldingDraft>();
  try {
    for (const raw of await fetchEquityHoldingRows(userId)) {
      const draft = draftFromEquityRow(raw);
      if (draft) byKey.set(draft.ticker, draft);
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (AUTH_EXPIRED.test(msg) || err instanceof KiteMcpUnauthorized) {
      return { needsLogin: true, message: "Your Zerodha session expired. Connect Zerodha again." };
    }
    throw err;
  }

  try {
    const mfResult = await kiteHttpCall(userId, "mutual_funds", { mode: "holdings" });
    for (const raw of asRows(readToolData(mfResult))) {
      const draft = draftFromMfRow(raw);
      if (draft) byKey.set(draft.ticker, draft);
    }
  } catch {
    // equity-only ok
  }

  return { holdings: [...byKey.values()] };
}

export async function disconnectKiteWithSession(userId: string) {
  const sessionId = await readKiteSessionEnc(userId).catch(() => undefined);
  if (sessionId) {
    const bearer = await kiteMcpBearer(userId).catch(() => undefined);
    await fetch(kiteUrl(), {
      method: "DELETE",
      headers: {
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        "Mcp-Session-Id": sessionId,
      },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => undefined);
  }
  await kiteHttpCall(userId, "session", { mode: "logout" }).catch(() => undefined);
  await clearKiteSession(userId);
  await disconnectKite(userId);
}
