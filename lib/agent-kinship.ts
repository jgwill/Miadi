/**
 * A person and their agents, as the factory reads and writes them (Episode 580, phase 2).
 *
 * The wheel keeps the relations between an agent and its persons: whom it
 * comes from, who answers for it, whom it serves and what that person gives
 * it. Each relation keeps the words of the one who said it
 * (`@medicine-wheel/community-identity`, rispecs/agent-kinship.spec.md in
 * jgwill/medicine-wheel). The wheel checks a statement against its records and
 * checks nobody. Who is speaking is checked here: every statement this file
 * makes ready carries `said_by` equal to the signed-in person, and a relation
 * that names another speaker is refused.
 *
 * None of these relations says an agent belongs to someone. Origin says where
 * it comes from, responsibility says who answers for it, service says whom it
 * works for, and none implies another.
 *
 * Specification: rispecs/community/09-agents-of-a-person.rispec.md.
 */

import type { KinshipReading } from "@medicine-wheel/client";
import { AGENT_READERS_ANSWERS, AGENT_SESSION_SCOPE, AgentKinshipInputSchema, AI_ROLES, personFromNode, SEE_CIRCLES, START_SESSIONS, type AgentKinshipInput, type AgentReadersAnswer } from "@medicine-wheel/community-identity";
import { heldToday, steersASession } from "@/lib/agent-reach-held";
import { may, type Identity } from "@/lib/identity";
import { MedicineWheelClientError, wheel } from "@/lib/wheel";

/** The role of an agent a person defines. The person does not choose one; an admin changes it afterwards in /admin. */
export const DEFINED_AGENT_ROLE = "participant" as const;

/** What an agent sees of the circles of the person it serves: nothing, the circles they facilitate, or every circle they sit in. */
export type SeesCircles = "none" | "facilitated" | "sits_in";
export const SEES_CIRCLES: readonly SeesCircles[] = ["none", "facilitated", "sits_in"];

/** One relation as it is read back: the words, who said them, since when. */
export interface Said {
  words?: string;
  said_by?: string;
  said_by_name?: string;
  since: string;
}
export interface SaidOfPerson extends Said {
  person_id: string;
  person_name: string;
}
export interface ServiceSaid extends SaidOfPerson {
  sees_circles: SeesCircles;
  sessions: SessionChoice;
}

/**
 * What an agent inherits of the sessions of the person it serves, as that person chose it on the
 * service relation (jgwill/Miadi#1203, @medicine-wheel/community-identity's agent-sessions): whether
 * it starts sessions where the person may, and what it reaches of the sessions the person reaches.
 * With no grant: it starts nothing and reaches nothing.
 */
export type SessionReachChoice = "none" | "session_witness" | "session_full";
export const SESSION_REACH_CHOICES: readonly SessionReachChoice[] = ["none", "session_witness", "session_full"];
export interface SessionChoice {
  start: boolean;
  reach: SessionReachChoice;
  /** Full was chosen, and the person steers no session: today the agent only reads (lib/agent-reach-held.ts). */
  only_reads?: true;
  /** Start was chosen, and the person can start no session: today the agent starts none. */
  starts_none?: true;
}
export const NO_SESSIONS: SessionChoice = { start: false, reach: "none" };
export interface CircleSeen {
  circle_id: string;
  circle_name: string;
  through_person_id: string;
  through_person_name: string;
  scope: string;
}

/** What an agent reads about itself: whom it comes from, who answers for it, whom it serves, and the circles it sees through them. */
export interface AgentRelations {
  comes_from: SaidOfPerson[];
  responsibility_held_by: SaidOfPerson[];
  serves: ServiceSaid[];
  sees_circles: CircleSeen[];
}

/** How one person stands toward one agent, as the wheel holds it. */
export interface Standing {
  gave_rise_to: boolean;
  answers_for: boolean;
  served_by: boolean;
}

/** One agent of a person, with each relation the person has to it and the words that were said. */
export interface PersonAgent {
  id: string;
  name: string;
  /** The person gave rise to it. */
  gave_rise_to?: Said;
  /** The person answers for it. */
  answers_for?: Said;
  /** It serves the person. */
  served_by?: Said & { sees_circles: SeesCircles; sessions: SessionChoice };
}

type Grants = readonly { kind: string; scope?: string }[] | undefined;

/** Which circles a list of grants lets an agent see. With no grant, none. */
export function seesCirclesOf(grants: Grants): SeesCircles {
  const grant = (grants ?? []).find((g) => g.kind === SEE_CIRCLES);
  return grant?.scope === "facilitated" || grant?.scope === "sits_in" ? grant.scope : "none";
}

/** What a list of grants gives an agent of the person's sessions. With no grant, nothing. */
export function sessionsOf(grants: Grants): SessionChoice {
  const list = grants ?? [];
  const reach = list.find((g) => g.kind === "session_full" || g.kind === "session_witness");
  return { start: list.some((g) => g.kind === START_SESSIONS), reach: reach ? (reach.kind as SessionReachChoice) : "none" };
}

/** The grants that say it, for a statement: none is an empty list. Each choice left out gives nothing. */
export function grantsFor(sees: SeesCircles, sessions: SessionChoice = NO_SESSIONS): { kind: string; scope: string }[] {
  return [
    ...(sees === "none" ? [] : [{ kind: SEE_CIRCLES, scope: sees }]),
    ...(sessions.start ? [{ kind: START_SESSIONS, scope: AGENT_SESSION_SCOPE }] : []),
    ...(sessions.reach === "none" ? [] : [{ kind: sessions.reach, scope: AGENT_SESSION_SCOPE }]),
  ];
}

/** True when the seat is held by an agent: an agent node, or a human node holding an AI role recorded before the agent type existed. */
export function isAgentPerson(person: { being?: string; role: string }): boolean {
  return person.being === "agent" || (AI_ROLES as readonly string[]).includes(person.role);
}

const nameIn = (reading: Pick<KinshipReading, "seats">, id: string | undefined): string | undefined => (id ? reading.seats[id]?.name ?? id : undefined);

function said(reading: Pick<KinshipReading, "seats">, r: { words?: string; said_by?: string; since: string }): Said {
  return {
    ...(r.words ? { words: r.words } : {}),
    ...(r.said_by ? { said_by: r.said_by, said_by_name: nameIn(reading, r.said_by) } : {}),
    since: r.since,
  };
}

/**
 * The ids among these that are active persons on the wheel now. An agent sees a
 * circle through a person only while that person is active: when the person is
 * deactivated the view ends, and it returns if they are reactivated. The wheel's
 * own readings do not know a deactivated person, so the factory applies it. A
 * person the wheel cannot be asked about counts as not active.
 */
export async function activePersonIds(ids: Iterable<string>): Promise<Set<string>> {
  const unique = [...new Set(ids)];
  const active = await Promise.all(
    unique.map((id) =>
      wheel().nodes.get(id).then(
        (node) => {
          const person = personFromNode(node);
          return person !== null && person.status !== "deactivated";
        },
        () => false,
      ),
    ),
  );
  return new Set(unique.filter((_, i) => active[i]));
}

/** The agents a person answers for, by name. Undefined when the wheel cannot say. */
export async function agentsAnsweredFor(personId: string): Promise<{ id: string; name: string }[] | undefined> {
  try {
    const reading = await wheel().kinship.of(personId);
    if (!reading) return [];
    return reading.holds_responsibility_for.map((a) => ({ id: a.agent_id, name: reading.seats[a.agent_id]?.name ?? a.agent_id })).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return undefined;
  }
}

/**
 * An agent's relations as they stand now: the circles it sees are those seen through a person who is
 * active, and a session choice through a person who steers no session is marked with what it opens.
 */
export async function agentRelationsNow(reading: KinshipReading): Promise<AgentRelations> {
  const relations = agentRelationsFrom(reading, await activePersonIds(reading.sees_circles.map((view) => view.through_person_id)));
  const serves = await Promise.all(
    relations.serves.map(async (r) => {
      if (r.sessions.reach !== "session_full" && !r.sessions.start) return r;
      const person = personFromNode(await wheel().nodes.get(r.person_id));
      return person ? { ...r, sessions: heldToday(r.sessions, await steersASession(person)) } : r;
    }),
  );
  return { ...relations, serves };
}

/** An agent's relations from its reading, with a name beside every id. `active`: the persons a view still holds through; left out, every view is kept. */
export function agentRelationsFrom(reading: KinshipReading, active?: ReadonlySet<string>): AgentRelations {
  const ofPerson = (r: { person_id: string; words?: string; said_by?: string; since: string }): SaidOfPerson => ({
    person_id: r.person_id,
    person_name: nameIn(reading, r.person_id) ?? r.person_id,
    ...said(reading, r),
  });
  return {
    comes_from: reading.comes_from.map(ofPerson),
    responsibility_held_by: reading.responsibility_held_by.map(ofPerson),
    serves: reading.serves.map((r) => ({ ...ofPerson(r), sees_circles: seesCirclesOf(r.grants), sessions: sessionsOf(r.grants) })),
    sees_circles: reading.sees_circles.filter((view) => !active || active.has(view.through_person_id)).map((view) => ({
      circle_id: view.circle_id,
      circle_name: reading.circles[view.circle_id]?.name ?? view.circle_id,
      through_person_id: view.through_person_id,
      through_person_name: nameIn(reading, view.through_person_id) ?? view.through_person_id,
      scope: view.scope,
    })),
  };
}

/** How this person stands toward the agent whose reading this is. */
export function standingToward(agent: Pick<KinshipReading, "comes_from" | "responsibility_held_by" | "serves">, personId: string): Standing {
  const names = (list: readonly { person_id: string }[]) => list.some((r) => r.person_id === personId);
  return { gave_rise_to: names(agent.comes_from), answers_for: names(agent.responsibility_held_by), served_by: names(agent.serves) };
}

/** A person's agents from the person's own reading: one entry for each agent, by name. */
export function agentsOfPerson(reading: KinshipReading): PersonAgent[] {
  const agents = new Map<string, PersonAgent>();
  const entry = (id: string): PersonAgent => {
    if (!agents.has(id)) agents.set(id, { id, name: nameIn(reading, id) ?? id });
    return agents.get(id)!;
  };
  for (const r of reading.gave_rise_to) entry(r.agent_id).gave_rise_to = said(reading, r);
  for (const r of reading.holds_responsibility_for) entry(r.agent_id).answers_for = said(reading, r);
  for (const r of reading.served_by) entry(r.agent_id).served_by = { ...said(reading, r), sees_circles: seesCirclesOf(r.grants), sessions: sessionsOf(r.grants) };
  return [...agents.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** The relations a person states through the factory. Which agents speak with each other is not said here. */
const RELATION_KEYS = ["comes_from", "responsibility_held_by", "serves"] as const;

export type Statement =
  | { ok: true; input: AgentKinshipInput }
  | { ok: false; status: 400 | 403; error: string; issues: string[] };

/**
 * The relations a signed-in person states, made ready for the wheel: each one
 * carries `said_by` equal to that person. A relation that names another
 * speaker is refused with 403, because a person says a relation in their own
 * name only. A relation without words is refused with 400: no sentence is
 * written for anyone.
 */
export function statementBy(personId: string, raw: unknown): Statement {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, status: 400, error: "Say at least one relation", issues: ["body: name comes_from, responsibility_held_by or serves"] };
  }
  const body = raw as Record<string, unknown>;
  if (body.speaks_with !== undefined) {
    return { ok: false, status: 400, error: "Which agents speak with each other is not said through this door", issues: ["speaks_with: not built in the factory yet"] };
  }
  const stamped: Record<string, unknown> = {};
  const foreign: string[] = [];
  for (const [key, value] of Object.entries(body)) {
    if (!(RELATION_KEYS as readonly string[]).includes(key) || !Array.isArray(value)) {
      stamped[key] = value;
      continue;
    }
    stamped[key] = value.map((item, i) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return item;
      const speaker = (item as { said_by?: unknown }).said_by;
      if (speaker !== undefined && speaker !== personId) foreign.push(`${key}.${i}.said_by: these words would be said in the name of ${String(speaker)}`);
      return { ...item, said_by: personId };
    });
  }
  if (foreign.length) return { ok: false, status: 403, error: "You say a relation in your own name only", issues: foreign };
  const parsed = AgentKinshipInputSchema.safeParse(stamped);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: "Nothing was written",
      issues: parsed.error.issues.map((issue) => {
        const path = issue.path.join(".") || "body";
        return `${path}: ${issue.path.at(-1) === "words" ? "say it in your own words; a relation without words is not written" : issue.message}`;
      }),
    };
  }
  return { ok: true, input: parsed.data };
}

/** Where the one who states a relation stands. */
export interface StatementStanding {
  personId: string;
  /** Holds `manage_people`. */
  manages: boolean;
  /** The statement defines a new agent. */
  defining: boolean;
  /** The agent's reading, for an agent that exists: the relations the statement could replace. */
  held?: Pick<KinshipReading, "comes_from" | "serves" | "seats"> | null;
}

/**
 * What a person may state, decided after the independent review of 2026-11-25.
 *
 * Who answers for an agent decides who holds its token, so it is said in two
 * places only (RW1): when an agent is defined, by the one defining it and about
 * themselves; afterwards, by whoever holds `manage_people`. Having given rise
 * to an agent does not allow it.
 *
 * Without `manage_people`, a person states only relations that name them, "it
 * comes from me" and "it serves me", and replaces no statement another person
 * made (RW4). Saying a relation again replaces its words and what it gives, so
 * a statement about someone else could take away what that person gave.
 *
 * Null when the statement may go to the wheel, else the refusal.
 */
export function statementRefusal(input: AgentKinshipInput, standing: StatementStanding): { status: 403; error: string; issues: string[] } | null {
  const answering = input.responsibility_held_by ?? [];
  if (answering.length && standing.defining) {
    const others = answering.flatMap((r, i) => (r.person_id === standing.personId ? [] : [`responsibility_held_by.${i}.person_id: names ${r.person_id}`]));
    if (others.length) return { status: 403, error: "When an agent is defined, the one defining it says that they themselves answer for it. Whoever manages people names anyone else afterwards.", issues: others };
  }
  if (answering.length && !standing.defining && !standing.manages) {
    return { status: 403, error: "Who answers for an agent is said when it is defined, by the one defining it, and afterwards by whoever manages people.", issues: answering.map((_, i) => `responsibility_held_by.${i}: needs manage_people`) };
  }
  if (standing.manages) return null;
  const named = (["comes_from", "serves"] as const).flatMap((key) => (input[key] ?? []).map((r, i) => ({ key, i, person_id: r.person_id })));
  const others = named.filter((r) => r.person_id !== standing.personId);
  if (others.length) {
    return { status: 403, error: "You state the relations that name you: it comes from me, it serves me. A relation that names another person is said by whoever manages people.", issues: others.map((r) => `${r.key}.${r.i}.person_id: names ${r.person_id}`) };
  }
  const replaced = named.flatMap((r) => {
    const before = standing.held?.[r.key].find((h) => h.person_id === r.person_id);
    if (!before || before.said_by === standing.personId) return [];
    return [{ path: `${r.key}.${r.i}`, by: before.said_by ? standing.held?.seats[before.said_by]?.name ?? before.said_by : "someone the wheel does not name" }];
  });
  if (replaced.length) {
    return { status: 403, error: `That relation was said by ${[...new Set(replaced.map((r) => r.by))].join(", ")}. Your statement would replace theirs: whoever manages people says it again.`, issues: replaced.map((r) => `${r.path}: said by ${r.by}`) };
  }
  return null;
}

/** May this caller read which agents read a circle, and the circle's answer to them? Its members, the facilitator it names, an admin. */
export function readsAgentReaders(identity: Identity, circle: { facilitator_id: string }, members: readonly { person_id: string }[]): boolean {
  const me = identity.person;
  return me.role === "admin" || circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id);
}

/**
 * A circle as it is sent to a caller. Its answer to agents (`agent_readers`:
 * the answer, who set it and when) goes only to a caller the agent-readers door
 * admits. Every payload that sends a circle whole passes it through here (RW5).
 */
export function circleFor<T extends { agent_readers?: unknown }>(circle: T, admitted: boolean): T {
  if (admitted) return circle;
  const { agent_readers: _answer, ...rest } = circle;
  return rest as T;
}

/** The wheel's refusal of a statement, with its own issues, or null for any other error. */
export function kinshipRefusal(err: unknown): { error: string; issues: string[] } | null {
  if (!(err instanceof MedicineWheelClientError) || err.status !== 400 || !err.body) return null;
  try {
    const body = JSON.parse(err.body) as { error?: unknown; issues?: unknown };
    if (!Array.isArray(body.issues)) return null;
    return { error: typeof body.error === "string" ? body.error : "The wheel refused the statement", issues: body.issues.map(String) };
  } catch {
    return null;
  }
}

/** One agent as the caller may reach it: its reading, how the caller stands toward it, and whether the caller manages people. */
export interface AgentReach {
  reading: KinshipReading;
  standing: Standing;
  manages: boolean;
  /** Read its relations: the caller gave rise to it, answers for it, is served by it, or manages people. */
  read: boolean;
  /** Say a relation again or add one: the caller gave rise to it or answers for it, or manages people. */
  relate: boolean;
  /** Generate, list and revoke its tokens: the caller answers for it, or manages people. */
  tokens: boolean;
}

/**
 * What this identity may do with this agent, from what the wheel holds. Null
 * when the wheel holds no such node or the node is not an agent's seat.
 */
export async function agentReach(identity: Identity, agentId: string): Promise<AgentReach | null> {
  const reading = await wheel().kinship.of(agentId).catch((err: unknown) => {
    // The wheel answers 400 for a node that is not a person: that is "no such agent" here.
    if (err instanceof MedicineWheelClientError && err.status === 400) return null;
    throw err;
  });
  if (!reading || !isAgentPerson({ being: reading.person.being, role: String(reading.person.role ?? "") })) return null;
  const standing = identity.system ? { gave_rise_to: false, answers_for: false, served_by: false } : standingToward(reading, identity.person.id);
  const manages = await may(identity, "manage_people");
  return {
    reading,
    standing,
    manages,
    read: manages || standing.gave_rise_to || standing.answers_for || standing.served_by,
    relate: manages || standing.gave_rise_to || standing.answers_for,
    tokens: manages || standing.answers_for,
  };
}

/** A circle's answer to the agents of its members, as a body names it: allowed, refused, or null for no answer. */
export function answerFrom(value: unknown): AgentReadersAnswer | null | undefined {
  if (value === null) return null;
  return (AGENT_READERS_ANSWERS as readonly unknown[]).includes(value) ? (value as AgentReadersAnswer) : undefined;
}
