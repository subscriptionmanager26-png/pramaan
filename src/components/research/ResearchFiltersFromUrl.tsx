"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { ResearchFilters, type FilterCompany } from "@/components/research/ResearchFilters";
import type { ArticleSummary, Verdict } from "@/lib/articles/types";

const VERDICTS = ["buy", "hold", "avoid", "neutral"] as const;

/** Applies the filter in the URL to an already-sorted article list. */
export function filterArticles(
  all: ArticleSummary[],
  f: { verdict: string; industry?: string; company?: string; q: string },
) {
  let list = all;
  if (f.verdict !== "all" && (VERDICTS as readonly string[]).includes(f.verdict)) {
    list = list.filter((a) => a.verdict === (f.verdict as Verdict));
  }
  if (f.industry) list = list.filter((a) => a.industry === f.industry);
  if (f.company) list = list.filter((a) => a.companySlug === f.company);
  const needle = f.q.trim().toLowerCase();
  if (needle) {
    list = list.filter((a) =>
      `${a.title} ${a.dek} ${a.symbol} ${a.company} ${a.industry}`.toLowerCase().includes(needle),
    );
  }
  return list;
}

/**
 * Reads ?verdict/industry/company/q in the browser so /research stays a cached static page
 * (reading searchParams on the server made every visit run a function).
 */
export function ResearchFiltersFromUrl({
  allArticles,
  industries,
  companies,
  industryCounts,
  verdictCounts,
}: {
  allArticles: ArticleSummary[];
  industries: string[];
  companies: FilterCompany[];
  industryCounts: Record<string, number>;
  verdictCounts: Record<string, number>;
}) {
  const params = useSearchParams();
  const verdict = params.get("verdict") ?? "all";
  const industry = params.get("industry") ?? undefined;
  const company = params.get("company") ?? undefined;
  const q = params.get("q") ?? "";
  const articles = useMemo(
    () => filterArticles(allArticles, { verdict, industry, company, q }),
    [allArticles, verdict, industry, company, q],
  );
  return (
    <ResearchFilters
      verdict={verdict}
      industry={industry}
      company={company}
      q={q}
      industries={industries}
      companies={companies}
      industryCounts={industryCounts}
      verdictCounts={verdictCounts}
      totalCount={allArticles.length}
      articles={articles}
    />
  );
}
