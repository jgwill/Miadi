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
export function splitResponses<T extends BeatLike>(beats: T[]): { turns: T[]; responses: Record<string, TurnResponse[]> } {
  const ordered = [...beats].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  // Only ordinary turns can be answered. An answer to an answer stays a turn.
  const ids = new Set(ordered.filter((b) => !responseOf(b)).map((b) => b.id));
  const turns: T[] = [];
  const responses: Record<string, TurnResponse[]> = {};
  for (const beat of ordered) {
    const r = responseOf(beat);
    if (r && ids.has(r.turn_id)) (responses[r.turn_id] ??= []).push(r);
    else turns.push(beat);
  }
  return { turns, responses };
}
