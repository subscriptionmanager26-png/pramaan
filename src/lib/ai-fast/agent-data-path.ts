/** Relative object paths served under /api/agent-data/[token]/… */
export function isAllowedAgentDataPath(path: string): boolean {
  if (path === "mf.sqlite.gz" || path === "manifest.json") return true;
  const m = /^nav\/(\d{2})\.sqlite\.gz$/.exec(path);
  if (!m) return false;
  const n = Number(m[1]);
  return Number.isInteger(n) && n >= 0 && n <= 63;
}