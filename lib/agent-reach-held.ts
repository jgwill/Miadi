/**
 * An agent never passes what the person it serves holds (jgwill/Miadi#1203). This says what that
 * leaves of a full reach (jgwill/Miadi#1513): a person who steers no session cannot give one, and
 * an agent given one earlier reads as what it is today, one that only reads.
 */

import { SESSION_REACH_EDGE, sessionReachOf, type AgentKinshipInput, type KinshipEdge, type Person } from "@medicine-wheel/community-identity";
import type { SessionChoice } from "@/lib/agent-kinship";
import { wheel } from "@/lib/wheel";

/** Whether the person steers a session: one in an account of their own, or one someone gave them full trust on. */
export async function steersASession(person: Pick<Person, "id" | "local_accounts">): Promise<boolean> {
  if (person.local_accounts?.length) return true;
  const edges = (await wheel().edges.list({ from: person.id, kinship_type: SESSION_REACH_EDGE, limit: "all" })).items as KinshipEdge[];
  return sessionReachOf(edges, person.id).reaches.some((reach) => reach.state === "active" && reach.grants.some((grant) => grant.kind === "session_full"));
}

/** The choice as it holds today: a full reach through a person who steers no session is marked as one that only reads. */
export function heldToday(sessions: SessionChoice, steers: boolean): SessionChoice {
  return sessions.reach === "session_full" && !steers ? { ...sessions, only_reads: true } : sessions;
}

/** Why this statement gives more than the person holds, or null when it does not. */
export async function beyondWhatTheyHold(person: Pick<Person, "id" | "local_accounts">, input: AgentKinshipInput): Promise<{ status: 409; error: string; issues: string[] } | null> {
  const full = (input.serves ?? []).flatMap((r, i) => (r.person_id === person.id && (r.grants ?? []).some((g) => g.kind === "session_full") ? [i] : []));
  if (!full.length || (await steersASession(person))) return null;
  return {
    status: 409,
    error: "You steer no session today, so you cannot give an agent full reach on any. Choose witness: it reads the sessions you reach.",
    issues: full.map((i) => `serves.${i}.grants: session_full is more than you hold`),
  };
}
