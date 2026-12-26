import type { Metadata } from "next";
import { ReitInvitTracker } from "@/components/tools/ReitInvitTracker";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/reit-invit-tracker",
  title: "REITs & InvITs tracker",
  description:
    "Last 1-year distribution yield, rolling 1-year returns, volatility, and max drawdown for listed Indian REITs and InvITs.",
});

export default function ReitInvitTrackerPage() {
  return <ReitInvitTracker />;
}
