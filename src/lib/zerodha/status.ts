import { getKiteConnection, kiteLoggedInAs, kiteSessionStatus } from "@/lib/zerodha/kite";

/** Connections slice — wealth-web style: no deployment-wide "authorize server" gate for Zerodha. */
export async function zerodhaConnectionsView(userId: string) {
  const kiteConn = await getKiteConnection(userId);
  let loggedInAs: string | null = null;
  let sessionActive = false;
  if (kiteConn) {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 15_000));
    const snap = await Promise.race([
      (async () => {
        const status = await kiteSessionStatus(userId);
        if (!status.authenticated) return { sessionActive: false, loggedInAs: null as string | null };
        const name = (await kiteLoggedInAs(userId).catch(() => "your account")) ?? "your account";
        return { sessionActive: true, loggedInAs: name };
      })().catch(() => null),
      timeout,
    ]);
    if (snap) {
      sessionActive = snap.sessionActive;
      loggedInAs = snap.loggedInAs;
    }
  }
  return {
    connected: Boolean(kiteConn),
    loggedInAs,
    sessionActive,
  };
}