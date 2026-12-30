import { clearPocketedgeAuthHeaderCache } from "@/lib/pocketedge/auth-headers";

import { setPostAuthRedirect } from "./auth-storage";
import { getPocketedgeSupabase } from "./supabase-browser";

const BOT_UA = /bot|crawl|spider|slurp|facebookexternalhit|meta-externalagent|meta-webindexer|bytespider|headless|lighthouse|preview/i;

/**
 * Only ask the server for a session when one can exist: a real browser that holds a Supabase
 * auth cookie (`sb-<ref>-auth-token`, possibly chunked as `.0`, `.1`). Bots and signed-out
 * visitors were calling /api/pocketedge/session on every page view.
 */
function mightHaveServerSession(): boolean {
  if (typeof document === "undefined" || typeof navigator === "undefined") return false;
  if (BOT_UA.test(navigator.userAgent)) return false;
  return document.cookie.split(";").some((c) => /^\s*sb-[^=]*-auth-token(\.\d+)?=/.test(c));
}

/** Align browser client with HttpOnly/cookie session after server OAuth or cross-tab login. */
export async function hydratePocketedgeSessionFromCookie(): Promise<boolean> {
  if (!mightHaveServerSession()) return false;
  const res = await fetch("/api/pocketedge/session", { credentials: "include" });
  if (!res.ok) return false;
  const body = (await res.json()) as { ok?: boolean; access_token?: string; refresh_token?: string };
  if (!body.ok || !body.access_token) return false;
  const supabase = getPocketedgeSupabase();
  const { error } = await supabase.auth.setSession({
    access_token: body.access_token,
    refresh_token: body.refresh_token ?? "",
  });
  if (!error) clearPocketedgeAuthHeaderCache();
  return !error;
}

/** Server-side OAuth start so PKCE verifier is stored in cookies (safe for account switching). */
export function signInWithGoogleOnPramaan() {
  const returnTo = window.location.href.split("#")[0];
  const qs = new URLSearchParams({ returnTo });
  window.location.assign(`/api/auth/google?${qs.toString()}`);
}

/** Same Google account as pocketedge.in — opens native sign-in on www. */
export function openPocketedgeLogin() {
  setPostAuthRedirect(window.location.href.split("#")[0]);
  window.location.href = "/ai";
}
