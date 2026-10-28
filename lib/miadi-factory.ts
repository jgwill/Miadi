/**
 * The Miadi Factory as a person on the chronicle wheel (jgwill/Miadi#867).
 *
 * A call that passes the writer gate with no person behind it is the Factory
 * acting (K12). Until 2026-10-28 that identity was made up in code
 * (`system:factory`) and no circle could name it. Guillaume, 2026-10-28: the
 * Root Circle an episode is born with is owned by that system user. The
 * Factory is now an `agent` seat on the wheel ("Miadi Factory", mail
 * miadi@sanctuaireagentique.com, GitHub `miadifactory`), named to this host
 * by `MIADI_FACTORY_PERSON` (its node id). It holds no token of its own: the
 * writer token is how software reaches it, and its seat role
 * (`integration_ai`) grants nothing beyond that.
 *
 * Without `MIADI_FACTORY_PERSON` the Factory is the synthetic `system:factory`
 * it was before, and the circles it opens are held by the episode's author as
 * they were. When it is set and the wheel does not answer it, a Root Circle is
 * owed rather than opened under another holder.
 */

import { personFromNode, type Person } from "@medicine-wheel/community-identity";
import type { Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const FACTORY_SYSTEM_ID = "system:factory";

function syntheticFactory(): Person {
  const now = "2026-10-26T00:00:00.000Z";
  return { id: FACTORY_SYSTEM_ID, name: "Miadi Factory", role: "admin", being: "agent", status: "active", api_access: false, created_at: now, updated_at: now };
}

/** The id `MIADI_FACTORY_PERSON` names on this host, read at each call; no wheel read. */
export function factoryPersonId(): string | undefined {
  return process.env.MIADI_FACTORY_PERSON?.trim() || undefined;
}

/** The Factory's seat on the wheel: the active person `MIADI_FACTORY_PERSON` names, or null. Read at each call. */
export async function factoryPerson(): Promise<Person | null> {
  const id = factoryPersonId();
  if (!id) return null;
  const person = personFromNode(await wheel().nodes.get(id).catch(() => null));
  if (person && person.status !== "deactivated") return person;
  console.warn(`[miadi-factory] MIADI_FACTORY_PERSON=${id} is not an active person on the wheel`);
  return null;
}

/** The Factory holds circles and does not speak in them: it is no participant of a ceremony. */
export function withoutFactory(ids: string[]): string[] {
  const factory = factoryPersonId();
  return factory ? ids.filter((id) => id !== factory) : ids;
}

/**
 * A circle the Factory holds keeps a person in a facilitator's seat, the way a
 * circle a person holds keeps its facilitator: the last one is not removed and
 * does not leave until someone else takes a facilitator's seat or the circle is
 * handed to a person.
 */
export function holdsLastFacilitatorSeat(circle: { facilitator_id: string }, members: { person_id: string; role: string }[], personId: string): boolean {
  const factory = factoryPersonId();
  if (!factory || circle.facilitator_id !== factory || personId === factory) return false;
  const facilitators = members.filter((m) => m.role === "facilitator" && m.person_id !== factory);
  return facilitators.length === 1 && facilitators[0].person_id === personId;
}

/** Who acts when the Factory does: its seat on the wheel (read here unless given), else `system:factory`. The audit names it. */
export async function factoryIdentity(seat?: Person | null): Promise<Identity> {
  const person = seat === undefined ? await factoryPerson() : seat;
  return { system: "writer", person: person ?? syntheticFactory() };
}

/** A call through the writer gate with no person behind it: the Factory acts. */
export function actsAsFactory(identity: Identity | null): boolean {
  return identity?.system === "writer";
}
