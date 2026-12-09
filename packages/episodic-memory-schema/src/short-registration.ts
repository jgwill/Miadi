/**
 * A Short's registration: the parts of the Short record that no held decision changes
 * (rispecs/shorts-registration/SPEC.md, jgwill/Miadi#1222).
 *
 * A Short is a short video made from a screenwalk and published on YouTube. Three decisions stay
 * Guillaume's and nothing here makes them: H1 (whether a Short is a record of its own or a list in its
 * walk's record), H2 (the audience field) and H3 (whether v1 takes generated Shorts). So this module
 * holds no storage, no audience field and no check tying kind, style and segment basis together. It
 * holds what the specification decided: the identity and its derived URL (D2), the read-back of every
 * publication field (D4), the transcription gate (D3), the Episode 257 rule (§5.2), the states (§5.4)
 * and the index counts (§5.5).
 */
import { clockSeconds, type EntryProblem } from "./screenwalk-registration.js"
import { SCREENWALK_REFERENCE_PREFIX } from "./screenwalk.js"

export const SHORT_REGISTRATION_SCHEMA = "miadi.short-registration/1"
export const SHORT_REFERENCE_PREFIX = "miadi-short:"

/** The eight states of SPEC §5.4, in order. A Short is reported by its exact state, never rounded up. */
export const SHORT_STATES = ["imagined", "script-proposed", "approved", "created", "online", "verified", "registered", "indexed"] as const
export type ShortState = (typeof SHORT_STATES)[number]
/** The tombstone: a withdrawn Short keeps its record and its reason, never deleted (D2). */
export const SHORT_WITHDRAWN = "withdrawn"
export type ShortStatus = ShortState | typeof SHORT_WITHDRAWN

/** The relation verbs from a Short to its one origin walk (§5.2). */
export const ORIGIN_RELATIONS = ["extracted-from", "generated-from"] as const
export type OriginRelation = (typeof ORIGIN_RELATIONS)[number]

/** Publication fields that must carry where they were read back and when (D4). The audience setting joins them if H2 makes it a field. */
export const READ_BACK_FIELDS = ["title", "visibility", "duration_seconds", "ai_label"] as const
export type ReadBackField = (typeof READ_BACK_FIELDS)[number]
export const VISIBILITIES = ["public", "unlisted", "private"] as const
export type ShortVisibility = (typeof VISIBILITIES)[number]

/** Episode 257 receives only a walk's SharedSpark possibilities: no Short relates to it, in either direction (§5.2, §9). */
export const FORBIDDEN_EPISODE = 257

export interface ShortReadBack {
  /** Where the value was read: the public page, the Studio listing. */
  source: string
  at: string
}

export interface ShortOriginWalk {
  relation: OriginRelation
  /** `miadi-screenwalk:<stamp>`: an address, never a path (§9). */
  walk: string
  /** The walk's YouTube id, a read-back anchor. */
  youtube_video_id?: string | null
}

export interface ShortTranscription {
  text: string | null
  source: string | null
  /** Pointer to the span of the walk's transcript the words were cut from. */
  walk_ref: string | null
  verified: boolean
  language?: string | null
}

export interface ShortAiLabel {
  present: boolean
  label?: string | null
  text?: string | null
}

export interface ShortStatusEntry {
  status: ShortStatus
  at: string
  by: string
  note?: string
}

export interface ShortRelation {
  kind: string
  target: string
  note?: string
}

/** The parts of a Short record this module reads. Fields H1 to H3 decide are left to the record. */
export interface ShortCore {
  schema?: string
  id: string
  youtube_video_id: string
  ordinal: string
  origin_walk: ShortOriginWalk
  segment_start: string
  segment_end: string
  title: string
  duration_seconds: number | null
  visibility: ShortVisibility | null
  published_on: string | null
  ai_label: ShortAiLabel | null
  read_back?: Partial<Record<ReadBackField, ShortReadBack>>
  transcription: ShortTranscription | null
  status: ShortStatus
  status_history?: ShortStatusEntry[]
  relations?: ShortRelation[]
  review?: { state: string } | null
  kind?: string | null
  revision?: number
}

/** A YouTube video id: eleven characters of letters, digits, `-` and `_`. */
export function isYoutubeVideoId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value)
}

/** The canonical id, `miadi-short:<youtubeVideoId>` (D2). */
export function shortReference(videoId: string): string {
  return `${SHORT_REFERENCE_PREFIX}${videoId}`
}

/** The Short's URL, derived from its video id and never stored (D2). */
export function shortUrl(videoId: string): string {
  return `https://youtube.com/shorts/${videoId}`
}

/** A walk stamp: `2612040600`, or `2611260729-002` for a second walk in the same minute. */
export function isWalkStamp(value: unknown): value is string {
  return typeof value === "string" && /^\d{10}(?:-\d{3})?$/.test(value)
}

/** The walk stamp of `miadi-screenwalk:<stamp>`, or null. */
export function walkStampOf(reference: string): string | null {
  const t = reference.trim()
  if (!t.startsWith(SCREENWALK_REFERENCE_PREFIX)) return null
  const stamp = t.slice(SCREENWALK_REFERENCE_PREFIX.length).replace(/^\/\//, "")
  return isWalkStamp(stamp) ? stamp : null
}

/** The walk-local ordinal `<walkStamp>-S<n>` read as its walk and number, or null. */
export function parseShortOrdinal(value: unknown): { walk: string; n: number } | null {
  if (typeof value !== "string") return null
  const m = /^(\d{10}(?:-\d{3})?)-S([1-9]\d*)$/.exec(value.trim())
  return m ? { walk: m[1], n: Number(m[2]) } : null
}

/** The number of the episode an address or folder names, or null: `miadi-chronicle://257`, `257`, `0257`, `2026-11-14-episode-257-…`. */
export function episodeNumberNamed(target: string): number | null {
  const t = target.trim()
  const m = /^miadi-chronicle:(?:\/\/)?0*(\d+)$/.exec(t) ?? /^0*(\d+)$/.exec(t) ?? /(?:^|\/)\d{4}-\d{2}-\d{2}-episode-0*(\d+)(?:-|$)/.exec(t)
  return m ? Number(m[1]) : null
}

/** Whether an episode may hold a Short by `has-short`. Episode 257 never does (§5.2, §9). */
export function episodeMayHoldShort(episode: string): boolean {
  return episodeNumberNamed(episode) !== FORBIDDEN_EPISODE
}

/** The position of a status on the ladder; the tombstone sits outside it (-1). */
export function stateRank(status: ShortStatus): number {
  return (SHORT_STATES as readonly string[]).indexOf(status)
}

export function isShortStatus(value: unknown): value is ShortStatus {
  return typeof value === "string" && (value === SHORT_WITHDRAWN || (SHORT_STATES as readonly string[]).includes(value))
}

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
}

function filled(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isInstant(value: unknown): boolean {
  return filled(value) && !Number.isNaN(Date.parse(value))
}

export interface ShortCheckContext {
  /** The origin walk as the registry holds it: its reference and its duration (mm:ss or h:mm:ss). */
  walk?: { reference: string; duration?: string | null; youtube_video_id?: string | null } | null
  /** The time the check runs, so a read-back dated after it is refused. */
  now?: Date
}

/**
 * The problems of a Short entry in the parts no held decision changes, each by its path. An empty list
 * says only that these parts pass: the door adds the checks H1 to H3 decide.
 */
export function shortCoreProblems(raw: unknown, context: ShortCheckContext = {}): EntryProblem[] {
  const problems: EntryProblem[] = []
  const add = (path: string, problem: string) => problems.push({ path, problem })
  const entry = obj(raw)
  if (!entry) return [{ path: "(the entry)", problem: "must be a JSON object" }]
  const now = context.now ?? new Date()

  // Identity (D2): the id is derived from the video id; the URL is derived, never stored.
  const videoId = entry.youtube_video_id
  if (!isYoutubeVideoId(videoId)) add("youtube_video_id", "must be the Short's YouTube video id (11 characters)")
  if (entry.id !== undefined && isYoutubeVideoId(videoId) && entry.id !== shortReference(videoId)) add("id", `must be ${shortReference(videoId)}, derived from youtube_video_id`)
  for (const key of Object.keys(entry)) {
    if (/url$/i.test(key)) add(key, "a Short stores no URL: it is derived from youtube_video_id (https://youtube.com/shorts/<id>)")
  }
  if (entry.episode !== undefined) add("episode", "a Short has no keeper episode: it reaches its walk by origin_walk, and an episode reaches it by has-short")

  // Origin: exactly one walk, by address.
  const origin = obj(entry.origin_walk)
  let stamp: string | null = null
  if (Array.isArray(entry.origin_walk)) add("origin_walk", "names exactly one origin walk, not a list")
  else if (!origin) add("origin_walk", "is required: { relation: extracted-from | generated-from, walk: miadi-screenwalk:<stamp> }")
  else {
    if (!(ORIGIN_RELATIONS as readonly unknown[]).includes(origin.relation)) add("origin_walk.relation", "is extracted-from or generated-from")
    stamp = filled(origin.walk) ? walkStampOf(origin.walk) : null
    if (!stamp) add("origin_walk.walk", "must be the walk's address, miadi-screenwalk:<stamp>")
    if (episodeNumberNamed(String(origin.walk ?? "")) !== null) add("origin_walk.walk", "names an episode: a Short's origin is a walk")
    if (context.walk && stamp && walkStampOf(context.walk.reference) !== stamp) add("origin_walk.walk", `names ${String(origin.walk)}, not the walk checked against (${context.walk.reference})`)
    if (origin.youtube_video_id != null && context.walk?.youtube_video_id && origin.youtube_video_id !== context.walk.youtube_video_id) {
      add("origin_walk.youtube_video_id", `is ${String(origin.youtube_video_id)}; the walk's video is ${context.walk.youtube_video_id}`)
    }
  }
  if (context.walk === null) add("origin_walk.walk", "names no registered walk")

  // Ordinal: <walkStamp>-S<n>, on the origin walk.
  const ordinal = parseShortOrdinal(entry.ordinal)
  if (!ordinal) add("ordinal", "must read <walkStamp>-S<n>, as 2612040600-S1")
  else if (stamp && ordinal.walk !== stamp) add("ordinal", `is on walk ${ordinal.walk}, but origin_walk is ${stamp}`)

  // The segment falls inside the origin walk.
  const start = filled(entry.segment_start) ? clockSeconds(entry.segment_start) : null
  const end = filled(entry.segment_end) ? clockSeconds(entry.segment_end) : null
  if (start === null) add("segment_start", "must read as a clock, mm:ss or h:mm:ss")
  if (end === null) add("segment_end", "must read as a clock, mm:ss or h:mm:ss")
  if (start !== null && end !== null && end <= start) add("segment_end", "must come after segment_start")
  const walkSeconds = context.walk?.duration ? clockSeconds(context.walk.duration) : null
  if (end !== null && walkSeconds !== null && end > walkSeconds) add("segment_end", `is past the end of the walk (${context.walk?.duration})`)

  // Publication fields, each read back (D4): intended or draft values are refused.
  if (!filled(entry.title)) add("title", "is required, as published and read back")
  if (!(Number.isInteger(entry.duration_seconds) && (entry.duration_seconds as number) > 0)) add("duration_seconds", "must be the verified duration in whole seconds, never a placeholder")
  if (!(VISIBILITIES as readonly unknown[]).includes(entry.visibility)) add("visibility", "is public, unlisted or private, as verified")
  if (entry.published_on != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(entry.published_on))) add("published_on", "reads YYYY-MM-DD")
  const label = obj(entry.ai_label)
  if (!label) add("ai_label", "is required on every Short, read back from the public page: { present, label, text }; present: false is recorded for a Short that carries none")
  else {
    if (typeof label.present !== "boolean") add("ai_label.present", "is true or false, as read back")
    if (label.present === true && !filled(label.label)) add("ai_label.label", "names the label as published")
  }
  const readBack = obj(entry.read_back)
  for (const field of READ_BACK_FIELDS) {
    const rb = readBack ? obj(readBack[field]) : null
    if (!rb) {
      add(`read_back.${field}`, "is required: { source, at }, where the value was read back and when")
      continue
    }
    if (!filled(rb.source)) add(`read_back.${field}.source`, "names where the value was read back (the public page, the Studio listing)")
    if (!isInstant(rb.at)) add(`read_back.${field}.at`, "is the time it was read back (ISO 8601)")
    else if (Date.parse(rb.at as string) > now.getTime() + 60_000) add(`read_back.${field}.at`, "is in the future: a read-back happens before it is recorded")
  }

  // States (§5.4).
  if (!isShortStatus(entry.status)) add("status", `is one of ${SHORT_STATES.join(", ")}, or withdrawn`)
  if (entry.status_history !== undefined) {
    if (!Array.isArray(entry.status_history)) add("status_history", "is a list of { status, at, by, note? }")
    else
      entry.status_history.forEach((item, i) => {
        const h = obj(item)
        if (!h || !isShortStatus(h.status)) add(`status_history[${i}].status`, "is a state of the ladder, or withdrawn")
        if (!h || !isInstant(h.at)) add(`status_history[${i}].at`, "is an ISO 8601 time")
        if (!h || !filled(h.by)) add(`status_history[${i}].by`, "names who moved it")
        if (h && h.status === SHORT_WITHDRAWN && !filled(h.note)) add(`status_history[${i}].note`, "a withdrawal records its reason")
      })
  }

  // The transcription gate (D3): no record reaches registered with its words pending.
  if (isShortStatus(entry.status) && stateRank(entry.status) >= stateRank("registered")) {
    for (const p of transcriptionGateProblems(entry.transcription)) problems.push(p)
  }

  // Episode 257 (§5.2): refused, a validation rule and not a convention.
  if (entry.relations !== undefined) {
    if (!Array.isArray(entry.relations)) add("relations", "is a list of { kind, target, note? }")
    else
      entry.relations.forEach((item, i) => {
        const r = obj(item)
        if (!r || !filled(r.kind)) add(`relations[${i}].kind`, "names the relation")
        if (!r || !filled(r.target)) add(`relations[${i}].target`, "names what it relates to, by address")
        else if (episodeNumberNamed(r.target as string) === FORBIDDEN_EPISODE)
          add(`relations[${i}].target`, "a Short never relates to Episode 257: a SharedSpark possibility is registered on the walk's record, and the Short may be cited inside it as evidence")
      })
  }
  return problems
}

/** Why a Short cannot stand at registered yet for its words (D3): the walk's transcript stays the authority. */
export function transcriptionGateProblems(raw: unknown): EntryProblem[] {
  const t = obj(raw)
  if (!t) return [{ path: "transcription", problem: "is required to reach registered: the segment's words, their source and the walk span they were cut from" }]
  const problems: EntryProblem[] = []
  if (!filled(t.text)) problems.push({ path: "transcription.text", problem: "the segment's words are pending capture: the Short stays at verified" })
  if (!filled(t.source)) problems.push({ path: "transcription.source", problem: "names where the words come from" })
  if (!filled(t.walk_ref)) problems.push({ path: "transcription.walk_ref", problem: "points at the span of the walk's transcript" })
  if (t.verified !== true) problems.push({ path: "transcription.verified", problem: "the words are checked against the published Short's audio before registered" })
  return problems
}

/** What an amendment may not change once registered: the identity (invariant 5). */
export function identityChangeProblems(before: Pick<ShortCore, "id" | "youtube_video_id">, after: Record<string, unknown>): EntryProblem[] {
  const problems: EntryProblem[] = []
  if (after.id !== undefined && after.id !== before.id) problems.push({ path: "id", problem: `never changes: ${before.id}` })
  if (after.youtube_video_id !== undefined && after.youtube_video_id !== before.youtube_video_id)
    problems.push({ path: "youtube_video_id", problem: `never changes: ${before.youtube_video_id}; a re-upload is a new record that supersedes this one` })
  return problems
}

function bySegmentStart(a: ShortCore, b: ShortCore): number {
  const sa = clockSeconds(a.segment_start) ?? Number.MAX_SAFE_INTEGER
  const sb = clockSeconds(b.segment_start) ?? Number.MAX_SAFE_INTEGER
  return sa - sb || a.ordinal.localeCompare(b.ordinal, undefined, { numeric: true })
}

/** A walk's Shorts, read at read time from the Shorts' own origin relation, ordered by segment start (§5.2, §5.5 check 1). */
export function shortsOfWalk<T extends ShortCore>(shorts: readonly T[], walk: string): T[] {
  const stamp = walkStampOf(walk) ?? walk
  return shorts.filter((s) => walkStampOf(s.origin_walk?.walk ?? "") === stamp).sort(bySegmentStart)
}

export interface StateGap {
  /** The Shorts that reached `state` and not the next one: they stand at it now. */
  state: ShortState
  next: ShortState
  shorts: string[]
}

export interface ShortCounts {
  /** For each state, how many Shorts reached it (their state or a later one). The counts never rise along the ladder. */
  counts: Record<ShortState, number>
  withdrawn: { count: number; shorts: string[] }
  /** Each place a count differs from the next, with the Shorts in between named. */
  gaps: StateGap[]
  total: number
}

/** The counts at every state, reconciled (§5.5 check 5): N₀ ≥ N₁ ≥ … ≥ N₇, every difference named. */
export function shortCounts(shorts: readonly ShortCore[]): ShortCounts {
  const counts = Object.fromEntries(SHORT_STATES.map((s) => [s, 0])) as Record<ShortState, number>
  const at = new Map<ShortState, string[]>(SHORT_STATES.map((s) => [s, []]))
  const withdrawn: string[] = []
  for (const s of shorts) {
    if (s.status === SHORT_WITHDRAWN) {
      withdrawn.push(s.ordinal)
      continue
    }
    const rank = stateRank(s.status)
    if (rank < 0) continue
    for (let i = 0; i <= rank; i++) counts[SHORT_STATES[i]] += 1
    at.get(s.status)!.push(s.ordinal)
  }
  const gaps: StateGap[] = []
  for (let i = 0; i < SHORT_STATES.length - 1; i++) {
    const state = SHORT_STATES[i]
    const here = at.get(state)!
    if (here.length) gaps.push({ state, next: SHORT_STATES[i + 1], shorts: [...here].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) })
  }
  return { counts, withdrawn: { count: withdrawn.length, shorts: withdrawn }, gaps, total: shorts.length }
}

export interface ShortIndexRow {
  ordinal: string
  id: string
  title: string
  segment: { start: string; end: string }
  duration_seconds: number | null
  url: string
  kind: string | null
  state: ShortStatus
  review: string | null
  ai_label: boolean | null
  origin_walk: string
}

export interface ShortDayIndex {
  day: string
  header: ShortCounts
  walks: { walk: string; rows: ShortIndexRow[] }[]
}

/** The day a Short belongs to in the day index: its publication day, else the day its history starts. */
export function shortDay(short: ShortCore): string | null {
  if (short.published_on && /^\d{4}-\d{2}-\d{2}$/.test(short.published_on)) return short.published_on
  const first = short.status_history?.[0]?.at
  return first && !Number.isNaN(Date.parse(first)) ? new Date(first).toISOString().slice(0, 10) : null
}

/**
 * The day index (§5.5 check 2), generated from the records and never hand-typed: every Short of the day,
 * grouped by origin walk, ordered by segment start, under the reconciled counts of that day.
 */
export function shortDayIndex(shorts: readonly ShortCore[], day: string, dayOf: (s: ShortCore) => string | null = shortDay): ShortDayIndex {
  const ofDay = shorts.filter((s) => dayOf(s) === day)
  const walks = new Map<string, ShortCore[]>()
  for (const s of ofDay) {
    const walk = s.origin_walk?.walk ?? "(no origin walk)"
    walks.set(walk, [...(walks.get(walk) ?? []), s])
  }
  return {
    day,
    header: shortCounts(ofDay),
    walks: [...walks.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([walk, list]) => ({
        walk,
        rows: [...list].sort(bySegmentStart).map((s) => ({
          ordinal: s.ordinal,
          id: s.id,
          title: s.title,
          segment: { start: s.segment_start, end: s.segment_end },
          duration_seconds: s.duration_seconds,
          url: shortUrl(s.youtube_video_id),
          kind: s.kind ?? null,
          state: s.status,
          review: s.review?.state ?? null,
          ai_label: s.ai_label ? s.ai_label.present : null,
          origin_walk: walk,
        })),
      })),
  }
}
