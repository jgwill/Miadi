/**
 * The conversation a person holds with an episode's companion seat, as data.
 *
 * Four sources meet here and nowhere else:
 *
 * - **takes**: what the person said, a recorded take filed in the episode under
 *   `captures/<take>/` with its English transcript;
 * - **replies**: what the seat answered, one record per reply as the companion's
 *   phone page keeps them (`replies/<episode>.jsonl` in its state directory);
 * - **voices**: the voice ledger's records of those replies. A reply is voiced
 *   in parts of at most 900 characters, each its own record, so one reply can be
 *   several voices;
 * - **marks**: what the person pointed at on the episode's drawings and wrote there, with
 *   the thread the seat answered in, as each drawing's sidecar keeps them. A voiced reply
 *   that answers a mark names it (`mark: { id, doc }`).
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

/** One recorded take, or one message written without a recording, as the episode files it. */
export interface CompanionTake {
  /** The 12-digit take id, `yyMMddHHmmss`. */
  id: string
  /** When the take was stored, ISO 8601. */
  at: string
  /** The English transcript, `""` when the take has none yet. */
  text: string
  /** The take's audio, relative to the episode folder. */
  audioPath?: string
  /** The person wrote it: nothing was recorded, and `text` holds the words they typed. */
  written?: boolean
  /** What the take was for, when it said (`labelling` takes are not part of the conversation). */
  purpose?: string
  /** The participation it was heard under, `<ceremony>/p<n>`, when it is read from a ceremony's exchange. */
  participation?: string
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
  /** The companion who wrote it, by key, where no session names one. */
  persona?: string
  at: string
  related?: CompanionRelated[]
  /** The person's ruling on the reply, when given. */
  feedback?: CompanionFeedback
  /**
   * A reply that walks the episode's diagrams (jgwill/smcraft Spec 84): each step names a
   * drawing, what to light in it, and the words said there. A host with a board plays them.
   */
  steps?: CompanionStep[]
  /** The mark this reply answers, when the seat answered a mark by voice (kit 0.5.4). */
  mark?: CompanionMarkRef
  /** The participation it was said under, `<ceremony>/p<n>`, when it is read from a ceremony's exchange. */
  participation?: string
}

/** A mark named from elsewhere: its id and its drawing, by absolute path. */
export interface CompanionMarkRef {
  /** `m-<time><random>`, the loom's id. */
  id: string
  /** The drawing the mark is on, by absolute path. */
  doc: string
}

/** Who wrote a mark or a word in its thread. */
export interface CompanionMarkAuthor {
  name: string
  role: "person" | "agent"
}

/** One word in a mark's thread, as the drawing's sidecar keeps it. */
export interface CompanionMarkReply {
  author: CompanionMarkAuthor
  text: string
  at: string
}

/**
 * A mark a person (or an agent) left on one of the episode's drawings, with its thread, as
 * the drawing's sidecar keeps it (`<name>.<kind>.marks.json`, jgwill/smcraft Spec 83).
 */
export interface CompanionMark {
  id: string
  /** The drawing, by absolute path. */
  doc: string
  /** The drawing, relative to the episode's `diagrams/` folder: `screenwalk.smdf.json`. */
  drawing: string
  /** The drawing's own name (`settings.name`), when it says one. */
  title?: string
  /** What the mark points at, in the loom's names (`state:Witnessing`). Empty for an area or the whole drawing. */
  elements: string[]
  /** True when the mark points at an area of the drawing. */
  area?: boolean
  text: string
  author: CompanionMarkAuthor
  /** When the mark was made. */
  at: string
  /** When its thread last moved: its latest reply, else `at`. */
  lastAt: string
  /** `open` waits on the side that did not write last; `answered` was answered; `resolved` is closed. */
  status: "open" | "answered" | "resolved"
  replies: CompanionMarkReply[]
}

/** One file of a ceremony's exchange: the companion's seat in it, and the conversation it was held in. */
export interface CompanionExchangeSeat {
  /** `<ceremony>/p<n>`, or `<conversation>/p<n>` for a companion with no node on the wheel. */
  id: string
  /** The conversation's folder, for a conversation of its own beside the root ceremony's: `2612161015-mia`. */
  conversation?: string
  /** The companion's key, when the conversation's record or its session says it. */
  companion?: string
  /** Who talks in the conversation, by name. */
  people?: string[]
  /** When the conversation was closed. */
  closedAt?: string
  takes: number
  replies: number
  marks: number
}

/**
 * What was said with a companion in one ceremony, read from `ceremonies/<id>/companion/` in the episode
 * (`readCeremonyExchange` in `./node`). The same shapes the conversation is built from, so
 * `buildCompanionThread({ ...exchange, recordedOnly: true })` is the ceremony's conversation.
 */
export interface CompanionExchange {
  ceremony: string
  seats: CompanionExchangeSeat[]
  takes: CompanionTake[]
  replies: CompanionReply[]
  marks: CompanionMark[]
}

/**
 * An exchange as a reader of the ceremony who may not write receives it: the replies' words, their marks and their
 * public cards. The takes are recordings, which stay with a writer as in the episode's room, and a session's name, a
 * walk's paths on the host and a person's thumb are the operator's.
 */
export function exchangeForReaders(exchange: CompanionExchange): CompanionExchange {
  return {
    ...exchange,
    seats: exchange.seats.map(({ people: _people, ...seat }) => seat),
    takes: [],
    replies: exchange.replies.map((r) => {
      const cards = r.related?.filter((card) => card.href.startsWith("/"))
      return {
        id: r.id,
        take: null,
        text: r.text,
        seat: "",
        at: r.at,
        ...(seatOfSession(r.session) ? { persona: seatOfSession(r.session)! } : r.persona ? { persona: r.persona } : {}),
        ...(cards?.length ? { related: cards } : {}),
        ...(r.participation ? { participation: r.participation } : {}),
      }
    }),
    marks: exchange.marks.map((m) => ({ ...m, doc: m.drawing })),
  }
}

/** The latest `limit` things said in an exchange, and how many there are; everything when `limit` is absent or 0. */
export function latestExchange(exchange: CompanionExchange, limit?: number): { exchange: CompanionExchange; total: number; shown: number } {
  const all = [...exchange.takes, ...exchange.replies, ...exchange.marks].map((x) => x.at).sort()
  if (!limit || limit >= all.length) return { exchange, total: all.length, shown: all.length }
  const from = all[all.length - limit]!
  const since = <T extends { at: string }>(items: T[]) => items.filter((x) => x.at >= from)
  const kept = { ...exchange, takes: since(exchange.takes), replies: since(exchange.replies), marks: since(exchange.marks) }
  return { exchange: kept, total: all.length, shown: kept.takes.length + kept.replies.length + kept.marks.length }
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

export interface CompanionMarkTurn extends CompanionMark {
  kind: "mark"
  /** The ids of the voiced replies that answer this mark, oldest first. */
  voiced: string[]
}

export type CompanionTurn = CompanionTakeTurn | CompanionReplyTurn | CompanionMarkTurn

/** The marks on one drawing, counted, so a host that shows a few turns can still say what exists. */
export interface CompanionMarkCount {
  /** The drawing, relative to `diagrams/`. */
  drawing: string
  title?: string
  marks: number
  /** Open marks whose last word is an agent's. */
  answered: number
  /** Open marks whose last word is a person's: they wait on an agent. */
  waiting: number
  resolved: number
  /** The agents who answered on this drawing, by name. */
  answeredBy: string[]
}

export interface CompanionThread {
  /** Takes, replies and marks in the order they happened. */
  turns: CompanionTurn[]
  takes: number
  replies: number
  marks: number
  /** The marks counted per drawing, in the order of their first mark. */
  markCounts: CompanionMarkCount[]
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

// A further conversation's seat carries its stamp: `episode-120-2612161004-mia-companion`.
const SESSION_SEAT = /^episode-\d+-(?:\d{10}-)?([a-z][a-z0-9]*)-companion(?:-|$)/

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
  /** The marks on the episode's drawings, with their threads (`readCompanionMarks`). */
  marks?: readonly CompanionMark[]
  /** Leave out a voice that no reply here holds: the replies are a part of the episode's, as in one ceremony. */
  recordedOnly?: boolean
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
      persona: kept[0]?.persona || seatOfSession(reply.session) || reply.persona || "companion",
      audio: kept,
    })
  }
  for (const group of input.recordedOnly ? [] : groupVoices(loose)) {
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
  const marks = [...(input.marks ?? [])].sort((a, b) => time(a.at) - time(b.at))
  for (const mark of marks) {
    const voiced = replies.filter((r) => r.mark && answersMark(r.mark, mark)).map((r) => r.id)
    turns.push({ kind: "mark", ...mark, voiced })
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
    marks: marks.length,
    markCounts: countMarks(marks),
    sessions,
  }
}

/** True when a reply's mark names this mark: the same id, on the same drawing (the same path, or the same file under an episode's `diagrams/`). */
function answersMark(ref: CompanionMarkRef, mark: CompanionMark): boolean {
  return ref.id === mark.id && (ref.doc === mark.doc || ref.doc.endsWith(`/diagrams/${mark.drawing}`))
}

/** Where a mark stands: closed, answered (the last word is an agent's), or waiting on an agent. */
export function markState(mark: Pick<CompanionMark, "status" | "author" | "replies">): "resolved" | "answered" | "waiting" | "asks" {
  if (mark.status === "resolved") return "resolved"
  const last = mark.replies.at(-1)?.author ?? mark.author
  if (last.role === "person") return "waiting"
  // An agent's own mark with no answer yet is a question to the person.
  return mark.replies.length === 0 ? "asks" : "answered"
}

/** The agent who last answered in a mark's thread, by name. */
export function markAnswerer(mark: Pick<CompanionMark, "replies">): string | undefined {
  for (let i = mark.replies.length - 1; i >= 0; i--) {
    const r = mark.replies[i]!
    if (r.author.role === "agent" && r.author.name) return r.author.name
  }
  return undefined
}

function countMarks(marks: readonly CompanionMark[]): CompanionMarkCount[] {
  const counts = new Map<string, CompanionMarkCount>()
  for (const mark of marks) {
    let c = counts.get(mark.drawing)
    if (!c) {
      c = { drawing: mark.drawing, ...(mark.title ? { title: mark.title } : {}), marks: 0, answered: 0, waiting: 0, resolved: 0, answeredBy: [] }
      counts.set(mark.drawing, c)
    }
    c.marks++
    const state = markState(mark)
    if (state === "resolved") c.resolved++
    else if (state === "answered") c.answered++
    else if (state === "waiting") c.waiting++
    const by = markAnswerer(mark)
    if (by && !c.answeredBy.includes(by)) c.answeredBy.push(by)
  }
  return [...counts.values()]
}

/** `screenwalk.smdf.json` → `screenwalk`: a drawing's name when it carries none. */
export function drawingLabel(mark: { drawing: string; title?: string }): string {
  return mark.title || mark.drawing.replace(/^.*\//, "").replace(/\.(smdf|erdf|sqdf)\.json$/i, "")
}

/** `a`, `a and b`, `a, b and c`. */
function listed(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
}

/**
 * What a mark points at, as a person reads it: `state:Witnessing` → `Witnessing`, an
 * attribute under its entity only when the entity is not named too, four names at most
 * and then how many more; `an area` or `the drawing` when it names no element.
 */
export function markElementNames(mark: Pick<CompanionMark, "elements" | "area">): string {
  const parsed = mark.elements
    .map((e) => {
      const at = e.indexOf(":")
      return at > 0 ? { kind: e.slice(0, at), name: e.slice(at + 1).trim() } : { kind: "", name: e.trim() }
    })
    .filter((e) => e.name)
  const entities = new Set(parsed.filter((e) => e.kind === "entity").map((e) => e.name))
  const names: string[] = []
  for (const e of parsed) {
    if (e.kind === "attribute" && entities.has(e.name.split(".")[0]!)) continue
    const name = e.kind === "message" && /^\d+$/.test(e.name) ? `message ${e.name}` : e.name
    if (!names.includes(name)) names.push(name)
  }
  if (names.length === 0) return mark.area ? "an area" : "the drawing"
  if (names.length <= 4) return listed(names)
  return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`
}

/**
 * The marks in one line, for a host that shows only the latest turns:
 * `7 marks on Screenwalk: 6 answered by Mia, 1 resolved · 1 mark on ScreenwalkRecords: answered by Mia`.
 * Empty when there are none. `waitsFor` names who a waiting mark waits on (default `Mia`).
 */
export function sayMarks(thread: Pick<CompanionThread, "markCounts">, waitsFor = "Mia"): string {
  return thread.markCounts
    .map((c) => {
      const head = `${c.marks} mark${c.marks === 1 ? "" : "s"} on ${drawingLabel(c)}`
      const by = listed(c.answeredBy) || "an agent"
      const parts = [
        c.answered ? (c.answered === c.marks ? `answered by ${by}` : `${c.answered} answered by ${by}`) : "",
        c.waiting ? (c.waiting === c.marks ? `waiting for ${waitsFor}` : `${c.waiting} waiting for ${waitsFor}`) : "",
        c.resolved ? (c.resolved === c.marks ? "resolved" : `${c.resolved} resolved`) : "",
      ].filter(Boolean)
      return parts.length ? `${head}: ${parts.join(", ")}` : head
    })
    .join(" · ")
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

/** The mark a reply answers, when it is in the thread. */
export function markOf(thread: Pick<CompanionThread, "turns">, reply: CompanionReplyTurn): CompanionMarkTurn | undefined {
  const ref = reply.mark
  return ref ? (thread.turns.find((t) => t.kind === "mark" && answersMark(ref, t)) as CompanionMarkTurn | undefined) : undefined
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
