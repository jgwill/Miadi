/**
 * What `/people/<id>` shows one reader about one person (jgwill/Miadi#1061).
 *
 * The rule of the resolve door (lib/person-info.ts, jgwill/Miadi#1058) holds:
 * a signed-in reader learns what the wheel's directory already shows any
 * signed-in caller, the name and whether a human or an agent. Never an email,
 * a role or a token. A deactivated person is not found. Added here: the
 * circles the reader and that person both sit in, and the latest ceremonies
 * of those circles. A circle the reader does not sit in is never named.
 *
 * The fuller profile is specified, not built: rispecs/person-profile/.
 */

import { circleFromNode, circlesOf, personFromNode } from "@medicine-wheel/community-identity";
import { wheel } from "@/lib/wheel";

export interface PersonPageCircle {
  id: string;
  name: string;
  intention: string;
  direction?: string;
  episode_path?: string;
  /** The person's seat there: member or facilitator. */
  their_role: string;
}

export interface PersonPageCeremony {
  id: string;
  circle_id: string;
  circle_name: string;
  type: string;
  direction: string;
  intention: string;
  timestamp: string;
  closed: boolean;
  /** Both the reader and the person are named among its participants. */
  both_present: boolean;
}

export interface PersonPage {
  id: string;
  name: string;
  being: "human" | "agent";
  /** True when the reader is the person. */
  self: boolean;
  shared_circles: PersonPageCircle[];
  shared_ceremonies: PersonPageCeremony[];
}

/** The page, or null when there is no such active person. `reader` is the signed-in person. */
export async function personPageOf(reader: { id: string }, personId: string, options: { ceremonies?: number } = {}): Promise<PersonPage | null> {
  const node = await wheel().nodes.get(personId).catch(() => null);
  const person = node ? personFromNode(node as Parameters<typeof personFromNode>[0]) : null;
  if (!person || person.status === "deactivated" || typeof person.name !== "string") return null;
  const being = (person as { being?: unknown }).being === "agent" || (node as { type?: unknown }).type === "agent" ? "agent" : "human";

  const edges = (await wheel().edges.list({ limit: "all" })).items;
  const mine = new Set(circlesOf(reader.id, edges).map((m) => m.circle_id));
  const theirs = circlesOf(personId, edges).filter((m) => mine.has(m.circle_id));
  const circles = (
    await Promise.all(
      theirs.map(async (m) => {
        const circle = circleFromNode(await wheel().nodes.get(m.circle_id).catch(() => null));
        return circle ? { circle, role: m.role } : null;
      }),
    )
  ).filter((c): c is NonNullable<typeof c> => c !== null);

  const records = (await Promise.all(circles.map(({ circle }) => wheel().ceremonies.list({ circle_id: circle.id, limit: "all" })))).flatMap((page) => page.items);
  const closed = new Set(records.map((c) => c.closes).filter((x): x is string => typeof x === "string"));
  const names = new Map(circles.map(({ circle }) => [circle.id, circle.name]));
  const ceremonies = records
    .filter((c) => !c.closes && c.circle_id && names.has(c.circle_id))
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, options.ceremonies ?? 8)
    .map((c) => ({
      id: c.id,
      circle_id: c.circle_id!,
      circle_name: names.get(c.circle_id!)!,
      type: c.type,
      direction: c.direction,
      intention: c.intentions?.[0] ?? "",
      timestamp: c.timestamp,
      closed: closed.has(c.id),
      both_present: c.participants.includes(reader.id) && c.participants.includes(personId),
    }));

  return {
    id: personId,
    name: person.name,
    being,
    self: reader.id === personId,
    shared_circles: circles
      .map(({ circle, role }) => ({ id: circle.id, name: circle.name, intention: circle.intention, direction: circle.direction, ...(circle.episode_path ? { episode_path: circle.episode_path } : {}), their_role: role }))
      // "Episode 57" before "Episode 564": numbers inside names are compared as numbers.
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
    shared_ceremonies: ceremonies,
  };
}
