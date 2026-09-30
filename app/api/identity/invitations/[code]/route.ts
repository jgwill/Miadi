import { NextResponse } from "next/server";
import { circleFromNode, membersOf, membershipEdge, personFromNode, publicInvitation } from "@medicine-wheel/community-identity";
import { audit, invitations, personByEmail, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ code: string }> };

/**
 * What the holder of a code may see before registering: the circle, who
 * invites, until when, whether it is still open. No sign-in; the code is the
 * key. The address it was sent to and who already used it stay out.
 * `known_address` says the address already belongs to a person on the wheel,
 * never whose, so the page asks them to sign in instead of registering again.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { code } = await context.params;
  try {
    const invitation = await invitations().get(code);
    if (!invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    const [circleNode, inviterNode] = await Promise.all([wheel().nodes.get(invitation.circle_id), wheel().nodes.get(invitation.invited_by).catch(() => null)]);
    const circle = circleFromNode(circleNode);
    if (!circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });
    const inviter = inviterNode ? personFromNode(inviterNode) : null;
    const known = invitation.intended_email ? (await personByEmail(invitation.intended_email)) !== null : false;
    return NextResponse.json(
      { invitation: { ...publicInvitation(invitation, { circle_name: circle.name, ...(inviter ? { invited_by_name: inviter.name } : {}) }), known_address: known }, circle_active: circle.active },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/invitations/[code]");
  }
}

/**
 * Accept the invitation as the person already signed in: they take the seat it
 * offers, keep their token, and no second person is made (jgwill/Miadi#705).
 * The invitation is the authority, as it is for a newcomer at /register, so
 * `join_circles` is not asked. Already seated spends nothing.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (gate.identity.system) return NextResponse.json({ error: "Sign in as a person to accept an invitation" }, { status: 403 });
  const { code } = await context.params;
  try {
    const invitation = await invitations().get(code);
    if (!invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    const circle = circleFromNode(await wheel().nodes.get(invitation.circle_id));
    if (!circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });
    if (!circle.active) return NextResponse.json({ error: "That circle is inactive" }, { status: 409 });
    const members = membersOf(circle.id, (await wheel().edges.list({ limit: "all" })).items);
    const seat = members.find((m) => m.person_id === me.id);
    if (seat) return NextResponse.json({ person: me, circle: { id: circle.id, name: circle.name }, role_in_circle: seat.role, already: true }, { headers: { "cache-control": "no-store" } });
    if (circle.capacity !== undefined && members.length >= circle.capacity) return NextResponse.json({ error: "The circle is full" }, { status: 409 });
    const accepted = await invitations().accept(code, me.id);
    if (!accepted.ok) return NextResponse.json({ error: `Invitation ${accepted.reason}` }, { status: 409 });
    const edge = membershipEdge(me.id, circle.id, accepted.record.role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    await audit(gate.identity, "invitation.accepted", { type: "invitation", id: accepted.record.code }, { circle_id: circle.id, role: accepted.record.role, as: "existing person" }, request);
    await audit(gate.identity, "circle.joined", { type: "circle", id: circle.id }, { role: accepted.record.role }, request);
    return NextResponse.json({ person: me, circle: { id: circle.id, name: circle.name }, role_in_circle: accepted.record.role }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/invitations/[code] accept");
  }
}
