import type { Guide } from "./types";
import { pocketedgeAppOrigin } from "@/lib/product-routes";

const PE = pocketedgeAppOrigin();

/** Live calculators and data tools on the legacy app host (pramaan.pocketedge.in after domain flip). */
export const pocketedgeTools: Guide[] = [
  {
    slug: "etf-inav-tracker",
    title: "ETF iNAV tracker",
    summary:
      "Live NSE prices vs indicative NAV for India-listed ETFs. Spot premium or discount before you place a market order.",
    kind: "tool",
    topic: "Markets data",
    publishedAt: "2026-09-20T10:00:00+05:30",
    image: "/resources/etf-inav-tracker.jpg",
    toolUrl: "/etf-tracker",
    body: [
      "Compare last traded price to iNAV for hundreds of NSE-listed ETFs.",
      "Useful when buying global index feeders, gold ETFs, or sector ETFs where intraday premium matters.",
      "Not investment advice. An execution-quality check, not a buy signal.",
    ],
  },
  {
    slug: "gold-tracker",
    title: "Gold tracker",
    summary:
      "Track gold ETF and related prices in one view.",
    kind: "tool",
    topic: "Commodities",
    publishedAt: "2026-09-18T10:00:00+05:30",
    image: "/resources/gold-tracker.jpg",
    toolUrl: "/gold-tracker",
    body: [
      "Consolidates gold-linked instruments for quick comparison.",
      "Pair with the iNAV tracker when choosing between gold ETFs.",
    ],
  },
  {
    slug: "reit-invit-tracker",
    title: "REITs & InvITs tracker",
    summary:
      "Last 1-year distribution yield and rolling 1-year price returns for listed Indian REITs and InvITs, using the last 3 years of NSE closes.",
    kind: "tool",
    topic: "Markets data",
    publishedAt: "2026-12-26T10:00:00+05:30",
    image: "/resources/reit-invit-tracker.jpg",
    toolUrl: "/reit-invit-tracker",
    body: [
      "Compare trailing cash yield with how each trust’s price has moved over rolling one-year windows.",
      "Useful when ranking listed REITs and InvITs on income versus recent price path. Not investment advice.",
    ],
  },
  {
    slug: "market-holidays",
    title: "Market holidays",
    summary:
      "NSE cash-market holiday calendar for the year, with today’s open or closed status and the next holiday.",
    kind: "tool",
    topic: "Markets data",
    publishedAt: "2026-11-11T10:00:00+05:30",
    image: "/resources/market-holidays.jpg",
    toolUrl: "/market-holidays",
    body: [
      "Pulled from NSE’s holiday master for the cash market segment.",
      "Shows weekend holidays separately and flags Muhurat trading days when NSE lists them.",
    ],
  },
  {
    slug: "mf-screener",
    title: "Mutual fund screener",
    summary:
      "Filter Indian mutual funds (including international and feeder funds) by category, returns, and risk metrics.",
    kind: "tool",
    topic: "Funds",
    publishedAt: "2026-09-15T10:00:00+05:30",
    image: "/resources/mf-screener.jpg",
    toolUrl: "/resources/mf-screener",
    body: [
      "Shortlist international funds without opening five AMC sites.",
      "Cross-check TER and benchmark before you SIP.",
    ],
  },
  {
    slug: "markets-overview",
    title: "Markets overview",
    summary: "Indices, sectors, and day-level context for Indian markets.",
    kind: "tool",
    topic: "Markets data",
    publishedAt: "2026-09-12T10:00:00+05:30",
    image: "/resources/markets-overview.jpg",
    toolUrl: `${PE}/markets`,
    body: [
      "Start here for Nifty breadth and sector moves before you read the desk note.",
    ],
  },
  {
    slug: "business-model-library",
    title: "Business model library",
    summary:
      "Plain-language business model explainers for Indian listed companies.",
    kind: "tool",
    topic: "Research",
    publishedAt: "2026-09-10T10:00:00+05:30",
    image: "/resources/business-model-library.jpg",
    toolUrl: `${PE}/business-model`,
    body: [
      "Use when a global ETF overlaps with Indian ADRs or sector peers you want to understand first.",
    ],
  },
  {
    slug: "explore-stocks",
    title: "Explore stocks",
    summary: "Screen and discover Indian equities by theme, sector, and fundamentals.",
    kind: "tool",
    topic: "Research",
    publishedAt: "2026-09-08T10:00:00+05:30",
    image: "/resources/explore-stocks.jpg",
    toolUrl: `${PE}/explore`,
    body: [
      "Complements Pramaan company memos. Start on PocketEdge for breadth, return here for depth on a name.",
    ],
  },
];
