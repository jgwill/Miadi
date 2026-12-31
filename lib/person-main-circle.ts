/**
 * A person's own circle and its first ceremony (miadisabelle/mightyeagle#48, rispecs/gmusic-seat S2).
 *
 * A person keeps one circle of their own, where they and the agents that serve
 * them talk (`person_id`, `person_role: 'main'`). Its main ceremony is the
 * talking circle held there about the person (`subject_id` = the person's node
 * id). The shapes and the finders are `@medicine-wheel/community-identity`
 * 0.27.21 (jgwill/medicine-wheel#189); this is the act, because opening is the
 * consumer's. The rule for when (Q2 of rispecs/gmusic-seat, Jerry 2026-12-08):
 * on the person's first arrival at /me, by the person, or by an admin for a
 * person who asks. Nobody receives one at registration.
 *
 * It needs no `create_circles`: the circle is the person's own, one per person,
 * private. Idempotent from the wheel: an own circle or an open main ceremony
 * already there is answered, never doubled.
 *
 * The agents seated are those the person chose: an agent that serves the
 * person (`SERVES`, said by the person) with a `see_circles` grant, and that
 * the circle lets read through the person. Defining an agent, or saying it
 * serves someone, seats nothing by itself. A call made after the person grants
 * a new agent seats it; a grant withdrawn later unseats nobody here.
 */

import {
  AGENT_SERVICE_EDGE,
  agentReadersOfCircle,
  circleFromNode,
  circleNode,
  circleNodePatch,
  membersOf,
  membershipEdge,
  NewCircleSchema,
  personCircleOf,
  personFromNode,
  personMainCeremonyOf,
  personMainCircle,
  SEE_CIRCLES,
  serviceGrantsOf,
  type Circle,
  type KinshipEdge,
  type Person,
} from "@medicine-wheel/community-identity";
import { audit, seatHolderNodes, type Identity } from "@/lib/identity";
import { circleNamedNow, ownCirclePatch } from "@/lib/person-circle-rename";
import { wheel } from "@/lib/wheel";

export type PersonCircleHold =
  | { state: "refused"; status: 403 | 404 | 409; reason: string }
  | {
      state: "opened" | "already-open";
      circle: { id: string; name: string; opened: boolean };
      ceremony: { id: string; opened: boolean };
      /** Everyone seated in the circle now. */
      seated: string[];
      /** The agents this call seated. */
      agents_seated: { id: string; name: string }[];
    };

/** The agents the person chose to see their circles: `SERVES` to the person, said by the person, with a `see_circles` grant. */
export function chosenAgentIds(person_id: string, edges: readonly KinshipEdge[]): string[] {
  const ids = edges
    .filter((e) => e.kinship_type === AGENT_SERVICE_EDGE && e.to_id === person_id && e.context?.stated_by === person_id)
    .filter((e) => serviceGrantsOf(e.context).some((g) => g.kind === SEE_CIRCLES))
    .map((e) => e.from_id);
  return [...new Set(ids)];
}

export async function openPersonMainCircle(identity: Identity, input: { personId: string; request?: Request }): Promise<PersonCircleHold> {
  const me = identity.person;
  if (me.id.startsWith("system:")) return { state: "refused", status: 403, reason: "Sign in as a person to open a circle of your own" };
  if (me.id !== input.personId && me.role !== "admin") return { state: "refused", status: 403, reason: "A person's own circle is opened by that person, or by an admin for them" };
  const person = personFromNode(await wheel().nodes.get(input.personId).catch(() => null));
  if (!person) return { state: "refused", status: 404, reason: `No person ${input.personId}` };
  if (person.status === "deactivated") return { state: "refused", status: 409, reason: `${person.name} is deactivated` };

  const [nodes, edgeList] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
  let edges = edgeList.items as KinshipEdge[];
  const circles = nodes.items.map(circleFromNode).filter((c): c is Circle => c !== null);
  let circle = personCircleOf(person.id, circles);
  let circleNodeNow = circle ? nodes.items.find((n) => n.id === circle!.id) ?? null : null;
  let opened = false;

  const seat = async (circleId: string, personId: string, role: "member" | "facilitator") => {
    const edge = membershipEdge(personId, circleId, role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    // One seat per person and circle, whether or not the list read before already holds the new edge.
    edges = [...edges.filter((e) => !(e.from_id === edge.from_id && e.to_id === edge.to_id && e.relationship_type === edge.relationship_type)), edge as KinshipEdge];
  };

  if (!circle) {
    const parsed = NewCircleSchema.parse(personMainCircle({ id: person.id, name: person.name }));
    const node = circleNode(parsed);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    try {
      await seat(created.id, person.id, "facilitator");
    } catch (error) {
      // A circle its person cannot reach is taken back, never left behind.
      await wheel().nodes.remove(created.id).catch(() => undefined);
      throw error;
    }
    await audit(identity, "circle.created", { type: "circle", id: created.id }, { name: created.name, facilitator_id: person.id, person_id: person.id, person_role: "main", ...(me.id !== person.id ? { for: person.id } : {}) }, input.request);
    circle = circleFromNode(created);
    circleNodeNow = created;
    if (!circle) return { state: "refused", status: 409, reason: `the wheel did not return circle ${created.id} as a circle` };
    opened = true;
  }

  if (!opened && ownCirclePatch(circle, person.name)) {
    await renamePersonMainCircle(identity, { personId: person.id, name: person.name, request: input.request });
    circle = circleNamedNow(circle, person);
  }

  // Seat the chosen agents before the ceremony opens: its participants are the circle's members at that moment.
  const agentsSeated: { id: string; name: string }[] = [];
  const chosen = new Set(chosenAgentIds(person.id, edges));
  if (chosen.size) {
    const readers = agentReadersOfCircle(circle.id, { edges, circles: circleNodeNow ? [circleNodeNow] : [] });
    const agents = new Map((await seatHolderNodes()).map(personFromNode).filter((p): p is Person => p !== null).map((p) => [p.id, p]));
    for (const reader of readers) {
      if (reader.through_person_id !== person.id || !reader.sees || !chosen.has(reader.agent_id)) continue;
      if (membersOf(circle.id, edges).some((m) => m.person_id === reader.agent_id)) continue;
      const agent = agents.get(reader.agent_id);
      if (!agent || agent.status === "deactivated") continue;
      await seat(circle.id, agent.id, "member");
      await audit(identity, "circle.member_added", { type: "circle", id: circle.id }, { person_id: agent.id, name: agent.name, role: "member", serves: person.id }, input.request);
      agentsSeated.push({ id: agent.id, name: agent.name });
    }
  }
  const seated = membersOf(circle.id, edges).map((m) => m.person_id);
  const circleRef = { id: circle.id, name: circle.name, opened };

  const held = await wheel().ceremonies.list({ circle_id: circle.id, limit: "all" });
  const existing = personMainCeremonyOf(held.items, { person_id: person.id, circle_id: circle.id });
  if (existing) {
    return { state: opened ? "opened" : "already-open", circle: circleRef, ceremony: { id: existing.id, opened: false }, seated, agents_seated: agentsSeated };
  }
  const ceremony = await wheel().ceremonies.create({
    type: "talking_circle",
    direction: "east",
    participants: seated,
    medicines_used: [],
    intentions: [circle.intention],
    circle_id: circle.id,
    subject_id: person.id,
    source: `miadi:/api/identity/people/${person.id}/circle`,
    relations_honored: [person.id],
  });
  await audit(identity, "ceremony.opened", { type: "ceremony", id: ceremony.id }, { type: ceremony.type, direction: ceremony.direction, circle_id: circle.id, subject_id: person.id, main: true }, input.request);
  return { state: "opened", circle: circleRef, ceremony: { id: ceremony.id, opened: true }, seated, agents_seated: agentsSeated };
}

/**
 * The person's own circle takes the name the person has now, where the wheel wrote the name it holds
 * (lib/person-circle-rename.ts). Every door that writes a person's name calls it, and so does the
 * person's arrival at their circle, for one left with a former name. Answers the circle renamed, or
 * null when there is none or it keeps what it holds. The person is already renamed when it runs, and
 * the circle reads under the new name either way, so a wheel that refuses it is logged and stops nothing.
 */
export async function renamePersonMainCircle(identity: Identity, input: { personId: string; name: string; former?: string; request?: Request }): Promise<{ id: string; name: string } | null> {
  try {
    const nodes = await wheel().nodes.list({ type: "circle", limit: "all" });
    const circle = personCircleOf(input.personId, nodes.items.map(circleFromNode).filter((c): c is Circle => c !== null));
    const node = circle ? nodes.items.find((n) => n.id === circle.id) : undefined;
    const patch = circle ? ownCirclePatch(circle, input.name, input.former) : null;
    if (!circle || !node || !patch) return null;
    const renamed = circleFromNode(await wheel().nodes.patch(circle.id, circleNodePatch(node, patch))) ?? circle;
    await audit(identity, "circle.updated", { type: "circle", id: circle.id }, { name: renamed.name, changed: Object.keys(patch), person_renamed: input.personId }, input.request);
    return { id: circle.id, name: renamed.name };
  } catch (err) {
    console.error(`[person-main-circle] the own circle of ${input.personId} keeps its former name on the wheel: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}
