import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

import { deskRequestAuthorized } from "@/lib/desk/admin";
import { DESK_NOTES_TAG } from "@/lib/desk/format";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

/** Manually refresh cached desk pages (publishing already does this). */
export async function POST(request: Request) {
  if (!deskRequestAuthorized(request)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // Expire now (not stale-while-revalidate): the next visitor should see the new note.
  revalidateTag(DESK_NOTES_TAG, { expire: 0 });
  return NextResponse.json({ ok: true, revalidated: DESK_NOTES_TAG });
}
