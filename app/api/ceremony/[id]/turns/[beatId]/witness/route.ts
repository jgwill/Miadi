import { NextResponse } from "next/server";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string; beatId: string }> };

/**
 * Witness a turn: my node id joins the beat's `witnesses` (a set). Needs `witness`
 * and a seat in the ceremony, as speaking does (turns/route.ts), and the ceremony
 * still open. A speaker cannot witness their own turn.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "witness" });
  if (gate.response) return gate.response;
  const { id, beatId } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to witness" }, { status: 403 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    let seated = ceremony.participants.includes(me.id) || me.role === "admin";
    if (!seated && ceremony.circle_id) {
      const circle = circleFromNode(await wheel().nodes.get(ceremony.circle_id));
      const members = membersOf(ceremony.circle_id, (await wheel().edges.list({ limit: "all" })).items);
      seated = members.some((m) => m.person_id === me.id) || circle?.facilitator_id === me.id;
    }
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may witness" }, { status: 403 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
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
