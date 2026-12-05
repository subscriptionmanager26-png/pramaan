/** Parse YYYY-MM-DD as UTC midnight for deterministic day math. */
export function parseYmd(ymd: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) throw new Error(`invalid date: ${ymd}`);
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) throw new Error(`invalid date: ${ymd}`);
  return new Date(Date.UTC(y, mo - 1, d));
}

export function formatYmd(d: Date): string {
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

/** Calendar days between two YYYY-MM-DD strings (end − start). */
export function daysBetweenYmd(startYmd: string, endYmd: string): number {
  const start = parseYmd(startYmd).getTime();
  const end = parseYmd(endYmd).getTime();
  if (end < start) throw new Error("end date must be on or after start date");
  return Math.round((end - start) / 86_400_000);
}

/** Indian financial year label for a sale date, e.g. 2024-07-23 -> 2024-25. */
export function financialYearForDate(sellYmd: string): string {
  const d = parseYmd(sellYmd);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (m >= 3) return `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  return `${y - 1}-${String(y % 100).padStart(2, "0")}`;
}

/** True if sellYmd falls in the given FY string (e.g. 2024-25). */
export function dateInFinancialYear(sellYmd: string, fy: string): boolean {
  const match = /^(\d{4})-(\d{2})$/.exec(fy);
  if (!match) throw new Error(`invalid financial year: ${fy}`);
  const startYear = Number(match[1]);
  const fyStart = `${startYear}-04-01`;
  const fyEnd = `${startYear + 1}-03-31`;
  return sellYmd >= fyStart && sellYmd <= fyEnd;
}

/** Sell date is strictly after buy date + 12 calendar months (listed equity / equity MF). */
export function isLongTermHolding(buyYmd: string, sellYmd: string): boolean {
  const buy = parseYmd(buyYmd);
  const threshold = new Date(
    Date.UTC(buy.getUTCFullYear() + 1, buy.getUTCMonth(), buy.getUTCDate()),
  );
  const sell = parseYmd(sellYmd);
  return sell.getTime() > threshold.getTime();
}