/**
 * An agent never passes what the person it serves holds (jgwill/Miadi#1203). This says what that
 * leaves of a session choice (jgwill/Miadi#1513). A person who steers no session starts none either
 * (`mayStartOn`, lib/cockpit-accounts.ts), so they give an agent witness and nothing more, and an
 * agent given more earlier reads as what it is today: one that only reads.
 */

import { SESSION_REACH_EDGE, sessionReachOf, START_SESSIONS, type AgentKinshipInput, type KinshipEdge, type Person } from "@medicine-wheel/community-identity";
import type { SessionChoice } from "@/lib/agent-kinship";
import { wheel } from "@/lib/wheel";

/** Whether the person steers a session: one in an account of their own, or one someone gave them full trust on. */
export async function steersASession(person: Pick<Person, "id" | "local_accounts">): Promise<boolean> {
  if (person.local_accounts?.length) return true;
  const edges = (await wheel().edges.list({ from: person.id, kinship_type: SESSION_REACH_EDGE, limit: "all" })).items as KinshipEdge[];
  return sessionReachOf(edges, person.id).reaches.some((reach) => reach.state === "active" && reach.grants.some((grant) => grant.kind === "session_full"));
}

/** The choice as it holds today: through a person who steers no session, full reach only reads and start starts nothing. */
export function heldToday(sessions: SessionChoice, steers: boolean): SessionChoice {
  if (steers) return sessions;
  return { ...sessions, ...(sessions.reach === "session_full" ? { only_reads: true as const } : {}), ...(sessions.start ? { starts_none: true as const } : {}) };
}

/** What a person who steers no session cannot give. */
const NEEDS_STEERING: ReadonlySet<string> = new Set(["session_full", START_SESSIONS]);

/** Why this statement gives more than the person holds, or null when it does not. */
export async function beyondWhatTheyHold(person: Pick<Person, "id" | "local_accounts">, input: AgentKinshipInput): Promise<{ status: 409; error: string; issues: string[] } | null> {
  const more = (input.serves ?? []).flatMap((r, i) => (r.person_id === person.id ? (r.grants ?? []).filter((g) => NEEDS_STEERING.has(g.kind)).map((g) => `serves.${i}.grants: ${g.kind} is more than you hold`) : []));
  if (!more.length || (await steersASession(person))) return null;
  return {
    status: 409,
    error: "You steer no session today and start none, so an agent that serves you can only witness the sessions you reach.",
    issues: more,
  };
}
