/**
 * A person's answer to one turn of a talking circle: it makes sense, or it
 * does not, with an optional note, or a reply that judges nothing (Episode 553,
 * Ava and Mia speak the session as it works). The voices that spoke a turn reply
 * under it too, so an exchange about one turn stays under that turn.
 *
 * When agents such as Ava and Mia speak in a circle, the people seated there
 * need a way to reinforce a turn that is right and to correct one that is not,
 * so the next turn is built on what the people said and not only on what the
 * agents said. An answer is itself a turn: a beat in the ceremony, spoken by
 * the person, so it reads correctly wherever turns are listed. Its origin
 * links it to the turn it answers:
 *
 *   origin.producer   "miadi:turn-response"
 *   origin.source_ref the id of the turn it answers
 *   origin.method     "makes-sense", "does-not-make-sense" or "reply"
 *
 * The ceremony room shows answers under the turn they answer. This file is
 * dependency-free so tests can compile it alone (tests/turn-response.test.mjs).
 */

export const RESPONSE_PRODUCER = "miadi:turn-response";

/** The two judgments a person gives a turn. */
export const STANCES = ["makes-sense", "does-not-make-sense"] as const;
export type Stance = (typeof STANCES)[number];

/** A judgment, or a reply that judges nothing (2026-10-20, Guillaume: "I need a place where I will … just relate"). */
export const KINDS = [...STANCES, "reply"] as const;
export type AnswerKind = (typeof KINDS)[number];

export const STANCE_LABEL: Record<AnswerKind, string> = {
  "makes-sense": "Makes sense",
  "does-not-make-sense": "Does not make sense",
  reply: "Reply",
};

/** The beat fields this file reads. A wheel `NarrativeBeat` satisfies it. */
export interface BeatLike {
  id: string;
  timestamp: string;
  title?: string;
  prose?: string;
  description?: string;
  speaker?: string;
  origin?: { producer?: string; source_ref?: string; method?: string };
}

export interface TurnResponse {
  id: string;
  /** The turn this answers. */
  turn_id: string;
  stance: AnswerKind;
  /** The note, when the person gave one. A reply always has one. */
  note?: string;
  speaker?: string;
  timestamp: string;
}

export function isStance(value: unknown): value is Stance {
  return typeof value === "string" && (STANCES as readonly string[]).includes(value);
}

export function isKind(value: unknown): value is AnswerKind {
  return typeof value === "string" && (KINDS as readonly string[]).includes(value);
}

/**
 * The relational reactions, one per direction of the wheel, each named from a
 * teaching of that direction in `@medicine-wheel/ontology-core` `DIRECTIONS`
 * (2026-11-19, Guillaume: thumbs up and down "and other emoticon that are of
 * course relational and fits the medicine-wheel ontology"). The thumbs are the
 * two stances above. A reaction is a toggle a person holds on a turn: records
 * are appended (`react:<key>`, then `unreact:<key>` to take it back) and the
 * latest one per person and key counts. The names live here and nowhere else,
 * so renaming one changes one entry.
 */
export const REACTIONS = [
  { key: "light", direction: "east", teaching: "Illumination", label: "Brings light" },
  { key: "growth", direction: "south", teaching: "Growth", label: "Helps us grow" },
  { key: "reflection", direction: "west", teaching: "Reflection", label: "I sit with this" },
  { key: "gratitude", direction: "north", teaching: "Generosity", label: "Gratitude" },
] as const;
export type ReactionKey = (typeof REACTIONS)[number]["key"];
export const REACTION_KEYS = REACTIONS.map((r) => r.key) as readonly ReactionKey[];

export function isReactionKey(value: unknown): value is ReactionKey {
  return typeof value === "string" && (REACTION_KEYS as readonly string[]).includes(value);
}

/** One reaction record: a person gives (`on`) or takes back a reaction on a turn. */
export interface TurnReactionRecord {
  id: string;
  turn_id: string;
  reaction: ReactionKey;
  on: boolean;
  speaker?: string;
  timestamp: string;
}

/** The method a reaction record carries in `origin.method`. */
export const reactionMethod = (reaction: ReactionKey, on: boolean) => `${on ? "react" : "unreact"}:${reaction}`;

/** A beat that records a reaction, or null. */
export function reactionOf(beat: BeatLike): TurnReactionRecord | null {
  const o = beat.origin;
  if (o?.producer !== RESPONSE_PRODUCER || !o.source_ref || typeof o.method !== "string") return null;
  const m = /^(react|unreact):(.+)$/.exec(o.method);
  if (!m || !isReactionKey(m[2])) return null;
  return { id: beat.id, turn_id: o.source_ref, reaction: m[2], on: m[1] === "react", speaker: beat.speaker, timestamp: beat.timestamp };
}

/** What a reaction record says where turns are listed without it: "Gratitude for Mia's turn." */
export function reactionProse(reaction: ReactionKey, on: boolean, turnSpeakerName: string | undefined): string {
  const label = REACTIONS.find((r) => r.key === reaction)!.label;
  const turn = turnSpeakerName ? `${turnSpeakerName}'s turn` : "that turn";
  return on ? `${label}, on ${turn}.` : `${label}, taken back, on ${turn}.`;
}

/** Who holds each reaction on one turn now, in the wheel's order, people in the order they gave it. Kinds nobody holds are left out. */
export function foldReactions(records: TurnReactionRecord[]): { reaction: ReactionKey; people: string[] }[] {
  const ordered = [...records].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  const held = new Map<ReactionKey, Map<string, true>>();
  for (const r of ordered) {
    if (!r.speaker) continue;
    const people = held.get(r.reaction) ?? new Map<string, true>();
    people.delete(r.speaker);
    if (r.on) people.set(r.speaker, true);
    held.set(r.reaction, people);
  }
  return REACTION_KEYS.flatMap((reaction) => {
    const people = [...(held.get(reaction)?.keys() ?? [])];
    return people.length ? [{ reaction, people }] : [];
  });
}

/** Whether one person holds a reaction on a turn now, from that turn's records. */
export function holdsReaction(records: TurnReactionRecord[], person: string, reaction: ReactionKey): boolean {
  return foldReactions(records).some((r) => r.reaction === reaction && r.people.includes(person));
}

/** A beat that answers another turn, or null when it is an ordinary turn. */
export function responseOf(beat: BeatLike): TurnResponse | null {
  const o = beat.origin;
  if (o?.producer !== RESPONSE_PRODUCER || !o.source_ref || !isKind(o.method)) return null;
  const note = noteOf(beat.prose ?? beat.description ?? "");
  return { id: beat.id, turn_id: o.source_ref, stance: o.method, ...(note ? { note } : {}), speaker: beat.speaker, timestamp: beat.timestamp };
}

/**
 * What the answer says, spoken in full so it reads well where turns are listed
 * without their answers: "On Mia's turn: does not make sense. The rename was mine.",
 * or for a reply "Reply on Mia's turn: The rename was mine."
 */
export function responseProse(kind: AnswerKind, turnSpeakerName: string | undefined, note: string | undefined): string {
  const turn = turnSpeakerName ? `${turnSpeakerName}'s turn` : "that turn";
  const body = note?.trim();
  const head = kind === "reply" ? `Reply on ${turn}:` : `On ${turn}: ${STANCE_LABEL[kind].toLowerCase()}.`;
  return body ? `${head} ${body}` : head;
}

/** The note inside an answer's prose, without its head ("On X's turn: …." or "Reply on X's turn:"). */
export function noteOf(prose: string): string | undefined {
  const m = prose.match(/^(?:On (?:.+?'s turn|that turn): (?:makes sense|does not make sense)\.|Reply on (?:.+?'s turn|that turn):)\s*([\s\S]*)$/);
  const rest = (m ? m[1] : prose).trim();
  return rest || undefined;
}

/**
 * Split a ceremony's beats into its turns, in order, and the answers to each
 * turn. An answer whose turn is not an ordinary turn of the ceremony stays a
 * turn, so nothing said in the circle disappears. When a person answers a turn
 * more than once, the latest answer counts and the earlier ones stay listed.
 */
export function splitResponses<T extends BeatLike>(beats: T[]): { turns: T[]; responses: Record<string, TurnResponse[]>; reactions: Record<string, TurnReactionRecord[]> } {
  const ordered = [...beats].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  // Only ordinary turns can be answered. An answer to an answer stays a turn.
  const ids = new Set(ordered.filter((b) => !responseOf(b) && !reactionOf(b)).map((b) => b.id));
  const turns: T[] = [];
  const responses: Record<string, TurnResponse[]> = {};
  // A reaction says no words, so it is never a turn, even when its turn is not in this ceremony.
  const reactions: Record<string, TurnReactionRecord[]> = {};
  for (const beat of ordered) {
    const x = reactionOf(beat);
    if (x) {
      (reactions[x.turn_id] ??= []).push(x);
      continue;
    }
    const r = responseOf(beat);
    if (r && ids.has(r.turn_id)) (responses[r.turn_id] ??= []).push(r);
    else turns.push(beat);
  }
  return { turns, responses, reactions };
}
