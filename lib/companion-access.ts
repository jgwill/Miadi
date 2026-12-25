/**
 * What a person may do with the companions of an episode: the one answer, read by the site and by the
 * companion's page (jgwill/Miadi#1427, `rispecs/companion-access/SPEC.md`).
 *
 * For a person: which companions they may talk with and start. For a person and an episode: whether it opens
 * and why, and which of its conversations open.
 *
 * No rule of access is written here. A conversation is held in a ceremony, so it opens as that ceremony does
 * (`lib/ceremony-access.ts`): to those who took part in it and to everyone seated in its circle. The
 * conversation every episode has is held in the Root Circle, so a seat there opens the episode and that one.
 *
 * An administrator's role gives the permissions and opens no conversation here: what a person and a companion
 * say to each other is private, and a seat is what opens it. `administrator` says the role, for the site, whose
 * rooms already open to one.
 */

import { episodeOf } from "@medicine-wheel/client";
import { circleFromNode, mainCircleOf, personFromNode, type Circle, type Person } from "@medicine-wheel/community-identity";
import { COMPANION_SEATS, seatLabel } from "@miadi/companion-ui/seat";
import { ceremonyReader } from "@/lib/ceremony-access";
import { companionPermission } from "@/lib/community/permissions";
import { identityOfPerson, may, personByEmail, personByGithubHandle, type Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

type Ceremony = Awaited<ReturnType<ReturnType<typeof wheel>["ceremonies"]["list"]>>["items"][number];

/**
 * From when a seat reads a conversation: what was said before this moment was said by people who had not been told that
 * a seat would open it. A conversation begun later opens whole. A person named in a conversation reads it from the hour
 * written beside their name, or from its start when none is.
 */
export const SEAT_READS_FROM = "2026-12-26T00:00:00.000Z";

export interface CompanionPermissions {
  id: string;
  name: string;
  /** May talk with it: record and write. */
  use: boolean;
  /** May start its session, and a conversation of their own with it. */
  start: boolean;
}

export interface EpisodeOpening {
  /** `seat`: they sit in its Root Circle, and the episode's own conversation opens. Null: only the ceremonies listed do. */
  why: "seat" | null;
  /** Its ceremonies that open to this person, by their whole id. A conversation held in one of them opens. */
  ceremonies: string[];
}

export interface CompanionAccess {
  person: Pick<Person, "id" | "name"> | null;
  administrator: boolean;
  companions: CompanionPermissions[];
  /** By episode folder, only those where something opens. */
  episodes: Record<string, EpisodeOpening>;
  /** What a seat opens is read from this moment on: `SEAT_READS_FROM`. */
  seat_from: string;
}

export const NO_COMPANION_ACCESS: CompanionAccess = {
  person: null,
  administrator: false,
  companions: COMPANION_SEATS.map((id) => ({ id, name: seatLabel(id), use: false, start: false })),
  episodes: {},
  seat_from: SEAT_READS_FROM,
};

/** Which companions this identity may talk with and start. To start one includes talking with it. */
export function companionPermissionsOf(identity: Identity): Promise<CompanionPermissions[]> {
  return Promise.all(
    COMPANION_SEATS.map(async (id) => {
      const start = await may(identity, companionPermission("start", id));
      return { id, name: seatLabel(id), start, use: start || (await may(identity, companionPermission("use", id))) };
    }),
  );
}

/** The answer for one identity, in one episode or in all of them. The wheel is read once, whatever the number of episodes. */
export async function companionAccess(identity: Identity, options: { episode?: string } = {}): Promise<CompanionAccess> {
  const [companions, nodes, edges, held] = await Promise.all([
    companionPermissionsOf(identity),
    wheel().nodes.list({ type: "circle", limit: "all" }),
    wheel().edges.list({ limit: "all" }),
    wheel().ceremonies.list({ limit: "all" }),
  ]);
  const circles = nodes.items.map(circleFromNode).filter((circle): circle is Circle => circle !== null);
  const opens = ceremonyReader(identity, { seatOnly: true, edges: edges.items, circles: new Map(circles.map((circle) => [circle.id, circle])) });

  const ceremonies = new Map<string, Ceremony[]>();
  for (const ceremony of held.items) {
    const episode = episodeOf(ceremony)?.episode_path;
    if (episode && (!options.episode || episode === options.episode)) ceremonies.set(episode, [...(ceremonies.get(episode) ?? []), ceremony]);
  }
  const named = options.episode ? [options.episode] : [...ceremonies.keys(), ...circles.flatMap((circle) => (circle.episode_role === "main" && circle.episode_path ? [circle.episode_path] : []))];

  const episodes: Record<string, EpisodeOpening> = {};
  for (const episode of new Set(named)) {
    const root = mainCircleOf(episode, circles);
    // A seat they hold now: having taken part in the root ceremony once is no seat in the Root Circle.
    const seated = root !== null && (await opens({ participants: [], circle_id: root.id }));
    const open: string[] = [];
    for (const ceremony of ceremonies.get(episode) ?? []) if (await opens(ceremony)) open.push(ceremony.id);
    if (seated || open.length) episodes[episode] = { why: seated ? "seat" : null, ceremonies: open };
  }
  return {
    person: identity.system ? null : { id: identity.person.id, name: identity.person.name },
    administrator: identity.person.role === "admin",
    companions,
    episodes,
    seat_from: SEAT_READS_FROM,
  };
}

/** `<handle>@github`: the login a person of a GitHub tailnet has. It is no address. */
const GITHUB_LOGIN = /^([a-z\d](?:[a-z\d-]{0,38}))@github$/i;

/**
 * The person a network login names: by their address, or by their GitHub handle for a login of the form
 * `<handle>@github`. Null when nobody holds it, and once they are deactivated.
 */
export async function identityOfLogin(login: string): Promise<Identity | null> {
  const handle = GITHUB_LOGIN.exec(login.trim())?.[1];
  const person = handle ? await personByGithubHandle(handle) : await personByEmail(login);
  return person ? identityOfPerson(person.id) : null;
}

/** The logins the companion's page may know a person by: their address, then their GitHub login. */
export function loginsOf(person: Pick<Person, "email" | "github_handle">): string[] {
  return [person.email?.trim() ?? "", person.github_handle ? `${person.github_handle}@github` : ""].filter(Boolean);
}
