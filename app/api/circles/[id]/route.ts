import { NextResponse } from "next/server";
import { circleFromNode, circleNodePatch, CirclePatchSchema, invitationState, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { audit, invitations, requireIdentity, wheelFailure } from "@/lib/identity";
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
    const facilitator = personFromNode(await wheel().nodes.get(circle.facilitator_id).catch(() => null));
    const invites = await invitations().listForCircle(id);
    const open = invites.filter((i) => invitationState(i) === "open");
    return NextResponse.json(
      {
        circle: { ...circle, facilitator_name: facilitator?.name ?? circle.facilitator_id },
        members: people,
        me: mine ? { role: mine.role } : null,
        can: {
          invite: isFacilitator || (mine !== undefined && gate.identity.person.role !== "participant"),
          open_ceremony: circle.active && (isFacilitator || mine !== undefined),
          manage: isFacilitator,
          delete: gate.identity.person.role === "admin" && ceremonies.items.length === 0,
        },
        invitations: isFacilitator ? open : { open: open.length },
        ceremonies: ceremonies.items,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "circle read");
  }
}

/** Edit the circle: name, intention, capacity, direction, kind, visibility, active. The facilitator or an admin. */
export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = CirclePatchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid patch", issues: parsed.error.issues }, { status: 400 });
  try {
    const node = await wheel().nodes.get(id);
    const before = circleFromNode(node);
    if (!node || !before) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const me = gate.identity.person;
    const members = membersOf(id, (await wheel().edges.list({ limit: "all" })).items);
    const mayManage = me.role === "admin" || before.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");
    if (!mayManage) return NextResponse.json({ error: "Only the facilitator or an admin edits the circle" }, { status: 403 });
    if (parsed.data.facilitator_id && !members.some((m) => m.person_id === parsed.data.facilitator_id)) {
      return NextResponse.json({ error: "The new facilitator must already be a member" }, { status: 409 });
    }
    const patched = await wheel().nodes.patch(id, circleNodePatch(node, parsed.data));
    const circle = circleFromNode(patched)!;
    const action = parsed.data.active === false && before.active ? "circle.deactivated" : parsed.data.active === true && !before.active ? "circle.reactivated" : "circle.updated";
    await audit(gate.identity, action, { type: "circle", id }, { name: circle.name, changed: Object.keys(parsed.data) }, request);
    return NextResponse.json({ circle }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle patch");
  }
}

/** Delete a circle that held no ceremony: its member relations go, then the node. Admin only. */
export async function DELETE(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const circle = circleFromNode(await wheel().nodes.get(id));
    if (!circle) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const held = await wheel().ceremonies.list({ circle_id: id, limit: 1 });
    if (held.items.length) return NextResponse.json({ error: "A circle that held ceremony is not deleted; deactivate it" }, { status: 409 });
    const members = membersOf(id, (await wheel().edges.list({ limit: "all" })).items);
    for (const m of members) await wheel().edges.remove(m.person_id, id);
    const res = await fetch(`${wheel().baseUrl}/api/nodes/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) return NextResponse.json({ error: `The wheel refused the deletion (${res.status})` }, { status: 502 });
    for (const inv of await invitations().listForCircle(id)) await invitations().revoke(inv.code);
    await audit(gate.identity, "circle.deleted", { type: "circle", id }, { name: circle.name, members_removed: members.length }, request);
    return NextResponse.json({ deleted: id }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle delete");
  }
}
