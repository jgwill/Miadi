// GET /api/voice/messages/[id] → { message } | 404
//
// Exists so a page about ONE message does not have to fetch every message to
// render it. /voice/[id] is opened from a phone, often on cellular, and the
// ledger is 67 entries and only grows; the two newest carry 2–3KB of text each.
//
// Deliberately UNGATED, matching its sibling app/api/voice/messages/route.ts:
// voice reads stay open so William can listen while walking (the reasoning is
// recorded in the 2026-07-29 gate commit — closing them breaks the loop this
// seat reports through). Nothing here is disclosed that GET /api/voice/messages
// does not already publish.
import { NextResponse } from "next/server";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const manifest = await getLedger().read();
  const message = manifest.messages.find((m) => m.id === id);
  if (!message) {
    // 404 rather than an empty 200. An id that was never published and an id
    // whose message expired must not look like a message with no content.
    return NextResponse.json({ error: "not_found", message: `no voice message ${id}` }, { status: 404 });
  }
  return NextResponse.json({ message });
}
