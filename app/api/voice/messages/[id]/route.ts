// GET /api/voice/messages/[id] → { message } | 404
//
// Exists so a page about ONE message does not have to fetch every message to
// render it. /voice/[id] is opened from a phone, often on cellular, and the
// ledger is 67 entries and only grows; the two newest carry 2–3KB of text each.
//
// Gated like its sibling app/api/voice/messages/route.ts since jgwill/Miadi#712:
// the ledger was readable by every visitor of the public front. Listening while
// walking keeps working for a phone signed in at /me as an admin, or on the
// tailnet.
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";
import { getLedger } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = await requireApiAccess(req);
  if (denied) return denied;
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
