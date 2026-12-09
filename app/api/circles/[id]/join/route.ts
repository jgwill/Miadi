import { NextResponse } from "next/server";
import { circleFromNode, invitationCircles, membersOf, membershipEdge } from "@medicine-wheel/community-identity";
import { audit, invitations, requireIdentity, wheelFailure } from "@/lib/identity";
import { named, seatIn, seatPlan } from "@/lib/invitation-seats";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** Enter a circle with an invitation code. Needs `join_circles`. Weaves the `member_of` relation on the wheel. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "join_circles" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to join" }, { status: 403 });
  let code: unknown;
  try {
    code = ((await request.json()) as { code?: unknown })?.code;
  } catch {
    return NextResponse.json({ error: "Body must be JSON with a code" }, { status: 400 });
  }
  const asAdmin = me.role === "admin" && (typeof code !== "string" || !code.trim());
  if (!asAdmin && (typeof code !== "string" || !code.trim())) return NextResponse.json({ error: "code is required" }, { status: 400 });
  try {
    const circle = circleFromNode(await wheel().nodes.get(id));
    if (!circle) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
    if (members.some((m) => m.person_id === me.id)) return NextResponse.json({ joined: id, already: true });
    if (circle.capacity !== undefined && members.length >= circle.capacity) {
      return NextResponse.json({ error: "The circle is full" }, { status: 409 });
    }
    if (asAdmin) {
      // STPB's "Join This Circle (Admin)": an admin seats themselves without a code.
      const edge = membershipEdge(me.id, id, "member");
      await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
      await audit(gate.identity, "circle.joined", { type: "circle", id }, { as: "admin" }, request);
      return NextResponse.json({ joined: id, role: "member", as: "admin" }, { status: 201, headers: { "cache-control": "no-store" } });
    }
    const invitation = await invitations().get(code as string);
    if (!invitation || !invitationCircles(invitation).includes(id)) return NextResponse.json({ error: "That code does not open this circle" }, { status: 404 });
    // The code seats them here and in every other circle it opens that takes a seat (jgwill/Miadi#736).
    const others = (await seatPlan(invitation, me.id)).open.filter((c) => c.id !== id);
    const accepted = await invitations().accept(code as string, me.id);
    if (!accepted.ok) return NextResponse.json({ error: `Invitation ${accepted.reason}` }, { status: 409 });
    const circles = [circle, ...others];
    await seatIn(me.id, circles, accepted.record.role);
    for (const c of circles) {
      await audit(gate.identity, "invitation.accepted", { type: "invitation", id: accepted.record.code }, { circle_id: c.id, role: accepted.record.role }, request);
      await audit(gate.identity, "circle.joined", { type: "circle", id: c.id }, { role: accepted.record.role }, request);
    }
    return NextResponse.json({ joined: id, role: accepted.record.role, ...(others.length ? { also: named(others) } : {}) }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle join");
  }
}
