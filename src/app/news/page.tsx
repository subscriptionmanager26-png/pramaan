import type { Metadata } from "next";
import Link from "@/components/ui/Link";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo/metadata";
import { ResearchList } from "@/components/magazine/MagazineCards";
import { NewsFeedFromUrl, NewsTopicView, type NewsFeeds } from "@/components/news/NewsFeed";
import { Page } from "@/components/shell/Page";
import { researchRailItems } from "@/lib/articles/research-rail";
import { listLatestDeskNews } from "@/lib/desk/notes";

export const metadata: Metadata = pageMetadata({
  path: "/news",
  title: "News",
  description:
    "India markets and business desk notes: what happened, what it means, and why investors should care.",
});

// Cap the rail: the full desk archive is huge and soft-nav flights were dying on it.
const RAIL_LIMIT = 60;

export default async function NewsPage() {
  const [all, markets, economy, companies, policy] = await Promise.all([
    listLatestDeskNews(RAIL_LIMIT),
    listLatestDeskNews(RAIL_LIMIT, "markets"),
    listLatestDeskNews(RAIL_LIMIT, "economy"),
    listLatestDeskNews(RAIL_LIMIT, "companies"),
    listLatestDeskNews(RAIL_LIMIT, "policy"),
  ]);
  const feeds: NewsFeeds = { all, markets, economy, companies, policy };

  const aside = (
    <div className="space-y-8">
      <ResearchList items={researchRailItems(5)} />
      <Link href="/ai" className="block rounded-2xl border border-line bg-accent-2 p-5">
        <p className="text-meta uppercase tracking-[0.14em] text-accent">AI</p>
        <p className="mt-2 text-[15px] font-bold text-ink">Summarise today’s wire</p>
      </Link>
    </div>
  );

  return (
    <Page>
      <Suspense fallback={<NewsTopicView feeds={feeds} active="all" aside={aside} />}>
        <NewsFeedFromUrl feeds={feeds} aside={aside} />
      </Suspense>
    </Page>
  );
}
