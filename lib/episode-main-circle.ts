/**
 * An episode's main circle and its main ceremony (jgwill/Miadi#867, Episode 563).
 *
 * Every episode the door mints for a person is born with one place where its
 * person and its agent-spirits talk as it develops: the main circle
 * (`episode_role: 'main'`, opened for the episode) and in it the main
 * ceremony, a talking circle held about the episode itself (`subject_id` =
 * `chronicle:<episode>`). The shapes, the names and the finders are
 * `@medicine-wheel/community-identity` 0.26.1 (jgwill/medicine-wheel#168);
 * this is the act, because a circle is opened by a person. The rules are those
 * of `POST /api/circles`, `POST /api/circles/[id]/members` and
 * `POST /api/circles/[id]/ceremonies`. Idempotent from the wheel: a main
 * circle or an open main ceremony already there is answered, never doubled.
 * Whatever cannot happen is answered as owed, with the reason, never thrown.
 *
 * The Factory opens it too (K12, William 2026-10-26: "the circle can only be
 * opened by a person is not something acceptable here"). A call that passed
 * the writer gate with no person behind it is the Factory acting for the
 * episode's author, and the note says who it was opened for.
 *
 * The Factory holds it (Guillaume 2026-10-28: the Root Circle is owned by the
 * system user). When the Factory has its seat on the wheel
 * (`lib/miadi-factory.ts`), it is the circle's `facilitator_id` and the
 * person, or the author it acts for, sits beside it as a facilitator, so they
 * keep every right a facilitator has: naming the circle, seating people,
 * opening and closing ceremonies. The author's seat is written before the
 * Factory takes the circle (a circle whose seat cannot be written is taken
 * back), and a Factory call seats the author in one left with no person in a
 * facilitator's seat. A main circle opened before that is handed to
 * the Factory only when asked (`handToFactory`), its facilitator kept in a
 * facilitator's seat: a circle someone handed away on purpose stays where they
 * put it. The Factory holds the circle and does not speak in it: it is not a
 * participant of the main ceremony.
 */

import {
  circleFromNode,
  circleNode,
  circleNodePatch,
  EPISODE_CIRCLE_NAME_KEYS,
  episodeCircleNames,
  episodeMainCircle,
  episodeSubjectId,
  mainCeremonyOf,
  mainCircleOf,
  membersOf,
  membershipEdge,
  NewCircleSchema,
  personFromNode,
  type Circle,
  type Person,
  type EpisodeCircleName,
  type EpisodeCircleNameKey,
} from "@medicine-wheel/community-identity";
import { audit, may, seatHolderNodes, type Identity } from "@/lib/identity";
import { actsAsFactory, factoryIdentity, factoryPerson, factoryPersonId, withoutFactory } from "@/lib/miadi-factory";
import { wheel } from "@/lib/wheel";
import { writeCeremonyNote, type CeremonyNoteResult } from "@/lib/chronicle-vessel";
import { PERSON_REQUIRED } from "@/lib/review-ceremony";

export interface MainCircleInput {
  episodePath: string;
  episodeNumber?: number;
  title?: string;
  /** The episode's goal: what the main ceremony holds when no intention is given. */
  goal?: string;
  /** The circle's name: one of `names`, or the person's own. Absent: the host's default. */
  name?: string;
  /** What the main ceremony holds, in the person's words. Absent: the episode's goal. */
  intention?: string;
  /** The agent-spirits to seat as members, by person id or exact name. Absent: `MIADI_EPISODE_SPIRITS`. */
  spirits?: string[];
  /** When the Factory opens it: the episode's author, by person id or exact name. Absent: `MIADI_EPISODE_AUTHOR`. */
  author?: string;
  /** Hand a main circle a person holds to the Factory, its facilitator kept in a facilitator's seat. A facilitator, an admin or the Factory asks. */
  handToFactory?: boolean;
  request?: Request;
}

/** A person on the wheel by id or exact name (case ignored), active. */
export async function personByRef(ref: string | undefined): Promise<Person | null> {
  const wanted = ref?.trim();
  if (!wanted) return null;
  const people = (await seatHolderNodes()).map(personFromNode).filter((p): p is Person => p !== null);
  const person = people.find((p) => p.id === wanted) ?? people.find((p) => p.name.toLowerCase() === wanted.toLowerCase());
  return person && person.status !== "deactivated" ? person : null;
}

/** The episode's author, whom the Factory seats as facilitator: the one named, else `MIADI_EPISODE_AUTHOR`. */
export function episodeAuthor(named?: string): Promise<Person | null> {
  return personByRef(named?.trim() || process.env.MIADI_EPISODE_AUTHOR);
}

export const NO_AUTHOR = "the Factory opens a circle for the episode's author: name one (author), or set MIADI_EPISODE_AUTHOR";

export type MainCircleHold =
  | { state: "owed"; reason: string; names: EpisodeCircleName[] }
  | {
      state: "opened" | "already-open";
      /** `handed`: an older main circle the Factory took into its holding on this call. */
      circle: { id: string; name: string; opened: boolean; facilitator_id: string; handed?: boolean };
      ceremony: { id: string; opened: boolean };
      /** The members seated now, the agent-spirits among them. */
      seated: string[];
      /** Spirits that could not be seated, with the reason. */
      unseated: { spirit: string; reason: string }[];
      note?: CeremonyNoteResult;
      /** The default name and its variations, for the person to choose from. */
      names: EpisodeCircleName[];
    };

/** The kind of name the host gives a main circle by default (`MIADI_EPISODE_CIRCLE_NAME`), read at each call. */
export function defaultNameKey(): EpisodeCircleNameKey | undefined {
  const key = process.env.MIADI_EPISODE_CIRCLE_NAME?.trim();
  return key && (EPISODE_CIRCLE_NAME_KEYS as readonly string[]).includes(key) ? (key as EpisodeCircleNameKey) : undefined;
}

/** The default name of an episode's main circle and its variations, the host's default first. */
export function mainCircleNames(episode: { path: string; number?: number; title?: string }): EpisodeCircleName[] {
  return episodeCircleNames(episode, { first: defaultNameKey() });
}

function spiritsFrom(input: MainCircleInput): string[] {
  const named = input.spirits ?? (process.env.MIADI_EPISODE_SPIRITS ?? "").split(",");
  return [...new Set(named.map((s) => s.trim()).filter(Boolean))];
}

/** The seat rule of POST /api/circles/[id]/ceremonies. */
function mayHoldIn(circle: Circle, identity: Identity, members: { person_id: string; role: string }[], facilitates: boolean): boolean {
  const me = identity.person;
  if (me.role === "admin" || circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator")) return true;
  return facilitates && members.some((m) => m.person_id === me.id);
}

export async function openEpisodeMainCircle(identity: Identity | null, input: MainCircleInput): Promise<MainCircleHold> {
  const episode = { path: input.episodePath, number: input.episodeNumber, title: input.title };
  const names = mainCircleNames(episode);
  const factory = actsAsFactory(identity);
  if (!identity || (!factory && identity.person.id.startsWith("system:"))) return { state: "owed", reason: PERSON_REQUIRED, names };
  // The facilitator: the person calling, or the author the Factory acts for. The actor is who the audit names.
  const author = factory ? await episodeAuthor(input.author) : null;
  if (factory && !author) return { state: "owed", reason: NO_AUTHOR, names };
  const me = author ?? identity.person;
  // The Factory's seat holds the circle; with none named on this host, the facilitator does, as before 2026-10-28.
  const holder = await factoryPerson();
  const ownerId = holder?.id ?? me.id;
  const actor = factory ? await factoryIdentity(holder) : identity;
  const forAuthor = factory ? { for: me.id } : {};

  const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
  const circles = nodes.items.map(circleFromNode).filter((c): c is Circle => c !== null);
  let circle = mainCircleOf(input.episodePath, circles);
  let circleOpened = false;
  let handed = false;
  let members = circle ? membersOf(circle.id, edges.items) : [];
  // A private circle is named to its members and admins only: anyone else learns that it exists, not what it is.
  if (circle && !factory && !circle.is_public && me.role !== "admin" && circle.facilitator_id !== me.id && !members.some((m) => m.person_id === me.id)) {
    return { state: "owed", reason: "this episode's circle is already open; its facilitator or an admin seats you in it", names };
  }
  const seat = async (circleId: string, personId: string, role: "member" | "facilitator") => {
    // One seat per person: a member who becomes a facilitator is reseated, as the hand-over door does.
    if (members.some((m) => m.person_id === personId)) await wheel().edges.remove(personId, circleId).catch(() => undefined);
    const edge = membershipEdge(personId, circleId, role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    members = [...members.filter((m) => m.person_id !== personId), { person_id: personId, circle_id: circleId, role, since: new Date().toISOString() }];
  };
  const facilitates = (c: Circle) => factory || me.role === "admin" || c.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");

  if (!circle) {
    if (!factory && !(await may(identity, "create_circles"))) {
      return { state: "owed", reason: `your role (${me.role}) does not carry create_circles; a facilitator or an admin can open this episode's circle`, names };
    }
    if (factoryPersonId() && !holder) {
      return { state: "owed", reason: `MIADI_FACTORY_PERSON (${factoryPersonId()}) is not an active person on the wheel, so no one would hold this episode's circle`, names };
    }
    const parsed = NewCircleSchema.parse(episodeMainCircle(episode, ownerId, { name: input.name ?? names[0].name }));
    const node = circleNode(parsed);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    // The person first: a circle the Factory holds with nobody in a facilitator's seat could not be reached by them.
    try {
      await seat(created.id, me.id, "facilitator");
    } catch (error) {
      // No ceremony is held in it yet: a circle its person cannot reach is taken back, never left behind.
      await wheel().nodes.remove(created.id).catch(() => undefined);
      throw error;
    }
    if (ownerId !== me.id) await seat(created.id, ownerId, "facilitator");
    await audit(actor, "circle.created", { type: "circle", id: created.id }, { name: created.name, facilitator_id: ownerId, episode_path: input.episodePath, episode_role: "main", ...forAuthor, ...(ownerId !== me.id ? { seated_facilitator: me.id } : {}) }, input.request);
    circle = circleFromNode(created);
    if (!circle) return { state: "owed", reason: `the wheel did not return circle ${created.id} as a circle`, names };
    circleOpened = true;
  } else if (holder && circle.facilitator_id === holder.id && factory) {
    // A circle the Factory holds with no person in a facilitator's seat (a call failed between the node and the seats):
    // the author the Factory acts for takes the seat. A circle that has one keeps its seating as its people left it.
    if (!members.some((m) => m.person_id === holder.id)) await seat(circle.id, holder.id, "facilitator");
    if (!members.some((m) => m.role === "facilitator" && m.person_id !== holder.id)) {
      await seat(circle.id, me.id, "facilitator");
      await audit(actor, "circle.member_added", { type: "circle", id: circle.id }, { person_id: me.id, role: "facilitator", episode_path: input.episodePath, ...forAuthor }, input.request);
    }
  } else if (holder && circle.facilitator_id !== holder.id && input.handToFactory && facilitates(circle)) {
    // Asked: a main circle a person holds is handed to the Factory, its facilitator kept in a facilitator's seat.
    const before = circle.facilitator_id;
    const beforeSeated = members.some((m) => m.person_id === before && m.role === "facilitator");
    // A facilitator whose node left the wheel cannot be seated (the wheel refuses the edge): the hand-over goes on without them.
    if (!beforeSeated && personFromNode(await wheel().nodes.get(before).catch(() => null))) await seat(circle.id, before, "facilitator");
    if (!members.some((m) => m.person_id === holder.id && m.role === "facilitator")) await seat(circle.id, holder.id, "facilitator");
    const node = await wheel().nodes.get(circle.id);
    if (!node) return { state: "owed", reason: `the wheel no longer answers circle ${circle.id}`, names };
    circle = circleFromNode(await wheel().nodes.patch(circle.id, circleNodePatch(node, { facilitator_id: holder.id }))) ?? circle;
    await audit(actor, "circle.facilitator_changed", { type: "circle", id: circle.id }, { name: circle.name, from: before, to: holder.id, episode_path: input.episodePath, episode_role: "main" }, input.request);
    handed = true;
  }

  // Seat the agent-spirits before the ceremony opens: its participants are the circle's members at that moment.
  const facilitator = facilitates(circle);
  const unseated: { spirit: string; reason: string }[] = [];
  const spirits = spiritsFrom(input);
  if (spirits.length) {
    const people = (await seatHolderNodes()).map(personFromNode).filter((p): p is NonNullable<typeof p> => p !== null);
    for (const spirit of spirits) {
      const person = people.find((p) => p.id === spirit) ?? people.find((p) => p.name.toLowerCase() === spirit.toLowerCase());
      if (!person) unseated.push({ spirit, reason: "no person by that id or name on the wheel" });
      else if (person.status === "deactivated") unseated.push({ spirit, reason: `${person.name} is deactivated` });
      else if (members.some((m) => m.person_id === person.id)) continue;
      else if (!facilitator) unseated.push({ spirit, reason: `only the facilitator of ${circle.name} or an admin seats people in it` });
      else {
        await seat(circle.id, person.id, "member");
        await audit(actor, "circle.member_added", { type: "circle", id: circle.id }, { person_id: person.id, role: "member", episode_path: input.episodePath }, input.request);
      }
    }
  }
  const seated = members.map((m) => m.person_id);
  const circleRef = { id: circle.id, name: circle.name, opened: circleOpened, facilitator_id: circle.facilitator_id, ...(handed ? { handed } : {}) };

  // The wheel is the truth about what is open: an open main ceremony is answered, never doubled.
  const held = await wheel().ceremonies.list({ circle_id: circle.id, limit: "all" });
  const existing = mainCeremonyOf(held.items, { episode_path: input.episodePath, circle_id: circle.id });
  if (existing) {
    return { state: circleOpened ? "opened" : "already-open", circle: circleRef, ceremony: { id: existing.id, opened: false }, seated, unseated, names };
  }
  if (!factory && !mayHoldIn(circle, identity, members, await may(identity, "facilitate_ceremony"))) {
    return { state: "owed", reason: `your seat in ${circle.name} does not let you open a ceremony there (needs facilitator, or facilitate_ceremony)`, names };
  }

  const ceremony = await wheel().ceremonies.create({
    type: "talking_circle",
    direction: "east",
    participants: withoutFactory(seated),
    medicines_used: [],
    intentions: [input.intention?.trim() || input.goal?.trim() || circle.intention],
    circle_id: circle.id,
    subject_id: episodeSubjectId(input.episodePath),
    source: `miadi:${factory ? "factory" : ""}/api/chronicle/episodes/${input.episodePath}/circle`,
    episode_path: input.episodePath,
    relations_honored: [me.id],
  });
  // The ceremony exists from here on: a note that cannot be written is reported, never thrown.
  const note = await writeCeremonyNote(input.episodePath, ceremony, { openedBy: factory ? `Miadi Factory, for ${me.name}` : me.name, circle: circle.name }).catch((error: unknown) => ({
    relative_path: `ceremonies/${ceremony.id}/notes.md`,
    written: false,
    reason: error instanceof Error ? error.message : String(error),
  }));
  await audit(actor, "ceremony.opened", { type: "ceremony", id: ceremony.id }, { type: ceremony.type, direction: ceremony.direction, circle_id: circle.id, episode_path: input.episodePath, main: true, ...forAuthor }, input.request);
  return { state: "opened", circle: circleRef, ceremony: { id: ceremony.id, opened: true }, seated, unseated, note, names };
}
