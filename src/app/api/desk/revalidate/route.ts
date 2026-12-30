import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { deskRequestAuthorized } from "@/lib/desk/admin";
import { DESK_ALL_NOTES_TAG, DESK_NOTES_TAG } from "@/lib/desk/format";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

/**
 * Manually refresh the desk list pages (publishing already does this). Add `?all=1` to also
 * re-render every note page: avoid that routinely, each crawled note page then counts as an
 * ISR write.
 */
export async function POST(request: Request) {
  if (!deskRequestAuthorized(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // Expire now (not stale-while-revalidate): the next visitor should see the new note.
  revalidateTag(DESK_NOTES_TAG, { expire: 0 });
  const all = new URL(request.url).searchParams.get("all") === "1";
  if (all) revalidateTag(DESK_ALL_NOTES_TAG, { expire: 0 });
  return NextResponse.json({
    ok: true,
    revalidated: all ? [DESK_NOTES_TAG, DESK_ALL_NOTES_TAG] : [DESK_NOTES_TAG],
  });
}
