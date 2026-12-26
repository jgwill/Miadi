import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremoniesOfSession } from "@/lib/session-seats";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * GET /api/participations?session_id=<id> — the ceremonies one session takes part in, read from the session's side
 * (jgwill/Miadi#1124). The other side is `GET /api/ceremony/<id>/participations`. `ceremonies` tells one from another:
 * its type, its moment and its circle.
 *
 * It answers only the participations of ceremonies the caller may read, and says nothing of the others, not even
 * that there are some: a session's work can be open to someone while a circle it speaks in is not.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const sessionId = new URL(request.url).searchParams.get("session_id")?.trim();
  if (!sessionId) return NextResponse.json({ error: "session_id is required: the session whose ceremonies are asked" }, { status: 400, headers: NO_STORE });
  try {
    const { participations, ceremonies } = await ceremoniesOfSession(gate.identity, sessionId);
    return NextResponse.json({ session_id: sessionId, participations, ceremonies, count: participations.length }, { headers: NO_STORE });
  } catch (err) {
    return wheelFailure(err, "session participations");
  }
}
