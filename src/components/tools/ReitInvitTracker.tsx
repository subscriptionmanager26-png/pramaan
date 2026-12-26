"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, Loader2, Search } from "lucide-react";
import { ToolsFrame } from "@/components/tools/ToolsFrame";
import {
  formatPct,
  formatVolPct,
  formatYieldPct,
  returnTone,
} from "@/lib/market-tools/reitInvit/metrics";
import type { ReitInvitRow, ReitInvitTrackerPayload } from "@/lib/market-tools/reitInvit/types";

type KindFilter = "all" | "reit" | "invit";
type SortKey =
  | "symbol"
  | "yieldPct"
  | "latestPct"
  | "maxPct"
  | "medianPct"
  | "minPct"
  | "volatilityPct"
  | "maxDrawdownPct";

function SortHeader({
  label,
  active,
  dir,
  onClick,
  align = "left",
}: {
  label: string;
  active: boolean;
  dir: "asc" | "desc";
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 font-semibold ${
        align === "right" ? "w-full justify-end" : ""
      } ${active ? "text-[var(--fv-text)]" : "text-[var(--fv-text-muted)]"}`}
    >
      {label}
      {active ? (
        <span className="text-[12px]">{dir === "asc" ? "↑" : "↓"}</span>
      ) : (
        <ArrowDownUp className="h-3 w-3 opacity-40" aria-hidden strokeWidth={2} />
      )}
    </button>
  );
}

function sortValue(row: ReitInvitRow, key: SortKey): string | number | null {
  if (key === "symbol") return row.symbol;
  if (key === "yieldPct") return row.yieldPct;
  if (key === "latestPct") return row.rolling.latestPct;
  if (key === "maxPct") return row.rolling.maxPct;
  if (key === "medianPct") return row.rolling.medianPct;
  if (key === "minPct") return row.rolling.minPct;
  if (key === "volatilityPct") return row.volatilityPct;
  return row.maxDrawdownPct;
}

export function ReitInvitTracker() {
  const [payload, setPayload] = useState<ReitInvitTrackerPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("yieldPct");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/reit-invit-tracker", { cache: "no-store" });
        const body = (await res.json()) as ReitInvitTrackerPayload & { error?: string };
        if (!res.ok) throw new Error(body.error || "Failed to load REIT/InvIT tracker");
        if (!cancelled) {
          setPayload(body);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load REIT/InvIT tracker");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const items = useMemo(() => payload?.items ?? [], [payload]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = items;
    if (kind !== "all") rows = rows.filter((row) => row.kind === kind);
    if (q) {
      rows = rows.filter(
        (row) =>
          row.symbol.toLowerCase().includes(q) || row.name.toLowerCase().includes(q),
      );
    }
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = sortValue(a, sortKey);
      const bv = sortValue(b, sortKey);
      if (av == null && bv == null) return a.symbol.localeCompare(b.symbol);
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "string" || typeof bv === "string") {
        return dir * String(av).localeCompare(String(bv));
      }
      return dir * (Number(av) - Number(bv));
    });
  }, [items, kind, query, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "symbol" ? "asc" : "desc");
    }
  }

  const counts = {
    all: items.length,
    reit: items.filter((row) => row.kind === "reit").length,
    invit: items.filter((row) => row.kind === "invit").length,
  };

  const meta = loading ? (
    <p className="inline-flex items-center gap-2 fv-caption">
      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
      Loading NSE prices and distributions…
    </p>
  ) : payload?.asOfDate ? (
    <p className="fv-caption">
      NSE closes as of{" "}
      <span className="font-semibold tabular-nums text-[var(--fv-text)]">{payload.asOfDate}</span>
    </p>
  ) : null;

  return (
    <ToolsFrame
      title="REITs & InvITs tracker"
      description="Last 1-year distribution yield, rolling 1-year returns, volatility, and max drawdown from the last 3 calendar years of NSE closes."
      meta={meta}
    >
      {error ? (
        <p className="mb-4 rounded-[16px] bg-[var(--fv-negative)]/8 px-4 py-3 text-sm text-[var(--fv-negative)]">
          {error}
        </p>
      ) : null}

      {payload?.note ? (
        <p className="mb-4 rounded-[16px] bg-black/[0.04] px-4 py-3 text-sm text-[var(--fv-text-secondary)]">
          {payload.note}
        </p>
      ) : null}

      {!error || items.length ? (
        <>
          <div className="mb-4 space-y-3">
            <div className="flex items-center gap-3">
              <label className="relative w-full max-w-[240px]">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--fv-text-muted)]"
                  aria-hidden
                  strokeWidth={2}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search trust or symbol"
                  className="fv-search"
                />
              </label>
              <p className="fv-caption shrink-0 tabular-nums">{filtered.length}</p>
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Trust type">
              {(
                [
                  ["all", "All"],
                  ["reit", "REITs"],
                  ["invit", "InvITs"],
                ] as const
              ).map(([id, label]) => {
                const active = kind === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setKind(id)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition duration-150 ${
                      active
                        ? "bg-[var(--fv-accent)] text-white"
                        : "bg-black/[0.04] text-[var(--fv-text-secondary)] hover:bg-black/[0.06]"
                    }`}
                  >
                    {label}
                    <span
                      className={`ml-1.5 tabular-nums ${active ? "opacity-70" : "text-[var(--fv-text-muted)]"}`}
                    >
                      {counts[id]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto rounded-[20px] bg-white shadow-[var(--fv-shadow)]">
            <table className="mf-screener-table reit-invit-table w-full">
              <thead>
                <tr>
                  <th>
                    <SortHeader
                      label="Trust"
                      active={sortKey === "symbol"}
                      dir={sortDir}
                      onClick={() => toggleSort("symbol")}
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Last 1Y yield"
                      active={sortKey === "yieldPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("yieldPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Rolling return"
                      active={sortKey === "latestPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("latestPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Rolling high"
                      active={sortKey === "maxPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("maxPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Rolling median"
                      active={sortKey === "medianPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("medianPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Rolling low"
                      active={sortKey === "minPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("minPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Volatility"
                      active={sortKey === "volatilityPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("volatilityPct")}
                      align="right"
                    />
                  </th>
                  <th className="text-right">
                    <SortHeader
                      label="Max DD 3Y"
                      active={sortKey === "maxDrawdownPct"}
                      dir={sortDir}
                      onClick={() => toggleSort("maxDrawdownPct")}
                      align="right"
                    />
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading && !items.length ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-[var(--fv-text-muted)]">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                        Loading…
                      </span>
                    </td>
                  </tr>
                ) : null}
                {filtered.map((row) => (
                  <tr key={row.symbol}>
                    <td>
                      <div className="font-semibold text-[var(--fv-text)]">{row.symbol}</div>
                      <div className="text-[12px] text-[var(--fv-text-muted)]">
                        {row.name}
                        <span className="ml-1.5 uppercase tracking-wide">
                          {row.kind === "reit" ? "REIT" : "InvIT"}
                        </span>
                      </div>
                    </td>
                    <td className="text-right tabular-nums font-semibold">
                      {formatYieldPct(row.yieldPct)}
                    </td>
                    <td className={`text-right tabular-nums font-semibold ${returnTone(row.rolling.latestPct)}`}>
                      {formatPct(row.rolling.latestPct)}
                    </td>
                    <td className={`text-right tabular-nums ${returnTone(row.rolling.maxPct)}`}>
                      {formatPct(row.rolling.maxPct)}
                    </td>
                    <td className={`text-right tabular-nums ${returnTone(row.rolling.medianPct)}`}>
                      {formatPct(row.rolling.medianPct)}
                    </td>
                    <td className={`text-right tabular-nums ${returnTone(row.rolling.minPct)}`}>
                      {formatPct(row.rolling.minPct)}
                    </td>
                    <td className="text-right tabular-nums">{formatVolPct(row.volatilityPct)}</td>
                    <td className={`text-right tabular-nums ${returnTone(row.maxDrawdownPct)}`}>
                      {formatPct(row.maxDrawdownPct)}
                    </td>
                  </tr>
                ))}
                {!loading && !filtered.length ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-sm text-[var(--fv-text-muted)]">
                      No trusts match this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <p className="fv-caption mt-4 leading-relaxed">
            Last 1Y yield is cash distributions with NSE ex-dates in the past calendar year, divided
            by the latest price. Rolling return, high, median, and low use 1-year price returns on a
            calendar-year lookback, measured across the last 3 calendar years of NSE closes.
            Volatility is the annualised standard deviation of 1-month returns over those 3 years.
            Max DD is the largest peak-to-trough decline on daily closes in the same window. Trusts
            without 3 calendar years of prices show a dash for the 3-year metrics. This is not
            investment advice.
          </p>
        </>
      ) : null}
    </ToolsFrame>
  );
}
