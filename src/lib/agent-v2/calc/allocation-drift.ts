import { roundMoney } from "@/lib/agent-v2/calc/round";

export type CurrentBucket = { name: string; value: number };
export type TargetBucket = { name: string; pct: number };

export type DriftRow = {
  name: string;
  currentPct: number;
  targetPct: number;
  driftPp: number;
  rebalanceInr: number;
};

export type AllocationDriftOutput = {
  totalInr: number;
  buckets: DriftRow[];
};

export function allocationDrift(
  current: CurrentBucket[],
  target: TargetBucket[],
): AllocationDriftOutput {
  const targetPct = new Map<string, number>();
  let targetSum = 0;
  for (const t of target) {
    if (t.pct < 0) throw new Error("target percentages must be non-negative");
    targetSum += t.pct;
    targetPct.set(t.name, (targetPct.get(t.name) ?? 0) + t.pct);
  }
  if (Math.abs(targetSum - 100) > 0.01) {
    throw new Error("target percentages must sum to 100");
  }

  const currentVal = new Map<string, number>();
  let total = 0;
  for (const c of current) {
    if (c.value < 0) throw new Error("current values must be non-negative");
    total += c.value;
    currentVal.set(c.name, (currentVal.get(c.name) ?? 0) + c.value);
  }

  const names = new Set([...targetPct.keys(), ...currentVal.keys()]);
  const buckets: DriftRow[] = [];

  for (const name of [...names].sort()) {
    const value = currentVal.get(name) ?? 0;
    const tgt = targetPct.get(name) ?? 0;
    const currentPct = total > 0 ? (value / total) * 100 : 0;
    const driftPp = currentPct - tgt;
    const rebalanceInr = total > 0 ? ((tgt - currentPct) / 100) * total : 0;
    buckets.push({
      name,
      currentPct: roundMoney(currentPct),
      targetPct: roundMoney(tgt),
      driftPp: roundMoney(driftPp),
      rebalanceInr: roundMoney(rebalanceInr),
    });
  }

  return {
    totalInr: roundMoney(total),
    buckets,
  };
}