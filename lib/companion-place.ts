/**
 * The ceremony a companion's seat is asked to take its place in, checked for the person who asks
 * (jgwill/Miadi#1197): it is on the wheel, they may read it from a seat of their own, it belongs to
 * the episode named beside it, and it still takes a new voice. tide finds the episode's root
 * ceremony itself when none is named, and refuses an episode that has none.
 */

import { episodeOf } from "@medicine-wheel/client";
import { resolveEpisode } from "@miadi/inquiry-weave";
import { headers } from "next/headers";
import { COMPANION_SEATS } from "@miadi/companion-ui/seat";
import { identityOf, type Identity } from "@/lib/identity";
import { mayWrite } from "@/lib/api-access";
import { isTrustedTailnetRequest } from "@/lib/api-gate";
import { canReadCeremony } from "@/lib/ceremony-access";
import { companionAccess } from "@/lib/companion-access";
import { isRootCeremony } from "@/lib/companion-places";
import { companionPermission } from "@/lib/community/permissions";
import { factorySeatDenied } from "@/lib/session-gate";
import { wheel } from "@/lib/wheel";

/** The companions this caller may start, and how they hold it. */
export interface StartableCompanions {
  companions: readonly string[];
  /**
   * `role`: a writer who holds the factory's own account, for every companion and every episode, as always.
   * `given`: the permission was given to this person (jgwill/Miadi#1427). It holds where an episode opens to them.
   */
  by: "role" | "given";
}

/**
 * Which companions may this caller start? A companion is a session in the factory's own account, so what a
 * person holds there is asked of whoever has the permission through their role (jgwill/Miadi#1165). The
 * permission given to a person is that trust, for one companion and nothing else in the account.
 */
export async function startableCompanions(request: Request): Promise<StartableCompanions> {
  if ((isTrustedTailnetRequest(request) || (await mayWrite(request))) && !(await factorySeatDenied(request, "write"))) return { companions: COMPANION_SEATS, by: "role" };
  const identity = await identityOf(request).catch(() => null);
  return { companions: COMPANION_SEATS.filter((id) => identity?.grants?.includes(companionPermission("start", id))), by: "given" };
}

/** May this caller open a companion's seat, whichever it is? The addresses of a companion's phone page follow the same answer. */
export async function mayOpenCompanion(request: Request): Promise<boolean> {
  return (await startableCompanions(request)).companions.length > 0;
}

/** Whether a seat opens this episode to a person who holds a permission by name: a seat in its Root Circle. */
export async function episodeOpensTo(identity: Identity | null, episode: string): Promise<boolean> {
  return identity !== null && (await companionAccess(identity, { episode })).episodes[episode]?.why === "seat";
}

/** The companions the reader of an episode's page may start in it. */
export async function readerStartsHere(episode: string): Promise<readonly string[]> {
  try {
    const incoming = await headers();
    const request = new Request(`https://${incoming.get("host") ?? "localhost"}/`, { headers: new Headers(incoming) });
    const { companions, by } = await startableCompanions(request);
    return by === "role" || (companions.length > 0 && (await episodeOpensTo(await identityOf(request), episode))) ? companions : [];
  } catch {
    return [];
  }
}

/** The same answer for the reader of a page, which has no request but its headers. */
export async function readerMayOpenCompanion(): Promise<boolean> {
  try {
    const incoming = await headers();
    return await mayOpenCompanion(new Request(`https://${incoming.get("host") ?? "localhost"}/`, { headers: new Headers(incoming) }));
  } catch {
    return false;
  }
}

export type PlaceAnswer = { ceremony: string; episode: string } | { status: number; error: string };

/** A whole ceremony id: tide and the vessel's folders name it so, and a prefix could name two. */
const CEREMONY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function placeForCompanion(identity: Identity | null, given: string, episode: string | undefined, root: string): Promise<PlaceAnswer> {
  const id = given.trim().replace(/^miadi-ceremony:(?:\/\/)?/, "");
  if (!CEREMONY_ID.test(id)) return { status: 400, error: "ceremony is a ceremony's whole id" };
  if (!identity) return { status: 401, error: "Sign in first: a companion takes its place in a ceremony you sit in" };
  const ceremony = await wheel().ceremonies.get(id);
  if (!ceremony) return { status: 404, error: `No ceremony ${id}` };
  if (!(await canReadCeremony(identity, ceremony))) return { status: 403, error: "This ceremony's circle is not open to you" };
  const bound = episodeOf(ceremony)?.episode_path;
  if (!bound) return { status: 409, error: "This ceremony is held outside any episode, and a companion works from an episode's folder" };
  if (episode) {
    const named = await resolveEpisode(root, episode).then((e) => e.name, () => null);
    if (!named) return { status: 400, error: `No episode answers to ${episode}` };
    if (named !== bound) return { status: 409, error: `This ceremony belongs to another episode than ${episode}` };
  }
  // The root ceremony's companion is the episode's own seat, which stays as long as the episode does.
  if (!isRootCeremony(ceremony, bound) && (await wheel().ceremonies.list({ closes: ceremony.id, limit: 1 })).items.length > 0) {
    return { status: 409, error: "This ceremony is closed, and takes no new voice" };
  }
  return { ceremony: ceremony.id, episode: bound };
}

/** The name a conversation is opened for: the person asking, and nobody for a shared token. */
export function personFor(identity: Identity | null): string | undefined {
  if (!identity || identity.system || identity.person.id.startsWith("system:")) return undefined;
  return identity.person.name;
}
