import { NextResponse } from "next/server";
import { circleFromNode, membersOf, membershipEdge, personFromNode } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { holdsLastFacilitatorSeat } from "@/lib/miadi-factory";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

async function seat(request: Request, id: string) {
  const gate = await requireIdentity(request);
  if (gate.response) return { response: gate.response };
  const node = await wheel().nodes.get(id);
  const circle = circleFromNode(node);
  if (!circle) return { response: NextResponse.json({ error: `No circle ${id}` }, { status: 404 }) };
  const edges = (await wheel().edges.list({ to: id, limit: "all" })).items;
  const members = membersOf(id, edges);
  const me = gate.identity.person;
  const facilitator = circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");
  const admin = me.role === "admin";
  return { gate, circle, members, facilitator, admin };
}

/** The circle's members with their persons. */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  try {
    const s = await seat(request, id);
    if ("response" in s) return s.response;
    const people = await Promise.all(s.members.map(async (m) => ({ ...m, person: personFromNode(await wheel().nodes.get(m.person_id).catch(() => null)) })));
    return NextResponse.json({ members: people, count: people.length, capacity: s.circle.capacity ?? null }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle members");
  }
}

/** Seat a person directly (STPB `admin/circles/add-member`). The facilitator or an admin; the person must exist and be active; capacity holds. */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  let body: { person_id?: unknown; role?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (typeof body.person_id !== "string" || !body.person_id) return NextResponse.json({ error: "person_id is required" }, { status: 400 });
  try {
    const s = await seat(request, id);
    if ("response" in s) return s.response;
    if (!s.facilitator && !s.admin) return NextResponse.json({ error: "Only the facilitator or an admin seats a member directly" }, { status: 403 });
    if (!s.circle.active) return NextResponse.json({ error: "The circle is inactive" }, { status: 409 });
    const person = personFromNode(await wheel().nodes.get(body.person_id));
    if (!person) return NextResponse.json({ error: `No person ${body.person_id}` }, { status: 404 });
    if (person.status === "deactivated") return NextResponse.json({ error: `${person.name} is deactivated` }, { status: 409 });
    if (s.members.some((m) => m.person_id === person.id)) return NextResponse.json({ member: { person_id: person.id, already: true } });
    if (s.circle.capacity !== undefined && s.members.length >= s.circle.capacity) return NextResponse.json({ error: "The circle is full" }, { status: 409 });
    const role = body.role === "facilitator" ? "facilitator" : "member";
    const edge = membershipEdge(person.id, id, role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    await audit(s.gate.identity, "circle.member_added", { type: "circle", id }, { person_id: person.id, name: person.name, role }, request);
    return NextResponse.json({ member: { person_id: person.id, role, person } }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle member add");
  }
}

/** Remove a member (STPB `admin/circles/remove-member`). Not the facilitator; the facilitator or an admin. */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const personId = new URL(request.url).searchParams.get("person_id");
  if (!personId) return NextResponse.json({ error: "?person_id= is required" }, { status: 400 });
  try {
    const s = await seat(request, id);
    if ("response" in s) return s.response;
    const self = personId === s.gate.identity.person.id;
    if (!s.facilitator && !s.admin && !self) return NextResponse.json({ error: "Only the facilitator, an admin, or the person themselves removes a member" }, { status: 403 });
    if (personId === s.circle.facilitator_id) return NextResponse.json({ error: "The facilitator cannot be removed; hand the circle to someone first" }, { status: 409 });
    if (!s.members.some((m) => m.person_id === personId)) return NextResponse.json({ error: "Not a member" }, { status: 404 });
    if (holdsLastFacilitatorSeat(s.circle, s.members, personId)) return NextResponse.json({ error: "The Miadi Factory holds this circle and this is its last facilitator's seat; seat another facilitator or hand the circle to a person first" }, { status: 409 });
    await wheel().edges.remove(personId, id);
    await audit(s.gate.identity, "circle.member_removed", { type: "circle", id }, { person_id: personId, self }, request);
    return NextResponse.json({ removed: personId }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle member remove");
  }
}
