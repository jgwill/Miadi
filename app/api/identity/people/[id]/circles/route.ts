import { NextResponse } from "next/server";
import { circleFromNode, membersOf, membershipEdge, personFromNode } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { holdsLastFacilitatorSeat } from "@/lib/miadi-factory";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** Seat a person in a circle from their own detail (admin). Mirrors circles/[id]/members POST from the person's side. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { circle_id?: unknown; role?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (typeof body.circle_id !== "string" || !body.circle_id) return NextResponse.json({ error: "circle_id is required" }, { status: 400 });
  try {
    const person = personFromNode(await wheel().nodes.get(id));
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    if (person.status === "deactivated") return NextResponse.json({ error: `${person.name} is deactivated` }, { status: 409 });
    const circle = circleFromNode(await wheel().nodes.get(body.circle_id));
    if (!circle) return NextResponse.json({ error: `No circle ${body.circle_id}` }, { status: 404 });
    if (!circle.active) return NextResponse.json({ error: "The circle is inactive" }, { status: 409 });
    const members = membersOf(circle.id, (await wheel().edges.list({ to: circle.id, limit: "all" })).items);
    if (members.some((m) => m.person_id === id)) return NextResponse.json({ seated: circle.id, already: true });
    if (circle.capacity !== undefined && members.length >= circle.capacity) return NextResponse.json({ error: "The circle is full" }, { status: 409 });
    const role = body.role === "facilitator" ? "facilitator" : "member";
    const edge = membershipEdge(id, circle.id, role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    await audit(gate.identity, "circle.member_added", { type: "circle", id: circle.id }, { person_id: id, name: person.name, role, from: "person detail" }, request);
    return NextResponse.json({ seated: circle.id, role, circle: { id: circle.id, name: circle.name } }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "person seat");
  }
}

/** Remove a person from a circle from their own detail (admin). Not the facilitator of that circle. */
export async function DELETE(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const circleId = new URL(request.url).searchParams.get("circle_id");
  if (!circleId) return NextResponse.json({ error: "?circle_id= is required" }, { status: 400 });
  try {
    const circle = circleFromNode(await wheel().nodes.get(circleId));
    if (!circle) return NextResponse.json({ error: `No circle ${circleId}` }, { status: 404 });
    if (circle.facilitator_id === id) return NextResponse.json({ error: "They facilitate this circle; hand it over first" }, { status: 409 });
    const members = membersOf(circleId, (await wheel().edges.list({ to: circleId, limit: "all" })).items);
    if (!members.some((m) => m.person_id === id)) return NextResponse.json({ error: "Not a member" }, { status: 404 });
    if (holdsLastFacilitatorSeat(circle, members, id)) return NextResponse.json({ error: "The Miadi Factory holds this circle and they hold its last facilitator's seat; seat another facilitator first" }, { status: 409 });
    await wheel().edges.remove(id, circleId);
    await audit(gate.identity, "circle.member_removed", { type: "circle", id: circleId }, { person_id: id, from: "person detail" }, request);
    return NextResponse.json({ removed: circleId }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "person unseat");
  }
}
