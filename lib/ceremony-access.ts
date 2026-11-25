import { circleFromNode, circlesSeenBy, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import type { Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

type CeremonyScope = { participants: string[]; circle_id?: string | null };
type Edges = Awaited<ReturnType<ReturnType<typeof wheel>["edges"]["list"]>>["items"];
type Circle = ReturnType<typeof circleFromNode>;

export interface CeremonyReaderOptions {
  /** Only a seat counts (participant, member, facilitator): what "every circle I sit in" means when the wheel's memory is asked. #690 */
  seatOnly?: boolean;
  /**
   * Also admit an agent that sees the ceremony's circle through a person it
   * serves (Episode 580, phase 2). Asked for by the doors that only read a
   * ceremony: the ceremony, its diary, the list, a circle's ceremonies. Every
   * other caller leaves it out, so what gates a write, a question to the
   * memory or a share is what it was. Seeing is not speaking: a turn, a
   * witness and a diary entry check a seat of their own.
   */
  agentView?: boolean;
  /** Lists the caller already read, so they are not read again. */
  edges?: Edges;
  circles?: ReadonlyMap<string, Circle>;
}

/**
 * A reader bound to one identity. Edges and circle nodes are loaded at most
 * once, so filtering a list of ceremonies costs one edge scan, not one each.
 */
export function ceremonyReader(identity: Identity, options: CeremonyReaderOptions = {}) {
  let edges: Promise<Edges> | null = null;
  const circles = new Map<string, Promise<Circle>>();
  if (options.edges) edges = Promise.resolve(options.edges);
  for (const [id, c] of options.circles ?? []) circles.set(id, Promise.resolve(c));
  const allEdges = () => (edges ??= wheel().edges.list({ limit: "all" }).then((page) => page.items));
  const circle = (id: string) => {
    if (!circles.has(id)) circles.set(id, wheel().nodes.get(id).then(circleFromNode));
    return circles.get(id)!;
  };
  /**
   * A view through a person holds only while that person is active: when they are deactivated the
   * view ends, and it returns if they are reactivated. A person the wheel cannot be asked about
   * counts as not active. Asked once per person.
   */
  const active = new Map<string, Promise<boolean>>();
  const isActive = (personId: string) => {
    if (!active.has(personId)) {
      active.set(personId, wheel().nodes.get(personId).then((node) => { const person = personFromNode(node); return person !== null && person.status !== "deactivated"; }, () => false));
    }
    return active.get(personId)!;
  };
  /** Per circle: does this identity see it through a person it serves? Asked once per circle. */
  const seen = new Map<string, Promise<boolean>>();
  const seesThroughAPerson = (node: NonNullable<Circle>, items: Edges): Promise<boolean> => {
    if (!seen.has(node.id)) {
      // The wheel's own reading: a service relation with a see_circles grant, the membership of the
      // person served, the grant's scope, then the circle's answer (or its default when nobody set one).
      const answering = { id: node.id, name: node.name, type: "circle" as const, metadata: { facilitator_id: node.facilitator_id, ...(node.agent_readers ? { agent_readers: node.agent_readers } : {}) }, created_at: node.created_at, updated_at: node.updated_at };
      const through = circlesSeenBy(identity.person.id, { edges: items, circles: [answering] }).filter((view) => view.circle_id === node.id).map((view) => view.through_person_id);
      seen.set(node.id, Promise.all(through.map(isActive)).then((each) => each.some(Boolean)));
    }
    return seen.get(node.id)!;
  };

  /**
   * Private integration readers/admins, participants and the ceremony's circle.
   * With `seatOnly`, only a seat counts. With `agentView`, an agent that sees
   * the circle through a person it serves reads too.
   */
  return async function canRead(ceremony: CeremonyScope): Promise<boolean> {
    if (!options.seatOnly && (identity.system || identity.person.role === "admin")) return true;
    const id = identity.person.id;
    if (ceremony.participants.includes(id)) return true;
    if (!ceremony.circle_id) return false;
    const [node, items] = await Promise.all([circle(ceremony.circle_id), allEdges()]);
    if (node?.facilitator_id === id || membersOf(ceremony.circle_id, items).some((member) => member.person_id === id)) return true;
    return options.agentView === true && !options.seatOnly && !!node && (await seesThroughAPerson(node, items));
  };
}

export function canReadCeremony(identity: Identity, ceremony: CeremonyScope, options: Pick<CeremonyReaderOptions, "agentView"> = {}): Promise<boolean> {
  return ceremonyReader(identity, options)(ceremony);
}
