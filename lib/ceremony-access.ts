import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import type { Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

type CeremonyScope = { participants: string[]; circle_id?: string | null };
type Edges = Awaited<ReturnType<ReturnType<typeof wheel>["edges"]["list"]>>["items"];

/**
 * A reader bound to one identity. Edges and circle nodes are loaded at most
 * once, so filtering a list of ceremonies costs one edge scan, not one each.
 */
/** `edges` and `circles`: lists the caller already read, so they are not read again. */
export function ceremonyReader(identity: Identity, options: { seatOnly?: boolean; edges?: Edges; circles?: ReadonlyMap<string, ReturnType<typeof circleFromNode>> } = {}) {
  let edges: Promise<Edges> | null = null;
  const circles = new Map<string, Promise<ReturnType<typeof circleFromNode>>>();
  if (options.edges) edges = Promise.resolve(options.edges);
  for (const [id, c] of options.circles ?? []) circles.set(id, Promise.resolve(c));
  const allEdges = () => (edges ??= wheel().edges.list({ limit: "all" }).then((page) => page.items));
  const circle = (id: string) => {
    if (!circles.has(id)) circles.set(id, wheel().nodes.get(id).then(circleFromNode));
    return circles.get(id)!;
  };

  /**
   * Private integration readers/admins, participants and the ceremony's circle.
   * With `seatOnly`, only a seat counts (participant, member, facilitator): what
   * "every circle I sit in" means when the wheel's memory is asked. #690
   */
  return async function canRead(ceremony: CeremonyScope): Promise<boolean> {
    if (!options.seatOnly && (identity.system || identity.person.role === "admin")) return true;
    const id = identity.person.id;
    if (ceremony.participants.includes(id)) return true;
    if (!ceremony.circle_id) return false;
    const [node, items] = await Promise.all([circle(ceremony.circle_id), allEdges()]);
    return node?.facilitator_id === id ||
      membersOf(ceremony.circle_id, items).some((member) => member.person_id === id);
  };
}

export function canReadCeremony(identity: Identity, ceremony: CeremonyScope): Promise<boolean> {
  return ceremonyReader(identity)(ceremony);
}
