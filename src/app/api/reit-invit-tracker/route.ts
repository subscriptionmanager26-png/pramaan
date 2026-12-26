import { NextResponse } from "next/server";
import { loadReitInvitTracker } from "@/lib/market-tools/reitInvit/load";

export const runtime = "nodejs";
export const revalidate = 1800;

export async function GET() {
  try {
    const payload = await loadReitInvitTracker();
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load REIT/InvIT tracker";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
