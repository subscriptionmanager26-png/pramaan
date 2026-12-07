import { daysBetweenYmd } from "@/lib/agent-v2/calc/dates";
import { roundRate } from "@/lib/agent-v2/calc/round";

export function cagr(startValue: number, endValue: number, years: number): number {
  if (startValue <= 0) throw new Error("start value must be positive");
  if (years <= 0) throw new Error("years must be positive");
  if (endValue < 0) throw new Error("end value must be non-negative");
  const rate = Math.pow(endValue / startValue, 1 / years) - 1;
  return roundRate(rate);
}

export function cagrFromDates(
  startValue: number,
  endValue: number,
  startDate: string,
  endDate: string,
): number {
  const days = daysBetweenYmd(startDate, endDate);
  if (days === 0) throw new Error("start and end dates must be different");
  const years = days / 365;
  return cagr(startValue, endValue, years);
}