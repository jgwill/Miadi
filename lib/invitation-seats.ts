/**
 * Where an invitation code seats the person who uses it. A code opens one
 * circle or several (`circle_ids`, @medicine-wheel/community-identity 0.17.5,
 * jgwill/Miadi#736); register, accept and join all seat through here so a
 * code means the same thing at every door.
 */

import { circleFromNode, invitationCircles, membersOf, membershipEdge, type Circle, type CircleRole, type InvitationRecord } from "@medicine-wheel/community-identity";
import { wheel } from "@/lib/wheel";

export interface SeatPlan {
  /** Circles the person can take a seat in now, in the code's order. */
  open: Circle[];
  /** Circles where the person already sits, with the role they hold there. */
  already: { circle: Circle; role: string }[];
  /** Circles the code names that seat nobody now. */
  closed: { id: string; name?: string; reason: "gone" | "inactive" | "full" }[];
}

/** Sort every circle the code opens into open, already seated and closed. Reads only. */
export async function seatPlan(invitation: InvitationRecord, personId?: string): Promise<SeatPlan> {
  const ids = invitationCircles(invitation);
  const [nodes, edges] = await Promise.all([Promise.all(ids.map((id) => wheel().nodes.get(id))), wheel().edges.list({ limit: "all" })]);
  const plan: SeatPlan = { open: [], already: [], closed: [] };
  ids.forEach((id, i) => {
    const circle = circleFromNode(nodes[i]);
    if (!circle) return plan.closed.push({ id, reason: "gone" });
    const members = membersOf(id, edges.items);
    const seat = personId ? members.find((m) => m.person_id === personId) : undefined;
    if (seat) return plan.already.push({ circle, role: seat.role });
    if (!circle.active) return plan.closed.push({ id, name: circle.name, reason: "inactive" });
    if (circle.capacity !== undefined && members.length >= circle.capacity) return plan.closed.push({ id, name: circle.name, reason: "full" });
    plan.open.push(circle);
  });
  return plan;
}

/** Why the first closed circle seats nobody, as the routes have always said it. */
export function closedReason(plan: SeatPlan): { error: string; status: number } {
  const first = plan.closed[0];
  if (!first || first.reason === "gone") return { error: "The circle behind this code no longer exists", status: 404 };
  return first.reason === "inactive" ? { error: "That circle is inactive", status: 409 } : { error: "The circle is full", status: 409 };
}

/** Weave a `member_of` edge into each circle. The caller has already spent the code. */
export async function seatIn(personId: string, circles: Circle[], role: CircleRole): Promise<void> {
  for (const circle of circles) {
    const edge = membershipEdge(personId, circle.id, role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
  }
}

/** The circles a response names: id and name only. */
export const named = (circles: Circle[]) => circles.map((c) => ({ id: c.id, name: c.name }));
