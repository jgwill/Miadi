/**
 * The conversation a person holds with an episode's companion seat, as data.
 *
 * Three sources meet here and nowhere else:
 *
 * - **takes**: what the person said, a recorded take filed in the episode under
 *   `captures/<take>/` with its English transcript;
 * - **replies**: what the seat answered, one record per reply as the companion's
 *   phone page keeps them (`replies/<episode>.jsonl` in its state directory);
 * - **voices**: the voice ledger's records of those replies. A reply is voiced
 *   in parts of at most 900 characters, each its own record, so one reply can be
 *   several voices.
 *
 * A voice whose `source` is `phone-capture` is a companion reply. Those voices
 * belong to the conversation, not to the episode's other recordings, and
 * `isCompanionVoice` is the one place that says so.
 *
 * Pure: no React, no DOM, no Node. `./node` reads the files; the host reads the
 * ledger; this module joins them.
 */

export type CompanionFeedback = "up" | "down"

/** A card under a reply for something it names: a diagram, a review, an issue, a file. */
export interface CompanionRelated {
  label: string
  /** An absolute http(s) URL, as the phone page keeps it. */
  href: string
  kind?: string
}

/** One recorded take, as the episode files it. */
export interface CompanionTake {
  /** The 12-digit take id, `yyMMddHHmmss`. */
  id: string
  /** When the take was stored, ISO 8601. */
  at: string
  /** The English transcript, `""` when the take has none yet. */
  text: string
  /** The take's audio, relative to the episode folder. */
  audioPath?: string
  /** What the take was for, when it said (`labelling` takes are not part of the conversation). */
  purpose?: string
}

/** One reply from the seat, as the companion's phone page keeps it. */
export interface CompanionReply {
  id: string
  /** The take it answers, or null when the seat spoke first. */
  take: string | null
  text: string
  /** Which seat wrote it, as the seat names itself (`claude-code@gaia`). */
  seat: string
  /** The tmux session the seat ran in, from the reply's origin. */
  session?: string
  at: string
  related?: CompanionRelated[]
  /** The person's ruling on the reply, when given. */
  feedback?: CompanionFeedback
  /**
   * A reply that walks the episode's diagrams (jgwill/smcraft Spec 84): each step names a
   * drawing, what to light in it, and the words said there. A host with a board plays them.
   */
  steps?: CompanionStep[]
}

/** One step of a reply that walks a diagram. Element names are the loom's (`state:Published`). */
export interface CompanionStep {
  say: string
  title?: string
  /** The drawing, by absolute path. */
  doc?: string
  focus?: string
  spotlight?: string[]
  region?: { x: number; y: number; width: number; height: number }
}

/** One voice-ledger record, reduced to what the conversation needs. */
export interface CompanionVoice {
  id: string
  at: string
  text: string
  persona: string
  source?: string | null
  /** A playable URL, or null when the record carries no audio. */
  src: string | null
  /** The tmux session of the voice's origin. */
  session?: string
}

export interface CompanionTakeTurn extends CompanionTake {
  kind: "take"
}

export interface CompanionReplyTurn extends CompanionReply {
  kind: "reply"
  /** Who speaks: the persona that voiced it, else the seat key in its session name. */
  persona: string
  /** Its voice, in the order of the text. Empty when it was never voiced. */
  audio: CompanionVoice[]
  /** True when no reply record was found and the turn was rebuilt from its voices. */
  fromVoices?: boolean
}

export type CompanionTurn = CompanionTakeTurn | CompanionReplyTurn

export interface CompanionThread {
  /** Takes and replies in the order they happened. */
  turns: CompanionTurn[]
  takes: number
  replies: number
  /** Sessions that wrote replies, newest last. */
  sessions: string[]
}

/** The ledger `source` the companion's phone page voices its replies with. */
export const COMPANION_VOICE_SOURCE = "phone-capture"

/** True for a ledger voice that is a companion's reply, not another recording of the episode. */
export function isCompanionVoice(voice: { source?: string | null }): boolean {
  return voice.source === COMPANION_VOICE_SOURCE
}

/** Take purposes that belong to something else than the conversation. */
const NOT_CONVERSATION = new Set(["labelling"])

/**
 * What the phone page sends to the voice layer for a reply: the glyph labels,
 * headings, list marks, emphasis, code ticks and link targets removed. Kept equal
 * to `speakable` in jgwill/miadi-orchestration-kit
 * `claude/mia-episode-companion/phone-capture/server.mjs`, so a voice can be found
 * in the reply it was cut from.
 */
export function speakable(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*(🧠|🌸)\s*:?\s*/u, "").replace(/^#+\s*/, "").replace(/^\s*[-*]\s+/, ""))
    .join("\n")
    .replace(/\*\*|__|`/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/** Letters and digits only, lower case: what survives every joint between parts. */
function letters(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")
}

const SESSION_SEAT = /^episode-\d+-([a-z][a-z0-9]*)-companion(?:-|$)/

/** The seat key a companion session name carries: `episode-120-mia-companion` → `mia`. */
export function seatOfSession(session: string | undefined): string | undefined {
  return session ? SESSION_SEAT.exec(session)?.[1] : undefined
}

function time(at: string): number {
  const t = Date.parse(at)
  return Number.isFinite(t) ? t : 0
}

/** Voices close enough in time and from one session are one reply when no record names it. */
const VOICE_GAP_MS = 120_000

/**
 * The conversation, in order. Every reply gets the voices cut from its text. A
 * companion voice that no reply record holds becomes a reply of its own, so a
 * host that cannot read the phone page's records still shows what the seat said.
 */
export function buildCompanionThread(input: {
  takes?: readonly CompanionTake[]
  replies?: readonly CompanionReply[]
  voices?: readonly CompanionVoice[]
}): CompanionThread {
  const takes = (input.takes ?? []).filter((take) => !take.purpose || !NOT_CONVERSATION.has(take.purpose))
  const replies = [...(input.replies ?? [])].sort((a, b) => time(a.at) - time(b.at))
  const voices = (input.voices ?? []).filter(isCompanionVoice).sort((a, b) => time(a.at) - time(b.at))

  const spoken = replies.map((reply) => letters(speakable(reply.text)))
  const audio = new Map<string, { voice: CompanionVoice; offset: number }[]>()
  const loose: CompanionVoice[] = []
  for (const voice of voices) {
    const said = letters(voice.text)
    let found = -1
    let offset = -1
    if (said) {
      // The latest reply posted before the voice was made that holds its words. A reply
      // can be voiced long after it was posted (Hear Mia renders on demand), never before.
      for (let i = replies.length - 1; i >= 0; i--) {
        const at = spoken[i]!.indexOf(said)
        if (at < 0) continue
        if (found < 0) { found = i; offset = at }
        if (time(replies[i]!.at) <= time(voice.at) + 60_000) { found = i; offset = at; break }
      }
    }
    if (found < 0) { loose.push(voice); continue }
    const id = replies[found]!.id
    audio.set(id, [...(audio.get(id) ?? []), { voice, offset }])
  }

  const turns: CompanionTurn[] = takes.map((take) => ({ kind: "take", ...take }))
  for (const reply of replies) {
    const parts = (audio.get(reply.id) ?? []).sort((a, b) => a.offset - b.offset)
    // A reply voiced twice keeps one voice per part: the first made.
    const seen = new Set<number>()
    const kept = parts.filter((p) => (seen.has(p.offset) ? false : (seen.add(p.offset), true))).map((p) => p.voice)
    turns.push({
      kind: "reply",
      ...reply,
      persona: kept[0]?.persona || seatOfSession(reply.session) || "companion",
      audio: kept,
    })
  }
  for (const group of groupVoices(loose)) {
    const first = group[0]!
    turns.push({
      kind: "reply",
      id: `voice:${first.id}`,
      take: null,
      text: group.map((v) => v.text).join("\n\n"),
      seat: "",
      ...(first.session ? { session: first.session } : {}),
      at: first.at,
      persona: first.persona || seatOfSession(first.session) || "companion",
      audio: group,
      fromVoices: true,
    })
  }
  turns.sort((a, b) => time(a.at) - time(b.at))

  const sessions: string[] = []
  for (const turn of turns) {
    if (turn.kind !== "reply" || !turn.session) continue
    const at = sessions.indexOf(turn.session)
    if (at >= 0) sessions.splice(at, 1)
    sessions.push(turn.session)
  }
  return {
    turns,
    takes: turns.filter((t) => t.kind === "take").length,
    replies: turns.filter((t) => t.kind === "reply").length,
    sessions,
  }
}

function groupVoices(voices: readonly CompanionVoice[]): CompanionVoice[][] {
  const groups: CompanionVoice[][] = []
  for (const voice of voices) {
    const last = groups.at(-1)
    const previous = last?.at(-1)
    if (last && previous && previous.session === voice.session && time(voice.at) - time(previous.at) <= VOICE_GAP_MS) last.push(voice)
    else groups.push([voice])
  }
  return groups
}

/** The take a reply answers, when it is in the thread. */
export function takeOf(thread: CompanionThread, reply: CompanionReplyTurn): CompanionTakeTurn | undefined {
  return reply.take ? (thread.turns.find((t) => t.kind === "take" && t.id === reply.take) as CompanionTakeTurn | undefined) : undefined
}

/** `2026-10-12T15:32:05Z` → `2026-10-12 15:32 UTC`: the same on the server and in every browser. */
export function stampOf(at: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(at)
  return m ? `${m[1]} ${m[2]} UTC` : at
}

/** `mia` → `Mia`. */
export function personaLabel(persona: string): string {
  return persona ? persona[0]!.toUpperCase() + persona.slice(1) : persona
}
