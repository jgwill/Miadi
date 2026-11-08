import { NextResponse } from "next/server";
import { circleFromNode, invitationCircles, personFromNode, publicInvitation } from "@medicine-wheel/community-identity";
import { audit, invitations, personByEmail, requireIdentity, wheelFailure } from "@/lib/identity";
import { closedReason, named, seatIn, seatPlan } from "@/lib/invitation-seats";
import { proposalByActivationCode } from "@/lib/account-proposals";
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
    const [circleNodes, inviterNode] = await Promise.all([Promise.all(invitationCircles(invitation).map((id) => wheel().nodes.get(id))), wheel().nodes.get(invitation.invited_by).catch(() => null)]);
    // A code that opens several circles names those still standing (jgwill/Miadi#736).
    const circles = circleNodes.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null);
    const circle = circles[0];
    if (!circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });
    const inviter = inviterNode ? personFromNode(inviterNode) : null;
    // A code from an approved proposal activates the person it prepared: that address is theirs, not someone to sign in as.
    const activates = proposalByActivationCode(invitation.code) !== null;
    const known = !activates && invitation.intended_email ? (await personByEmail(invitation.intended_email)) !== null : false;
    return NextResponse.json(
      { invitation: { ...publicInvitation(invitation, { circle_name: circle.name, circle_names: circles.map((c) => c.name), ...(inviter ? { invited_by_name: inviter.name } : {}) }), known_address: known, ...(activates ? { activates: true } : {}) }, circle_active: circles.some((c) => c.active) },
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
    // An activation code seats only the person it prepared (jgwill/Miadi#887).
    const activation = proposalByActivationCode(invitation.code);
    if (activation && activation.outcome?.person_id !== me.id) {
      return NextResponse.json({ error: `This code activates the place prepared for ${activation.name}; sign out to activate it` }, { status: 409 });
    }
    // Every circle the code opens; seated already everywhere spends nothing (jgwill/Miadi#736).
    const plan = await seatPlan(invitation, me.id);
    if (!plan.open.length && plan.already.length) {
      const [first] = plan.already;
      return NextResponse.json({ person: me, circle: { id: first.circle.id, name: first.circle.name }, circles: named(plan.already.map((a) => a.circle)), role_in_circle: first.role, already: true }, { headers: { "cache-control": "no-store" } });
    }
    if (!plan.open.length) {
      const { error, status } = closedReason(plan);
      return NextResponse.json({ error }, { status });
    }
    const accepted = await invitations().accept(code, me.id);
    if (!accepted.ok) return NextResponse.json({ error: `Invitation ${accepted.reason}` }, { status: 409 });
    await seatIn(me.id, plan.open, accepted.record.role);
    for (const circle of plan.open) {
      await audit(gate.identity, "invitation.accepted", { type: "invitation", id: accepted.record.code }, { circle_id: circle.id, role: accepted.record.role, as: "existing person" }, request);
      await audit(gate.identity, "circle.joined", { type: "circle", id: circle.id }, { role: accepted.record.role }, request);
    }
    const [circle] = plan.open;
    return NextResponse.json({ person: me, circle: { id: circle.id, name: circle.name }, circles: named(plan.open), role_in_circle: accepted.record.role, ...(plan.closed.length ? { not_seated: plan.closed } : {}) }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/invitations/[code] accept");
  }
}
