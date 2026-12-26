import { NextResponse } from "next/server";
import { loadReitInvitTracker } from "@/lib/market-tools/reitInvit/load";

export async function GET() {
  try {
    const payload = loadReitInvitTracker();
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load REIT/InvIT tracker";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
