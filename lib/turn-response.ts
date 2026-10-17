/**
 * A person's answer to one turn of a talking circle: it makes sense, or it
 * does not, with an optional note (Episode 553, Ava and Mia speak the session
 * as it works).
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
 *   origin.method     the stance, "makes-sense" or "does-not-make-sense"
 *
 * The ceremony room shows answers under the turn they answer. This file is
 * dependency-free so tests can compile it alone (tests/turn-response.test.mjs).
 */

export const RESPONSE_PRODUCER = "miadi:turn-response";

export const STANCES = ["makes-sense", "does-not-make-sense"] as const;
export type Stance = (typeof STANCES)[number];

export const STANCE_LABEL: Record<Stance, string> = {
  "makes-sense": "Makes sense",
  "does-not-make-sense": "Does not make sense",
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
  stance: Stance;
  /** The note, when the person gave one. */
  note?: string;
  speaker?: string;
  timestamp: string;
}

export function isStance(value: unknown): value is Stance {
  return typeof value === "string" && (STANCES as readonly string[]).includes(value);
}

/** A beat that answers another turn, or null when it is an ordinary turn. */
export function responseOf(beat: BeatLike): TurnResponse | null {
  const o = beat.origin;
  if (o?.producer !== RESPONSE_PRODUCER || !o.source_ref || !isStance(o.method)) return null;
  const note = noteOf(beat.prose ?? beat.description ?? "");
  return { id: beat.id, turn_id: o.source_ref, stance: o.method, ...(note ? { note } : {}), speaker: beat.speaker, timestamp: beat.timestamp };
}

/**
 * What the answer says, spoken in full so it reads well where turns are listed
 * without their answers: "On Mia's turn: does not make sense. The rename was mine."
 */
export function responseProse(stance: Stance, turnSpeakerName: string | undefined, note: string | undefined): string {
  const who = turnSpeakerName ? `On ${turnSpeakerName}'s turn` : "On that turn";
  const head = `${who}: ${STANCE_LABEL[stance].toLowerCase()}.`;
  const body = note?.trim();
  return body ? `${head} ${body}` : head;
}

/** The note inside an answer's prose, without the "On X's turn: …." head. */
export function noteOf(prose: string): string | undefined {
  const m = prose.match(/^On (?:.+?'s turn|that turn): (?:makes sense|does not make sense)\.\s*([\s\S]*)$/);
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
