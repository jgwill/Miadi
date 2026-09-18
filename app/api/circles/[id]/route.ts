import { NextResponse } from "next/server";
import { circleFromNode, invitationState, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { invitations, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** One circle: its members (with names), its open invitations (count for members, codes for the facilitator), its ceremonies. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const node = await wheel().nodes.get(id);
    const circle = circleFromNode(node);
    if (!circle) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const [edges, ceremonies] = await Promise.all([wheel().edges.list({ limit: "all" }), wheel().ceremonies.list({ circle_id: id, limit: "all" })]);
    const memberships = membersOf(id, edges.items);
    const people = await Promise.all(memberships.map(async (m) => ({ ...m, person: personFromNode(await wheel().nodes.get(m.person_id)) })));
    const me = gate.identity.person.id;
    const mine = memberships.find((m) => m.person_id === me);
    const isFacilitator = mine?.role === "facilitator" || circle.facilitator_id === me || gate.identity.person.role === "admin";
    const invites = await invitations().listForCircle(id);
    const open = invites.filter((i) => invitationState(i) === "open");
    return NextResponse.json(
      {
        circle,
        members: people,
        me: mine ? { role: mine.role } : null,
        can: { invite: isFacilitator || (mine !== undefined && gate.identity.person.role !== "participant"), open_ceremony: isFacilitator || mine !== undefined },
        invitations: isFacilitator ? open : { open: open.length },
        ceremonies: ceremonies.items,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "circle read");
  }
}
