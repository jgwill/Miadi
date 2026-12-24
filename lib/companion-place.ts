/**
 * The ceremony a companion's seat is asked to take its place in, checked for the person who asks
 * (jgwill/Miadi#1197): it is on the wheel, they may read it from a seat of their own, it belongs to
 * the episode named beside it, and it still takes a new voice. tide finds the episode's root
 * ceremony itself when none is named, and refuses an episode that has none.
 */

import { episodeOf } from "@medicine-wheel/client";
import { resolveEpisode } from "@miadi/inquiry-weave";
import { headers } from "next/headers";
import type { Identity } from "@/lib/identity";
import { mayWrite } from "@/lib/api-access";
import { isTrustedTailnetRequest } from "@/lib/api-gate";
import { canReadCeremony } from "@/lib/ceremony-access";
import { isRootCeremony } from "@/lib/companion-places";
import { factorySeatDenied } from "@/lib/session-gate";
import { wheel } from "@/lib/wheel";

/**
 * May this caller open a companion's seat? A companion is a session in the factory's own account, so what the
 * person holds there is asked too (jgwill/Miadi#1165). The addresses of a companion's phone page follow the
 * same answer, because that page asks nobody to sign in.
 */
export async function mayOpenCompanion(request: Request): Promise<boolean> {
  return (isTrustedTailnetRequest(request) || (await mayWrite(request))) && !(await factorySeatDenied(request, "write"));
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
