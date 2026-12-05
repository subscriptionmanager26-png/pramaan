import { daysBetweenYmd } from "@/lib/agent-v2/calc/dates";
import { roundRate } from "@/lib/agent-v2/calc/round";

export type Cashflow = { date: string; amount: number };

const DAYS_PER_YEAR = 365;
const NEWTON_MAX_ITER = 50;
const NEWTON_TOL = 1e-10;
const BISECTION_MAX_ITER = 200;
const BISECTION_TOL = 1e-12;

function yearFraction(firstDate: string, date: string): number {
  return daysBetweenYmd(firstDate, date) / DAYS_PER_YEAR;
}

function npv(rate: number, cashflows: Cashflow[]): number {
  if (cashflows.length === 0) return 0;
  const t0 = cashflows[0]!.date;
  let sum = 0;
  for (const cf of cashflows) {
    const t = yearFraction(t0, cf.date);
    sum += cf.amount / Math.pow(1 + rate, t);
  }
  return sum;
}

function npvDerivative(rate: number, cashflows: Cashflow[]): number {
  if (cashflows.length === 0) return 0;
  const t0 = cashflows[0]!.date;
  let sum = 0;
  for (const cf of cashflows) {
    const t = yearFraction(t0, cf.date);
    const factor = Math.pow(1 + rate, -t - 1);
    sum -= cf.amount * t * factor;
  }
  return sum;
}

function hasSignChange(cashflows: Cashflow[]): boolean {
  let hasPos = false;
  let hasNeg = false;
  for (const cf of cashflows) {
    if (cf.amount > 0) hasPos = true;
    if (cf.amount < 0) hasNeg = true;
  }
  return hasPos && hasNeg;
}

function findBisectionBounds(cashflows: Cashflow[]): { lo: number; hi: number } | null {
  let lo = -0.9999;
  let hi = 1;
  let fLo = npv(lo, cashflows);
  let fHi = npv(hi, cashflows);

  if (fLo === 0) return { lo, hi: lo };
  if (fHi === 0) return { lo: hi, hi };

  if (fLo * fHi < 0) return { lo, hi };

  let expandedHi = hi;
  for (let i = 0; i < 40; i++) {
    expandedHi *= 2;
    const f = npv(expandedHi, cashflows);
    if (fLo * f < 0) return { lo, hi: expandedHi };
    if (Number.isFinite(f) && Math.abs(f) < 1e-7) return { lo: expandedHi, hi: expandedHi };
  }
  return null;
}

function bisection(cashflows: Cashflow[], lo: number, hi: number): number | null {
  let a = lo;
  let b = hi;
  let fa = npv(a, cashflows);
  let fb = npv(b, cashflows);
  if (fa * fb > 0) return null;

  for (let i = 0; i < BISECTION_MAX_ITER; i++) {
    const mid = (a + b) / 2;
    const fm = npv(mid, cashflows);
    if (Math.abs(fm) < BISECTION_TOL || (b - a) / 2 < BISECTION_TOL) return mid;
    if (fa * fm < 0) {
      b = mid;
      fb = fm;
    } else {
      a = mid;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

function newton(cashflows: Cashflow[], guess: number): number | null {
  let rate = guess;
  for (let i = 0; i < NEWTON_MAX_ITER; i++) {
    const f = npv(rate, cashflows);
    if (Math.abs(f) < NEWTON_TOL) return rate;
    const df = npvDerivative(rate, cashflows);
    if (df === 0 || !Number.isFinite(df)) return null;
    const next = rate - f / df;
    if (!Number.isFinite(next) || next <= -1) return null;
    if (Math.abs(next - rate) < NEWTON_TOL) return next;
    rate = next;
  }
  return null;
}

export type XirrResult = { ok: true; rate: number } | { ok: false; error: string };

/** Annual internal rate of return (Excel-style XIRR, actual/365). */
export function xirr(cashflows: Cashflow[]): XirrResult {
  if (cashflows.length < 2) {
    return { ok: false, error: "at least two cash flows are required" };
  }
  if (!hasSignChange(cashflows)) {
    return { ok: false, error: "cash flows must include both positive and negative amounts" };
  }

  const sorted = [...cashflows].sort((a, b) => a.date.localeCompare(b.date));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.date < sorted[i - 1]!.date) {
      return { ok: false, error: "cash flow dates must be valid YYYY-MM-DD" };
    }
  }

  const guess = 0.1;
  const fromNewton = newton(sorted, guess);
  if (fromNewton != null && Math.abs(npv(fromNewton, sorted)) < 1e-6) {
    return { ok: true, rate: roundRate(fromNewton) };
  }

  const bounds = findBisectionBounds(sorted);
  if (bounds == null) {
    return { ok: false, error: "could not bracket XIRR; cash flows may not yield a unique rate" };
  }

  const fromBisect = bisection(sorted, bounds.lo, bounds.hi);
  if (fromBisect == null || Math.abs(npv(fromBisect, sorted)) > 1e-5) {
    return { ok: false, error: "XIRR did not converge" };
  }
  return { ok: true, rate: roundRate(fromBisect) };
}