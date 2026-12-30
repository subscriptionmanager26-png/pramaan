import { NextResponse } from "next/server";

import { deskAdminClient, deskRequestAuthorized } from "@/lib/desk/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

/** Recently published desk notes for duplicate checks (`npm run desk:recent`). */
export async function GET(request: Request) {
  if (!deskRequestAuthorized(request)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const days = Math.min(Math.max(Number(new URL(request.url).searchParams.get("days")) || 7, 1), 90);
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data, error } = await deskAdminClient()
    .from("desk_notes")
    .select("slug, title, topic, published_at")
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(500);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 502 });
  return NextResponse.json({ ok: true, days, notes: data ?? [] });
}
