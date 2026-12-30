"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { NewsMagazineCard } from "@/components/magazine/MagazineCards";
import { SoftChip } from "@/components/shell/Page";
import type { NewsItem } from "@/lib/site";

export const NEWS_TOPICS = [
  { id: "all", label: "All" },
  { id: "markets", label: "Markets" },
  { id: "economy", label: "Economy" },
  { id: "companies", label: "Companies" },
  { id: "policy", label: "Policy" },
] as const;

export type NewsTopicId = (typeof NEWS_TOPICS)[number]["id"];
export type NewsFeeds = Record<NewsTopicId, NewsItem[]>;

/** The /news rail for one topic. Rendered statically for "all", then by URL on the client. */
export function NewsTopicView({
  feeds,
  active,
  aside,
}: {
  feeds: NewsFeeds;
  active: NewsTopicId;
  aside: ReactNode;
}) {
  const [featured, second, ...rest] = feeds[active];
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {NEWS_TOPICS.map((t) => (
          <SoftChip
            key={t.id}
            href={t.id === "all" ? "/news" : `/news?topic=${t.id}`}
            active={active === t.id}
          >
            {t.label}
          </SoftChip>
        ))}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0 space-y-10">
          {featured ? <NewsMagazineCard item={featured} featured /> : null}
          {second ? <NewsMagazineCard item={second} /> : null}
          <div className="divide-y divide-line border-t border-line">
            {rest.map((item) => (
              <NewsMagazineCard key={item.slug} item={item} compact />
            ))}
          </div>
        </div>
        {aside}
      </div>
    </>
  );
}

/**
 * Reads `?topic=` in the browser so /news itself stays a cached static page
 * (reading searchParams on the server made every visit run a function).
 */
export function NewsFeedFromUrl({ feeds, aside }: { feeds: NewsFeeds; aside: ReactNode }) {
  const topic = useSearchParams().get("topic");
  const active = NEWS_TOPICS.find((t) => t.id === topic)?.id ?? "all";
  return <NewsTopicView feeds={feeds} active={active} aside={aside} />;
}
