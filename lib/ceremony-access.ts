import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import type { Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

type CeremonyScope = { participants: string[]; circle_id?: string | null };

/** Private integration readers/admins, participants and the ceremony's circle. */
export async function canReadCeremony(identity: Identity, ceremony: CeremonyScope): Promise<boolean> {
  if (identity.system || identity.person.role === "admin") return true;
  const id = identity.person.id;
  if (ceremony.participants.includes(id)) return true;
  if (!ceremony.circle_id) return false;
  const [node, edges] = await Promise.all([
    wheel().nodes.get(ceremony.circle_id),
    wheel().edges.list({ limit: "all" }),
  ]);
  return circleFromNode(node)?.facilitator_id === id ||
    membersOf(ceremony.circle_id, edges.items).some(member => member.person_id === id);
}
