import { NextResponse } from "next/server";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { landWrittenCeremonyNote, writeCeremonyNote } from "@/lib/chronicle-vessel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Close the ceremony: a `closing` record on the wheel whose `closes` names
 * this one, carrying the circle, the episode and what was learned. Needs
 * `facilitate_ceremony` and the facilitator's seat (or admin).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "facilitate_ceremony" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  let body: { learnings?: unknown; intentions?: unknown; land?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    /* an empty close is a close */
  }
  if (body.land !== undefined && typeof body.land !== "boolean") return NextResponse.json({ error: "land must be true or false" }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    if (ceremony.type === "closing") return NextResponse.json({ error: "A closing is not closed again" }, { status: 409 });
    const already = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (already.items.length) return NextResponse.json({ closing: already.items[0], already: true });
    let mayClose = me.role === "admin";
    if (!mayClose && ceremony.circle_id) {
      const circle = circleFromNode(await wheel().nodes.get(ceremony.circle_id));
      const members = membersOf(ceremony.circle_id, (await wheel().edges.list({ to: ceremony.circle_id, limit: "all" })).items);
      mayClose = circle?.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");
    }
    if (!mayClose && !ceremony.circle_id) mayClose = ceremony.participants.includes(me.id) || ceremony.relations_honored?.includes(me.id) === true;
    if (!mayClose) return NextResponse.json({ error: "Only the facilitator closes the circle" }, { status: 403 });
    const learnings = [...(Array.isArray(body.learnings) ? body.learnings : []), ...(Array.isArray(body.intentions) ? body.intentions : [])].filter((s): s is string => typeof s === "string" && s.trim() !== "");
    const closing = await wheel().ceremonies.create({
      type: "closing",
      direction: ceremony.direction,
      participants: ceremony.participants,
      medicines_used: ceremony.medicines_used,
      intentions: learnings.length ? learnings : [`Closing of ${ceremony.id}`],
      closes: id,
      ...(ceremony.circle_id ? { circle_id: ceremony.circle_id } : {}),
      ...(ceremony.episode_path ? { episode_path: ceremony.episode_path } : {}),
      relations_honored: [me.id],
      source: `miadi:/api/ceremony/${id}/close`,
    });
    const note = ceremony.episode_path ? await writeCeremonyNote(ceremony.episode_path, closing, { openedBy: me.name }) : null;
    await audit(gate.identity, "ceremony.closed", { type: "ceremony", id }, { closing_id: closing.id, learnings: learnings.length, ...(ceremony.circle_id ? { circle_id: ceremony.circle_id } : {}) }, request);
    const number = /-episode-(\d+)-/.exec(ceremony.episode_path ?? "")?.[1] ?? "";
    const { landing, owedActions } = await landWrittenCeremonyNote(ceremony.episode_path, closing.id, note, `ep${number}: ceremony ${closing.id} closes ${id}`, body.land !== false);
    return NextResponse.json({ closing, ...(note ? { note } : {}), landing, owedActions }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony close");
  }
}
