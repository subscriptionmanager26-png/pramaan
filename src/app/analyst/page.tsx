import type { Metadata } from "next";
import { Suspense } from "react";

import { AgentV2Chat } from "@/components/agent-v2/AgentV2Chat";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  path: "/analyst",
  title: "Analyst preview",
  description: "PocketEdge investing analyst for Indian markets.",
  robots: { index: false, follow: false },
});

export default function AgentV2Page() {
  return (
    <Suspense
      fallback={
        <p className="flex flex-1 items-center justify-center p-8 text-center text-ink-2">Loading chat…</p>
      }
    >
      <AgentV2Chat />
    </Suspense>
  );
}