/**
 * The sessions that take part in a ceremony: what the doors share (jgwill/Miadi#1124).
 *
 * The record is the wheel's Participation (jgwill/medicine-wheel#198), one per session and ceremony. Its line is
 * never rewritten: a change of state is a correction kept beside it, with who made it and why
 * (jgwill/medicine-wheel#200). The states are the seven the machine SessionParticipation of Episode 583 draws. The
 * wheel keeps any word there, so the names are checked here.
 *
 * A participation says that a session takes part. It never carries what was said in the session, and it opens
 * nothing: who reads it is who reads the ceremony (`lib/ceremony-access.ts`).
 */

import type { Participation } from "@medicine-wheel/client";
import type { Identity } from "@/lib/identity";
import { may } from "@/lib/identity";
import { canReadCeremony } from "@/lib/ceremony-access";
import { wheel } from "@/lib/wheel";

export const PARTICIPATION_STATES = ["Proposed", "Joined", "Working", "Waiting", "Suspended", "Returned", "Closed"] as const;
export type ParticipationState = (typeof PARTICIPATION_STATES)[number];

export const isParticipationState = (value: string): value is ParticipationState => (PARTICIPATION_STATES as readonly string[]).includes(value);

/** The fields of the session a participation names (ontology-core's AgentSessionRef), its id aside. `account` is the local account it runs in: a wheel older than that field keeps the others. */
export const SESSION_FIELDS = ["agent", "account", "host", "cwd", "tmux", "resume_command", "inventory_record", "trace", "rehydrate_with"] as const;
/** What a session may say again later. It stays in the account it started in. */
export const CHANGING_SESSION_FIELDS = SESSION_FIELDS.filter((field) => field !== "account");

type CeremonyScope = { id: string; participants: string[]; circle_id?: string | null };

export async function isCeremonyClosed(id: string): Promise<boolean> {
  return (await wheel().ceremonies.list({ closes: id, limit: 1 })).items.length > 0;
}

/**
 * May a session of this identity take part in the ceremony, and why not, in words a launcher prints as they are.
 * Reading is not joining: an agent that sees a circle through the person it serves reads its ceremonies, and
 * writes in them only from a seat of its own.
 */
export async function mayJoin(identity: Identity, ceremony: CeremonyScope): Promise<{ join: boolean; why?: string }> {
  if (!(await may(identity, "create_beats"))) return { join: false, why: `${identity.person.name}'s role (${identity.person.role}) does not write in a ceremony.` };
  if (!(await canReadCeremony(identity, ceremony))) return { join: false, why: `${identity.person.name} may read this ceremony and holds no seat in it, so no session of theirs takes part in it.` };
  if (await isCeremonyClosed(ceremony.id)) return { join: false, why: "This ceremony is closed, and takes no new session." };
  return { join: true };
}

/**
 * The participation a session already holds here in the same voice, or null. A session that comes back after a
 * reboot, a resume or a compaction asks to join again, and finds the one it wrote the first time.
 */
export function heldBy(participations: readonly Participation[], sessionId: string, speaksAs: string): Participation | null {
  return participations.find((one) => one.session.session_id === sessionId && one.speaks_as === speaksAs) ?? null;
}

/** The fields of a replacement that say something new, so a change asked twice is written once. */
export function whatChanges(current: Participation, asked: Record<string, unknown>): Record<string, unknown> {
  const now = current as unknown as Record<string, unknown>;
  const changed: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(asked)) {
    if (field === "session") {
      const held = current.session as unknown as Record<string, unknown>;
      const session = Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([key, one]) => held[key] !== one));
      if (Object.keys(session).length) changed.session = session;
    } else if ((now[field] ?? null) !== value) changed[field] = value;
  }
  return changed;
}
