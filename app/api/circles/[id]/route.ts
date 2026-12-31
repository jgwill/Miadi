import { NextResponse } from "next/server";
import { circleFromNode, circleNodePatch, CirclePatchSchema, invitationCircles, invitationState, membersOf, membershipEdge, personFromNode } from "@medicine-wheel/community-identity";
import { holdsLastFacilitatorSeat } from "@/lib/miadi-factory";
import { audit, invitations, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { EPISODE_PATH } from "@/lib/episode-wheel";
import { ceremonyReader } from "@/lib/ceremony-access";
import { circleFor, readsAgentReaders } from "@/lib/agent-kinship";
import { circleNamedNow } from "@/lib/person-circle-rename";
import { ceremonyContext } from "@/lib/ceremony-context";
import { roomEpisodeSummary } from "@/lib/room-episode";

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
    const [edges, ceremonies] = await Promise.all([wheel().edges.list({ to: id, limit: "all" }), wheel().ceremonies.list({ circle_id: id, limit: "all" })]);
    const memberships = membersOf(id, edges.items);
    const me = gate.identity.person.id;
    const mine = memberships.find((m) => m.person_id === me);
    const isFacilitator = mine?.role === "facilitator" || circle.facilitator_id === me || gate.identity.person.role === "admin";
    // Members see each other's names and roles; emails are for whoever manages the seating.
    const people = await Promise.all(memberships.map(async (m) => {
      const person = personFromNode(await wheel().nodes.get(m.person_id));
      if (person && !isFacilitator) delete person.email;
      return { ...m, person };
    }));
    const facilitator = personFromNode(await wheel().nodes.get(circle.facilitator_id).catch(() => null));
    const invites = await invitations().listForCircle(id);
    const seen = await visibleTo(gate.identity, ceremonies.items);
    const open = invites.filter((i) => invitationState(i) === "open");
    return NextResponse.json(
      {
        // The circle's answer to agents goes to the callers its agent-readers door admits, and to nobody else.
        circle: { ...circleFor(circleNamedNow(circle, facilitator), readsAgentReaders(gate.identity, circle, memberships)), facilitator_name: facilitator?.name ?? circle.facilitator_id },
        members: people,
        me: mine ? { role: mine.role } : null,
        // Standing in the circle comes from the seat: its facilitator and an admin may do everything here.
        // Any other member needs the platform permission, as the routes themselves check.
        can: {
          invite: isFacilitator || (mine !== undefined && (await may(gate.identity, "invite_members"))),
          open_ceremony: circle.active && (isFacilitator || (mine !== undefined && (await may(gate.identity, "facilitate_ceremony")))),
          manage: isFacilitator,
          leave: mine !== undefined && circle.facilitator_id !== me && !holdsLastFacilitatorSeat(circle, memberships, me),
          delete: gate.identity.person.role === "admin" && ceremonies.items.length === 0,
        },
        invitations: isFacilitator ? open : { open: open.length },
        // What the circle held is read by its people: a visitor (arrived by invitation) sees only what they took part in.
        ceremonies: seen,
        // Episode titles and circle names for the cards (lib/ceremony-context.ts).
        context: await ceremonyContext(seen),
        // The episode the circle serves, for the page's context card (jgwill/Miadi#1061).
        episode: roomEpisodeSummary(circle.episode_path),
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
  if (typeof parsed.data.episode_path === "string" && !EPISODE_PATH.test(parsed.data.episode_path)) {
    return NextResponse.json({ error: "Invalid episode_path", message: "episode_path names an episode folder, or null releases the circle from one" }, { status: 400 });
  }
  try {
    const node = await wheel().nodes.get(id);
    const before = circleFromNode(node);
    if (!node || !before) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const me = gate.identity.person;
    // An episode's Root Circle is held by the Miadi Factory and opens through the episode's door, not by a patch.
    if (parsed.data.episode_role === "main" && before.episode_role !== "main") {
      return NextResponse.json({ error: "An episode's Root Circle opens through POST /api/chronicle/episodes/<ref>/circle" }, { status: 409 });
    }
    // A person's own circle opens through the person's own door, not by a patch (miadisabelle/mightyeagle#48).
    if (parsed.data.person_role === "main" && before.person_role !== "main") {
      return NextResponse.json({ error: "A person's own circle opens through POST /api/identity/people/<id>/circle" }, { status: 409 });
    }
    if (typeof parsed.data.person_id === "string" && parsed.data.person_id !== before.person_id && parsed.data.person_id !== me.id && me.role !== "admin") {
      return NextResponse.json({ error: "A circle is given to another person by an admin" }, { status: 403 });
    }
    const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
    const mayManage = me.role === "admin" || before.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");
    if (!mayManage) return NextResponse.json({ error: "Only the facilitator or an admin edits the circle" }, { status: 403 });
    if (parsed.data.facilitator_id && !members.some((m) => m.person_id === parsed.data.facilitator_id)) {
      return NextResponse.json({ error: "The new facilitator must already be a member" }, { status: 409 });
    }
    const patched = await wheel().nodes.patch(id, circleNodePatch(node, parsed.data));
    const circle = circleFromNode(patched)!;
    const handedTo = parsed.data.facilitator_id && parsed.data.facilitator_id !== before.facilitator_id ? parsed.data.facilitator_id : undefined;
    if (handedTo) {
      // Rewire the seats: the former facilitator stays as a member, the new one holds the space.
      const reseat = async (personId: string, role: "member" | "facilitator") => {
        await wheel().edges.remove(personId, id).catch(() => undefined);
        const e = membershipEdge(personId, id, role);
        await wheel().edges.create({ from_id: e.from_id, to_id: e.to_id, relationship_type: e.relationship_type, strength: e.strength, ceremony_honored: e.ceremony_honored, obligations: e.obligations });
      };
      if (members.some((m) => m.person_id === before.facilitator_id)) await reseat(before.facilitator_id, "member");
      await reseat(handedTo, "facilitator");
      await audit(gate.identity, "circle.facilitator_changed", { type: "circle", id }, { name: circle.name, from: before.facilitator_id, to: handedTo }, request);
    }
    const rest = Object.keys(parsed.data).filter((k) => k !== "facilitator_id");
    if (rest.length) {
      const action = parsed.data.active === false && before.active ? "circle.deactivated" : parsed.data.active === true && !before.active ? "circle.reactivated" : "circle.updated";
      await audit(gate.identity, action, { type: "circle", id }, { name: circle.name, changed: rest }, request);
    }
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
    const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
    for (const m of members) await wheel().edges.remove(m.person_id, id);
    const res = await fetch(`${wheel().baseUrl}/api/nodes/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) return NextResponse.json({ error: `The wheel refused the deletion (${res.status})` }, { status: 502 });
    // A code that also opens other circles stays open for them (jgwill/Miadi#736).
    for (const inv of await invitations().listForCircle(id)) if (invitationCircles(inv).length === 1) await invitations().revoke(inv.code);
    await audit(gate.identity, "circle.deleted", { type: "circle", id }, { name: circle.name, members_removed: members.length }, request);
    return NextResponse.json({ deleted: id }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle delete");
  }
}

async function visibleTo<T extends { participants: string[]; circle_id?: string | null }>(identity: Parameters<typeof ceremonyReader>[0], items: T[]): Promise<T[]> {
  const canRead = ceremonyReader(identity, { agentView: true });
  const keep = await Promise.all(items.map((c) => canRead(c)));
  return items.filter((_, i) => keep[i]);
}
