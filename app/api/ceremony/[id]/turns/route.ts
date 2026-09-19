import { NextResponse } from "next/server";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Speak: one turn in the circle is one beat on the wheel, naming the ceremony
 * in `ceremonies[]`, the speaker in `speaker`, and the speaker among the
 * relations honoured. Needs `create_beats` and a seat in the circle.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "create_beats" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to speak" }, { status: 403 });
  let body: { said?: unknown; title?: unknown; learnings?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const said = typeof body.said === "string" ? body.said.trim() : "";
  if (!said) return NextResponse.json({ error: "said is required: what was spoken" }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
    let seated = ceremony.participants.includes(me.id) || me.role === "admin";
    if (!seated && ceremony.circle_id) {
      const circle = circleFromNode(await wheel().nodes.get(ceremony.circle_id));
      const members = membersOf(ceremony.circle_id, (await wheel().edges.list({ limit: "all" })).items);
      seated = members.some((m) => m.person_id === me.id) || circle?.facilitator_id === me.id;
    }
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may speak" }, { status: 403 });
    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : `${me.name} speaks`;
    const beat = await wheel().beats.create({
      direction: ceremony.direction,
      title,
      description: said.length > 240 ? `${said.slice(0, 237)}…` : said,
      prose: said,
      ceremonies: [id],
      learnings: Array.isArray(body.learnings) ? body.learnings.filter((s): s is string => typeof s === "string") : [],
      relations_honored: [me.id],
      speaker: me.id,
      origin: { producer: "miadi:talking-circle", source_ref: id, method: "spoken in the circle" },
    });
    await audit(gate.identity, "turn.spoken", { type: "beat", id: beat.id }, { ceremony_id: id, words: said.split(/\s+/).length }, request);
    return NextResponse.json({ turn: { ...beat, speaker_name: me.name } }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony speak");
  }
}
