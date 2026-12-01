import type { PortfolioHoldingDraft } from "@/lib/agent/types";
import { pocketedgeAuthHeaders } from "@/lib/pocketedge/auth-headers";

export type ZerodhaLoginResult =
  | { ok: true; url: string }
  | { ok: true; loggedInAs: string }
  | { ok: false; error: string };

export type ZerodhaHoldingsResult =
  | { ok: true; holdings: PortfolioHoldingDraft[] }
  | { ok: false; error: string; needsLogin?: boolean; needsConnect?: boolean };

/**
 * One-click Kite login: form POST in a new tab (survives popup blockers).
 * The start route redirects the tab to Zerodha — no about:blank, no second click.
 */
export async function openZerodhaLoginTab(action: "connect" | "login"): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const headers = await pocketedgeAuthHeaders();
    const token = headers.Authorization?.replace(/^Bearer\s+/i, "").trim();
    if (!token) return { ok: false, error: "Sign in required." };

    const form = document.createElement("form");
    form.method = "POST";
    form.action = "/api/agent/zerodha/start";
    form.target = "_blank";
    form.rel = "noopener";
    form.style.display = "none";

    const fields: Record<string, string> = {
      action,
      access_token: token,
      returnTo: typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/ai/connections",
    };
    for (const [name, value] of Object.entries(fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
    form.remove();
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not open Zerodha login." };
  }
}

/**
 * Direct Kite MCP holdings pull (same connection as Connect Zerodha).
 * Avoids the portfolio chat agent, which often never called propose_portfolio_holdings.
 */
function currentReturnTo() {
  if (typeof window === "undefined") return "/ai/connections";
  return `${window.location.pathname}${window.location.search}` || "/ai/connections";
}

export async function fetchZerodhaHoldings(): Promise<ZerodhaHoldingsResult> {
  try {
    const headers = await pocketedgeAuthHeaders();
    const res = await fetch("/api/agent/zerodha", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "holdings", returnTo: currentReturnTo() }),
      signal: AbortSignal.timeout(55_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      url?: string;
      consentRequired?: boolean;
      holdings?: PortfolioHoldingDraft[];
      needsLogin?: boolean;
      error?: { code?: string; message?: string } | string;
    };
    const err = json.error;
    const code = typeof err === "object" ? err?.code : typeof err === "string" ? err : undefined;
    const message =
      (typeof err === "object" && err?.message) ||
      (typeof err === "string" ? err : null) ||
      "Could not fetch holdings from Zerodha.";

    if (res.status === 404 || code === "zerodha_not_connected") {
      return { ok: false, needsConnect: true, error: "Connect Zerodha first." };
    }
    if (json.consentRequired && typeof json.url === "string" && /^https:\/\//i.test(json.url)) {
      if (typeof window !== "undefined") window.location.assign(json.url);
      return { ok: false, needsLogin: true, error: "Finish Zerodha login in the tab that opened, then import again." };
    }
    if (res.status === 401 || json.needsLogin || code === "zerodha_login_required") {
      return {
        ok: false,
        needsLogin: true,
        error: typeof message === "string" ? message : "Log in to Zerodha, then try again.",
      };
    }
    if (!res.ok) {
      return { ok: false, error: typeof message === "string" ? message : "Could not fetch holdings from Zerodha." };
    }
    const holdings = Array.isArray(json.holdings)
      ? json.holdings
          .filter(
            (h) =>
              h &&
              typeof h.ticker === "string" &&
              h.ticker.trim() &&
              Number.isFinite(h.qty) &&
              h.qty > 0,
          )
          .map((h) => ({
            ticker: h.ticker.trim().toUpperCase(),
            qty: h.qty,
            ...(h.avg != null && Number.isFinite(h.avg) ? { avg: h.avg } : {}),
            ...(typeof h.name === "string" && h.name.trim() ? { name: h.name.trim() } : {}),
            source: typeof h.source === "string" && h.source.trim() ? h.source.trim().toLowerCase() : "zerodha",
            ...(typeof h.assetType === "string" && h.assetType.trim()
              ? { assetType: h.assetType.trim().toLowerCase() }
              : {}),
          }))
      : [];
    if (!holdings.length) {
      return { ok: false, error: "No equity or mutual fund holdings found in your Zerodha account." };
    }
    return { ok: true, holdings };
  } catch (err) {
    const timedOut =
      err instanceof Error && (err.name === "TimeoutError" || /timeout/i.test(err.message));
    return {
      ok: false,
      error: timedOut
        ? "Zerodha timed out while fetching holdings. Try again in a minute."
        : "Could not fetch holdings from Zerodha.",
    };
  }
}

/** JSON fallback when a form tab cannot be used (tests / embedded). */
export async function requestZerodhaLogin(action: "connect" | "login"): Promise<ZerodhaLoginResult> {
  try {
    const headers = await pocketedgeAuthHeaders();
    const res = await fetch("/api/agent/zerodha", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ action, returnTo: currentReturnTo() }),
      signal: AbortSignal.timeout(55_000),
    });
    const json = (await res.json().catch(() => ({}))) as {
      url?: string;
      loggedInAs?: string;
      consentRequired?: boolean;
      error?: { message?: string } | string;
    };
    if (!res.ok) {
      const err = json.error;
      return {
        ok: false,
        error:
          (typeof err === "object" && err?.message) ||
          (typeof err === "string" ? err : null) ||
          "Zerodha action failed.",
      };
    }
    if (typeof json.url === "string" && /^https:\/\//i.test(json.url)) {
      if (json.consentRequired && typeof window !== "undefined") {
        window.location.assign(json.url);
        return { ok: true, url: json.url };
      }
      return { ok: true, url: json.url };
    }
    if (typeof json.loggedInAs === "string" && json.loggedInAs) {
      return { ok: true, loggedInAs: json.loggedInAs };
    }
    return { ok: false, error: "Zerodha did not return a login link. Try again in a minute." };
  } catch (err) {
    const timedOut =
      err instanceof Error && (err.name === "TimeoutError" || /timeout/i.test(err.message));
    return {
      ok: false,
      error: timedOut
        ? "Zerodha timed out talking to Kite. Try again in a minute."
        : "Zerodha action failed.",
    };
  }
}
