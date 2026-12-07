/**
 * A connector record shared through a talking circle or with one person: the rule jgwill/Miadi#1005 gives a
 * shelf report, for a record (an inquiry, a handoff, a proposal).
 *
 * A share is a `link` record its author makes, from the record, to `miadi-circle:<circle id>` (or the bare
 * `circle:<id>`) or a person's node id, with the relation `shared_with`. A later link from the author with
 * the relation `share_withdrawn`, from the same record to the same reader, ends it. The ledger keeps both, so
 * who shared what with whom, and when it ended, stays readable. A link anyone else makes shares nothing: the
 * author decides each share.
 *
 * A record that names an episode in its refs (`miadi-chronicle://<n>`, or a file of it) is read by the people
 * seated in a talking circle of that episode: Guillaume's principle of 2026-12-07, that a person seated in an
 * episode's talking circle reads what the episode holds and the records linked to it (jgwill/Miadi#1211).
 *
 * An agent whose person chose full reach for it on their service relation reads every record its person made
 * through the connector: Guillaume's whole-trust word of 2026-12-06 (Amendment 1 of jgwill/Miadi#1203), applied to
 * records on 2026-12-07 (H3). He can reverse it.
 *
 * Ref: jgwill/Miadi#1005, jgwill/Miadi#879, jgwill/Miadi#1211, jgwill/Miadi#1203
 */

import type { ConnectorRecord } from "./records.js";

export const SHARE_RELATION = "shared_with";
export const WITHDRAW_RELATION = "share_withdrawn";

export interface RecordShare {
  /** The person's node id or the talking circle's id, as the share names it. */
  to: string;
  person_id?: string;
  circle?: string;
  /** Who shared it, and when: the author, by name. */
  by: string;
  at: string;
  /** The link record that made the share. */
  link: string;
}

/** A person an agent serves, with the reach of their sessions the person chose for it. */
export interface ServedBy {
  person_id: string;
  reach?: string | null;
}

/** Whether the reader is an agent the person trusts in full: the person chose full reach for it on their service relation. */
export function agentInFullOf(serves: readonly ServedBy[] | undefined, personId: string | undefined): boolean {
  return !!personId && !!serves?.some((s) => s.person_id === personId && s.reach === "session_full");
}

export interface RecordReader {
  id: string;
  /** For an agent: the persons it serves, with the reach each chose for it. */
  serves?: readonly ServedBy[];
  api_tier?: string | null;
  /** The talking circles the reader sits in now; read only when a record is shared with a circle or names an episode. */
  circles?: Iterable<string>;
  /** The episodes whose talking circles the reader sits in now, each with those circles. */
  episodes?: ReadonlyMap<number, readonly string[]>;
}

/** An episode a record names, and the circle of it the reader sits in. */
export interface EpisodeRoute {
  episode: number;
  circle: string;
}

export interface RecordAccess {
  as: "author" | "agent_of_author" | "shared" | "episode_circle" | "read_tier";
  /** For a share: every share that reaches this reader. */
  routes: RecordShare[];
  /** For an episode's circle: every episode the record names whose circle the reader sits in. */
  episodes?: EpisodeRoute[];
}

/** The episodes a record names in its refs: `miadi-chronicle://590`, `miadi-chronicle://0590`, or a file of it. */
export function recordEpisodes(record: ConnectorRecord): number[] {
  const found = new Set<number>();
  for (const ref of record.refs ?? []) {
    const m = /^miadi-chronicle:(?:\/\/)?0*(\d+)(?:\/|$)/i.exec(String(ref).trim());
    if (m) found.add(Number.parseInt(m[1]!, 10));
  }
  return [...found];
}

/** Whom a share link names: a talking circle or a person, else nobody. */
export function shareTarget(to: string): { person_id?: string; circle?: string } | null {
  const t = to.trim().replace(/^miadi-circle:(?:\/\/)?/i, "");
  if (/^circle:[A-Za-z0-9._~:-]+$/.test(t)) return { circle: t };
  if (/^(?:node:)?(?:human|agent|person)[:A-Za-z0-9._~-]*$/.test(t) && t.includes(":")) return { person_id: t };
  return null;
}

export function isShareRelation(relation: unknown): boolean {
  return relation === SHARE_RELATION || relation === WITHDRAW_RELATION;
}

/** The shares of a record that stand now, oldest first. */
export function recordShares(record: ConnectorRecord, ledger: readonly ConnectorRecord[]): RecordShare[] {
  const active = new Map<string, RecordShare>();
  const links = ledger
    .filter((l) => l.kind === "link" && l.actor?.person_id === record.actor?.person_id && (l.body as { from?: unknown })?.from === record.id)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const l of links) {
    const b = l.body as { to?: unknown; relation?: unknown };
    const who = typeof b.to === "string" ? shareTarget(b.to) : null;
    if (!who) continue;
    const key = who.circle ?? who.person_id!;
    if (b.relation === SHARE_RELATION) active.set(key, { to: key, ...who, by: l.actor.name, at: l.created_at, link: l.id });
    else if (b.relation === WITHDRAW_RELATION) active.delete(key);
  }
  return [...active.values()];
}

export function recordSharedWithACircle(record: ConnectorRecord, ledger: readonly ConnectorRecord[]): boolean {
  return recordShares(record, ledger).some((s) => s.circle);
}

/** How a reader may read a record: as its author, through a share (each one named), or with Miadi's read tier; null when not at all. */
export function recordAccess(record: ConnectorRecord, ledger: readonly ConnectorRecord[], reader: RecordReader): RecordAccess | null {
  if (record.actor?.person_id === reader.id) return { as: "author", routes: [] };
  if (agentInFullOf(reader.serves, record.actor?.person_id)) return { as: "agent_of_author", routes: [] };
  const circles = new Set(reader.circles ?? []);
  const routes = recordShares(record, ledger).filter((s) => s.person_id === reader.id || (s.circle !== undefined && circles.has(s.circle)));
  if (routes.length) return { as: "shared", routes };
  const episodes = recordEpisodes(record).flatMap((episode) => (reader.episodes?.get(episode) ?? []).slice(0, 1).map((circle) => ({ episode, circle })));
  if (episodes.length) return { as: "episode_circle", routes: [], episodes };
  if (reader.api_tier) return { as: "read_tier", routes: [] };
  return null;
}
