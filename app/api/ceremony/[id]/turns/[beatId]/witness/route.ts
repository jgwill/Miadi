import { NextResponse } from "next/server";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string; beatId: string }> };

/** Witness a turn: my node id joins the beat's `witnesses` (a set). Needs `witness`. A speaker cannot witness their own turn. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "witness" });
  if (gate.response) return gate.response;
  const { id, beatId } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to witness" }, { status: 403 });
  try {
    const beat = await wheel().beats.get(beatId);
    if (!beat || !beat.ceremonies?.includes(id)) return NextResponse.json({ error: `No turn ${beatId} in ceremony ${id}` }, { status: 404 });
    if (beat.speaker === me.id) return NextResponse.json({ error: "You spoke this turn; another witnesses it" }, { status: 409 });
    const witnessed = await wheel().beats.witness(beatId, { witnesses: [me.id] });
    await audit(gate.identity, "turn.witnessed", { type: "beat", id: beatId }, { ceremony_id: id, speaker: beat.speaker ?? null }, request);
    return NextResponse.json({ turn: witnessed }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony witness");
  }
}
