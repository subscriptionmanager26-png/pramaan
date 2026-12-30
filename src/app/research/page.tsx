import type { Metadata } from "next";
import { Suspense } from "react";
import { ResearchFilters } from "@/components/research/ResearchFilters";
import { ResearchFiltersFromUrl } from "@/components/research/ResearchFiltersFromUrl";
import { pageMetadata } from "@/lib/seo/metadata";
import { Page, PageHeader } from "@/components/shell/Page";
import { listArticles } from "@/lib/articles/catalog";
import { listCompanies, listIndustries } from "@/lib/articles/taxonomy";

export const metadata: Metadata = pageMetadata({
  path: "/research",
  title: "Research",
  description:
    "Company memos and sector briefs on Indian equities: verdicts, key takeaways, and downloadable research dossiers.",
});

// Static: filters are applied in the browser from the URL (see ResearchFiltersFromUrl).
export default function ResearchPage() {
  const all = [...listArticles()].sort(
    (a, b) =>
      +new Date(b.publishedAt) - +new Date(a.publishedAt) || a.company.localeCompare(b.company),
  );
  const industries = listIndustries();
  const companies = listCompanies();

  const industryCounts = Object.fromEntries(
    industries.map((ind) => [ind, all.filter((a) => a.industry === ind).length]),
  );
  const verdictCounts = {
    buy: all.filter((a) => a.verdict === "buy").length,
    hold: all.filter((a) => a.verdict === "hold").length,
    avoid: all.filter((a) => a.verdict === "avoid").length,
    neutral: all.filter((a) => a.verdict === "neutral").length,
  };

  return (
    <Page>
      <PageHeader title="Research" />

      <div id="memos">
        <Suspense
          fallback={
            <ResearchFilters
              verdict="all"
              industries={industries}
              companies={companies}
              industryCounts={industryCounts}
              verdictCounts={verdictCounts}
              totalCount={all.length}
              articles={all}
            />
          }
        >
          <ResearchFiltersFromUrl
            allArticles={all}
            industries={industries}
            companies={companies}
            industryCounts={industryCounts}
            verdictCounts={verdictCounts}
          />
        </Suspense>
      </div>
    </Page>
  );
}
