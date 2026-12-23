/**
 * IGGY'S PORTAL, its event feed (jgwill/Miadi#1244, parent jgwill/Miadi#1239): one stream of what happens to a
 * screenwalk registration and its portal records, rendered two ways from the same events: a cursor-based JSON stream
 * for agents, and Atom for syndication.
 *
 * The feed authors nothing. Every event is read from the registration record (`registration.json`) or from the two
 * append-only logs beside it (`followups.jsonl`, `discoveries.jsonl`), and an event's `data` is the record's part or
 * the log line's data as written. Its words (`summary`) are composed from that data only.
 *
 * Ids are the same in both renderings, IRIs under the walk's reference:
 *   miadi-screenwalk:<stamp>@r<revision>            the registration created (r1), or amended through the entry door
 *   miadi-screenwalk:<stamp>/round/<n>              a later round of names proposed
 *   miadi-screenwalk:<stamp>/decision/<uuid>        a person's decision on a round
 *   miadi-screenwalk:<stamp>/testimony/<uuid>       a person's recording kept with the registration
 *   miadi-screenwalk:<stamp>/followup/<id>@<seq>    one event of the follow-up log (jgwill/Miadi#1241)
 *   miadi-screenwalk:<stamp>/discovery/<id>@<seq>   one event of the discovery log (jgwill/Miadi#1242)
 *
 * The cursor is opaque to a reader. It holds, per walk, how far each source was delivered, so an event is never
 * missed when two logs were written in another order than their timestamps say, and never delivered twice.
 *
 * Pure: no fs, no fetch, no clock. Self-contained (no relative import), so a host can read this file from source.
 */

export const PORTAL_FEED_SCHEMA = "miadi.screenwalk-portal-feed/1"
export const PORTAL_FEED_EVENT_SCHEMA = "miadi.screenwalk-portal-event/1"

/** A refusal of the feed: a cursor it did not give, a limit or a type filter it cannot read. */
export class FeedError extends Error {
  code = "invalid" as const
  constructor(message: string) {
    super(message)
    this.name = "FeedError"
  }
}

/**
 * Every event type the feed emits today. A follow-up or discovery log event of a kind added later is carried as
 * `followup.<event>` or `discovery.<event>` all the same: the feed hides nothing a log holds.
 */
export const FEED_EVENT_TYPES = [
  "registration.created",
  "registration.amended",
  "registration.proposed",
  "registration.decided",
  "testimony.added",
  "followup.born",
  "followup.confirmed",
  "followup.claimed",
  "followup.released",
  "followup.started",
  "followup.noted",
  "followup.routed",
  "followup.blocked",
  "followup.unblocked",
  "followup.evidence-added",
  "followup.contributed",
  "followup.verified",
  "followup.done",
  "followup.declined",
  "followup.superseded",
  "followup.reopened",
  "followup.take-up-read",
  "followup.take-up-ruled",
  "discovery.filed",
  "discovery.triaged",
  "discovery.routed",
  "discovery.noted",
  "discovery.resolved",
  "discovery.wont-fix",
  "discovery.linked",
  "discovery.unblocked",
] as const
export type FeedEventType = (typeof FEED_EVENT_TYPES)[number]

/** Types jgwill/Miadi#1244 names whose source is not on main yet: the feed says so instead of leaving them out silently. */
export const FEED_TYPES_WAITING = [
  { type: "spoken-report.added", waits_on: "jgwill/Miadi#1240", note: "No spoken report is kept with a registration yet; it is stored through the agent upload door (jgwill/Miadi#1220)." },
  { type: "short.registered", waits_on: "jgwill/Miadi#1222", note: "The Shorts registry (draft PR jgwill/Miadi#1245) is not on main; a Short reaches the feed by its relation to the walk." },
] as const

export const FEED_DEFAULT_LIMIT = 200
export const FEED_MAX_LIMIT = 1000

// ── what the feed reads ──────────────────────────────────────────────────────────────────────────────────────────

/** An actor as a record or a log wrote it. `kind` is absent where the record kept a name only (an amendment's `by`). */
export interface FeedActor {
  kind?: "person" | "agent"
  name: string
  id?: string
  session?: string
  seat?: string
}

/** The capacity label an act carried (jgwill/Miadi#1233). */
export interface FeedCapacity {
  capacity: string
  mandate_source?: string
  on_behalf_of?: string
}

/** The least of a registration record the feed reads. */
export interface FeedRegistration {
  screenwalk: string
  reference: string
  episode: string
  revision: number
  status: string
  test?: boolean
  registered: { at: string; by: FeedActor }
  rounds: { round: number; at: string; by: FeedActor; proposal: Record<string, unknown>; basis?: string; submitted?: boolean; state?: string }[]
  decisions: { id: string; at: string; round: number; by: FeedActor; decision: string; changes?: Record<string, unknown>; note?: string; testimonies?: string[] }[]
  testimonies: { id: string; at: string; by: FeedActor; round: number; kind: string; file?: string; mime?: string; bytes?: number; sha256?: string; seconds?: number; transcript?: unknown }[]
  amendments?: { at: string; by: string; note: string; revision: number; parts: string[] }[]
}

/** One line of a follow-up or discovery log. */
export interface FeedLogEvent {
  schema?: string
  seq: number
  followup?: string
  discovery?: string
  event: string
  at: string
  by: FeedActor
  capacity?: FeedCapacity
  data?: Record<string, unknown>
}

/** One walk as the server hands it to the feed: its record, its title as it stands, and its two logs. */
export interface FeedWalk {
  registration: FeedRegistration
  /** The names as they stand (approved, or the last round's), from the registry. */
  title?: string
  episode_number?: number
  followups: FeedLogEvent[]
  discoveries: FeedLogEvent[]
}

// ── what the feed gives ──────────────────────────────────────────────────────────────────────────────────────────

export type FeedSubjectKind = "registration" | "round" | "decision" | "testimony" | "followup" | "discovery"

export interface PortalFeedEvent {
  schema: typeof PORTAL_FEED_EVENT_SCHEMA
  id: string
  type: string
  screenwalk: string
  at: string
  by: FeedActor
  /** The capacity label the act carried; null where the registry records none (its own acts). */
  capacity: FeedCapacity | null
  subject: { kind: FeedSubjectKind; id: string }
  /** Where it was read: the record's part (with its index) or the log and the line's seq. */
  source: { file: "registration.json" | "followups.jsonl" | "discoveries.jsonl"; part?: string; index?: number; seq?: number }
  /** The registration revision the event names, when its source names one. */
  revision?: number
  summary: string
  data: Record<string, unknown>
  test?: true
}

/** A walk as it stands, beside the events: the record's id at its current revision is the Atom entry for the record. */
export interface FeedWalkState {
  id: string
  screenwalk: string
  reference: string
  episode: string
  episode_number?: number
  revision: number
  status: string
  title?: string
  registered: { at: string; by: FeedActor }
  /** The latest time any source of the walk names. */
  updated: string
  counts: { rounds: number; amendments: number; decisions: number; testimonies: number; followup_events: number; discovery_events: number }
  test?: true
}

export interface PortalFeed {
  schema: typeof PORTAL_FEED_SCHEMA
  /** Give it back as `since` to read what came after. */
  cursor: string
  since: string | null
  /** True when more events wait past `limit`: read again with the cursor. */
  more: boolean
  count: number
  types: string[] | null
  events: PortalFeedEvent[]
  walks: FeedWalkState[]
  waiting: typeof FEED_TYPES_WAITING
}

// ── the cursor ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Per walk, how far each source was delivered: rounds, amendments, decisions, testimonies (counts), then the follow-up and discovery logs (last seq). */
type Watermark = [p: number, a: number, d: number, t: number, f: number, x: number]
type SourceKey = "p" | "a" | "d" | "t" | "f" | "x"
const SOURCE_KEYS: SourceKey[] = ["p", "a", "d", "t", "x", "f"]
const SLOT: Record<SourceKey, number> = { p: 0, a: 1, d: 2, t: 3, f: 4, x: 5 }

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

function base64url(ascii: string): string {
  let out = ""
  for (let i = 0; i < ascii.length; i += 3) {
    const a = ascii.charCodeAt(i)
    const b = i + 1 < ascii.length ? ascii.charCodeAt(i + 1) : NaN
    const c = i + 2 < ascii.length ? ascii.charCodeAt(i + 2) : NaN
    out += B64[a >> 2] + B64[((a & 3) << 4) | (Number.isNaN(b) ? 0 : b >> 4)]
    if (!Number.isNaN(b)) out += B64[((b & 15) << 2) | (Number.isNaN(c) ? 0 : c >> 6)]
    if (!Number.isNaN(c)) out += B64[c & 63]
  }
  return out
}

function unbase64url(s: string): string {
  let out = ""
  let bits = 0
  let value = 0
  for (const ch of s) {
    const v = B64.indexOf(ch)
    if (v < 0) throw new FeedError("since is a cursor this feed gave; this one is not.")
    value = (value << 6) | v
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out += String.fromCharCode((value >> bits) & 255)
    }
  }
  return out
}

export function encodeFeedCursor(marks: Map<string, Watermark>): string {
  const w: Record<string, Watermark> = {}
  for (const [k, v] of [...marks.entries()].sort(([a], [b]) => a.localeCompare(b))) w[k] = v
  return "c1." + base64url(JSON.stringify({ w }))
}

export function decodeFeedCursor(cursor: string | null | undefined): Map<string, Watermark> {
  const marks = new Map<string, Watermark>()
  if (!cursor) return marks
  if (!cursor.startsWith("c1.")) throw new FeedError("since is a cursor this feed gave; this one is not.")
  let parsed: unknown
  try {
    parsed = JSON.parse(unbase64url(cursor.slice(3)))
  } catch (error) {
    if (error instanceof FeedError) throw error
    throw new FeedError("since is a cursor this feed gave; this one is not.")
  }
  const w = (parsed && typeof parsed === "object" ? (parsed as { w?: unknown }).w : null) as Record<string, unknown> | null
  if (!w || typeof w !== "object" || Array.isArray(w)) throw new FeedError("since is a cursor this feed gave; this one is not.")
  for (const [stamp, v] of Object.entries(w)) {
    if (!Array.isArray(v) || v.length !== 6 || !v.every((n) => Number.isSafeInteger(n) && n >= 0)) throw new FeedError("since is a cursor this feed gave; this one is not.")
    marks.set(stamp, v as Watermark)
  }
  return marks
}

// ── options ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** `limit` as given: 1 to the maximum, the default when absent. */
export function feedLimit(raw: string | null | undefined, fallback = FEED_DEFAULT_LIMIT, max = FEED_MAX_LIMIT): number {
  if (raw === null || raw === undefined || raw === "") return fallback
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1 || n > max) throw new FeedError(`limit is a whole number from 1 to ${max}.`)
  return n
}

/** `type` as given: a comma list of types (`followup.claimed`) or families (`followup.*`); null when absent. */
export function feedTypes(raw: string | null | undefined): string[] | null {
  if (!raw || !raw.trim()) return null
  const list = raw.split(",").map((s) => s.trim()).filter(Boolean)
  for (const t of list) {
    if (!/^[a-z][a-z-]*\.(\*|[a-z][a-z-]*)$/.test(t)) throw new FeedError(`type "${t}" is a type (followup.claimed) or a family (followup.*).`)
  }
  return list
}

function typeMatches(type: string, types: string[] | null): boolean {
  if (!types) return true
  return types.some((t) => (t.endsWith(".*") ? type.startsWith(t.slice(0, -1)) : type === t))
}

// ── words ────────────────────────────────────────────────────────────────────────────────────────────────────────

const short = (v: unknown, max = 240): string => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : ""
  return s.length > max ? s.slice(0, max - 1) + "…" : s
}

const who = (a: FeedActor | undefined) => (a?.name ? a.name : "someone unnamed")

function evidenceWords(list: unknown): string {
  const items = Array.isArray(list) ? (list as { kind?: string; ref?: string }[]) : []
  return items.length ? "; evidence: " + items.map((e) => `${e.kind ?? "?"} ${short(e.ref, 120)}`).join(", ") : ""
}

function routeWords(r: unknown): string {
  const route = (r && typeof r === "object" ? r : {}) as { kind?: string; ref?: string }
  return `${route.kind ?? "?"} ${short(route.ref, 120)}`
}

function sourceWords(s: unknown): string {
  const src = (s && typeof s === "object" ? s : {}) as Record<string, unknown>
  switch (src.kind) {
    case "segment":
      return `segment ${src.purpose}/${src.segment}${src.start ? ` (${src.start}–${src.end ?? ""})` : ""}`
    case "question":
      return `knowledge question ${src.question}`
    case "validation":
      return `validation step ${short(src.ref, 80)}`
    case "discovery":
      return `discovery ${src.ref}`
    case "addition":
      return `${short(src.said_by, 60)}'s addition (${short(src.where, 80)})`
    default:
      return "an uncited source"
  }
}

/** The take-up model's answer as the log names it (`agent_now`), its underscores as spaces: this file imports no words. */
const takeUpWords = (outcome: unknown) => String(outcome).replace(/_/g, " ")

function followUpWords(id: string, event: string, by: FeedActor, d: Record<string, unknown>): string {
  switch (event) {
    case "born": {
      const named = (d.named_in_walk as { name?: string } | null)?.name
      const rev = (d.source as { revision?: number } | undefined)?.revision
      return `${id} born ${d.state ?? ""} from ${sourceWords(d.source)}${rev ? ` at revision ${rev}` : ""}${named ? ` (named in the walk: ${named})` : ""}: ${short(d.text)}`
    }
    case "confirmed":
      return `${id} confirmed by ${who(by)}`
    case "take-up-read":
      return `${id} read by the take-up model: ${takeUpWords(d.outcome)}`
    case "take-up-ruled":
      return `${id}, the take-up model's answer corrected by ${who(by)} to "${takeUpWords(d.outcome)}": ${short(d.words)}`
    case "claimed":
      return `${id} claimed by ${who(by)}`
    case "released":
      return `${id} released by ${who(by)}${d.reason ? `: ${short(d.reason)}` : ""}`
    case "started":
      return `${id} started by ${who(by)}`
    case "noted":
      return `${id}, a note by ${who(by)}: ${short(d.text)}`
    case "routed":
      return `${id} routed to ${routeWords(d.route)} by ${who(by)}`
    case "blocked":
      return `${id} blocked by ${((d.discoveries as string[]) ?? []).join(", ")}, recorded by ${who(by)}`
    case "unblocked":
      return `${id} unblocked from ${d.discovery}: ${short(d.reason)}`
    case "evidence-added":
      return `${id}, evidence added by ${who(by)}${evidenceWords(d.evidence)}`
    case "contributed":
      return `${id} contributed by ${who(by)}, waiting for a verifier${evidenceWords(d.evidence)}`
    case "verified":
      return `${id} verified by ${who(by)} (${d.method}${d.same_as_contributor ? ", who also contributed it" : ""})`
    case "done":
      return `${id} done, marked by ${who(by)}${evidenceWords(d.evidence)}`
    case "declined":
      return `${id} declined by ${who(by)}: ${short(d.reason)}`
    case "superseded":
      return `${id} superseded by ${short(d.link, 120)}, recorded by ${who(by)}`
    case "reopened":
      return `${id} reopened by ${who(by)}: ${short(d.reason)}`
    default:
      return `${id} ${event} by ${who(by)}`
  }
}

function discoveryWords(id: string, event: string, by: FeedActor, d: Record<string, unknown>): string {
  switch (event) {
    case "captured": {
      const disc = (d.discovered_by as { name?: string } | undefined)?.name
      return `${id} filed (${d.kind}) by ${who(by)}${disc && disc !== by.name ? `, discovered by ${disc}` : ""}; wanted: ${short(d.wanted_action)}`
    }
    case "triaged": {
      const nd = d.needs_decision as { question?: string; trigger?: string } | undefined
      return `${id} triaged ${d.outcome}, severity ${d.severity}, suggested route ${routeWords(d.suggested_route)}, by ${who(by)}${nd ? `; decision needed (trigger: ${nd.trigger}): ${short(nd.question, 160)}` : ""}`
    }
    case "routed":
      return `${id} routed to ${routeWords(d.route)} by ${who(by)}`
    case "noted":
      return `${id}, a note by ${who(by)}: ${short(d.text)}`
    case "resolved":
      return `${id} resolved by ${who(by)}: ${short(d.link, 160)}`
    case "wont-fix":
      return `${id} closed as won't fix by ${who(by)}: ${short(d.reason)}`
    case "linked":
      return `${id} blocks ${d.followup}, linked by ${who(by)}`
    case "unblocked":
      return `${id}'s resolution unblocked ${((d.followups as string[]) ?? []).join(", ")}`
    default:
      return `${id} ${event} by ${who(by)}`
  }
}

const DECISION_WORDS: Record<string, string> = { approve: "approved", approve_with_changes: "approved with changes", reject: "rejected" }

// ── events, per walk and per source ─────────────────────────────────────────────────────────────────────────────

interface Pending {
  key: SourceKey
  stamp: string
  /** The watermark value once this event is delivered. */
  mark: number
  event: PortalFeedEvent
}

const iri = (stamp: string, rest: string) => `miadi-screenwalk:${stamp}${rest}`

function base(r: FeedRegistration) {
  return { schema: PORTAL_FEED_EVENT_SCHEMA as typeof PORTAL_FEED_EVENT_SCHEMA, screenwalk: r.screenwalk, ...(r.test ? { test: true as const } : {}) }
}

/** Every event of one walk, per source, in each source's own order. */
export function walkEvents(walk: FeedWalk): Record<SourceKey, Pending[]> {
  const r = walk.registration
  const stamp = r.screenwalk
  const out: Record<SourceKey, Pending[]> = { p: [], a: [], d: [], t: [], f: [], x: [] }

  // Rounds: the first is the registration itself, every later one a new proposal.
  const first = r.rounds[0]
  out.p.push({
    key: "p",
    stamp,
    mark: 1,
    event: {
      ...base(r),
      id: iri(stamp, "@r1"),
      type: "registration.created",
      at: r.registered.at,
      by: r.registered.by,
      capacity: null,
      subject: { kind: "registration", id: stamp },
      source: { file: "registration.json", part: "registered" },
      revision: 1,
      summary: `Registered by ${who(r.registered.by)} in ${r.episode}${first?.proposal?.title ? `; round 1 proposes « ${short(first.proposal.title, 120)} »` : ""}`,
      data: { registered: r.registered, episode: r.episode, reference: r.reference, ...(first ? { round: first } : {}) },
    },
  })
  r.rounds.slice(1).forEach((round, i) => {
    out.p.push({
      key: "p",
      stamp,
      mark: i + 2,
      event: {
        ...base(r),
        id: iri(stamp, `/round/${round.round}`),
        type: "registration.proposed",
        at: round.at,
        by: round.by,
        capacity: null,
        subject: { kind: "round", id: String(round.round) },
        source: { file: "registration.json", part: "rounds", index: i + 1 },
        summary: `Round ${round.round} proposed by ${who(round.by)}${round.proposal?.title ? `: « ${short(round.proposal.title, 120)} »` : ""}${round.submitted === false ? " (not submitted yet)" : ""}`,
        data: { round },
      },
    })
  })
  ;(r.amendments ?? []).forEach((a, i) => {
    out.a.push({
      key: "a",
      stamp,
      mark: i + 1,
      event: {
        ...base(r),
        id: iri(stamp, `@r${a.revision}`),
        type: "registration.amended",
        at: a.at,
        by: { name: a.by },
        capacity: null,
        subject: { kind: "registration", id: stamp },
        source: { file: "registration.json", part: "amendments", index: i },
        revision: a.revision,
        summary: `Amended through the entry door by ${a.by} to revision ${a.revision} (${(a.parts ?? []).join(", ")}): ${short(a.note)}`,
        data: { amendment: a },
      },
    })
  })
  r.decisions.forEach((d, i) => {
    out.d.push({
      key: "d",
      stamp,
      mark: i + 1,
      event: {
        ...base(r),
        id: iri(stamp, `/decision/${d.id}`),
        type: "registration.decided",
        at: d.at,
        by: d.by,
        capacity: null,
        subject: { kind: "decision", id: d.id },
        source: { file: "registration.json", part: "decisions", index: i },
        summary: `Round ${d.round} ${DECISION_WORDS[d.decision] ?? d.decision} by ${who(d.by)}${d.note ? `: ${short(d.note)}` : ""}`,
        data: { decision: d },
      },
    })
  })
  r.testimonies.forEach((t, i) => {
    out.t.push({
      key: "t",
      stamp,
      mark: i + 1,
      event: {
        ...base(r),
        id: iri(stamp, `/testimony/${t.id}`),
        type: "testimony.added",
        at: t.at,
        by: t.by,
        capacity: null,
        subject: { kind: "testimony", id: t.id },
        source: { file: "registration.json", part: "testimonies", index: i },
        summary: `${who(t.by)} recorded ${t.kind}${t.seconds ? ` (${Math.round(t.seconds)} s)` : ""} about round ${t.round}`,
        data: { testimony: t },
      },
    })
  })
  for (const e of walk.followups) {
    const id = e.followup ?? "?"
    const d = e.data ?? {}
    const rev = e.event === "born" ? (d.source as { revision?: number } | undefined)?.revision : undefined
    out.f.push({
      key: "f",
      stamp,
      mark: e.seq,
      event: {
        ...base(r),
        id: iri(stamp, `/followup/${id}@${e.seq}`),
        type: `followup.${e.event}`,
        at: e.at,
        by: e.by,
        capacity: e.capacity ?? null,
        subject: { kind: "followup", id },
        source: { file: "followups.jsonl", seq: e.seq },
        ...(typeof rev === "number" ? { revision: rev } : {}),
        summary: followUpWords(id, e.event, e.by, d),
        data: d,
      },
    })
  }
  for (const e of walk.discoveries) {
    const id = e.discovery ?? "?"
    const d = e.data ?? {}
    const rev = e.event === "captured" && typeof d.revision === "number" ? d.revision : undefined
    out.x.push({
      key: "x",
      stamp,
      mark: e.seq,
      event: {
        ...base(r),
        id: iri(stamp, `/discovery/${id}@${e.seq}`),
        type: e.event === "captured" ? "discovery.filed" : `discovery.${e.event}`,
        at: e.at,
        by: e.by,
        capacity: e.capacity ?? null,
        subject: { kind: "discovery", id },
        source: { file: "discoveries.jsonl", seq: e.seq },
        ...(typeof rev === "number" ? { revision: rev } : {}),
        summary: discoveryWords(id, e.event, e.by, d),
        data: d,
      },
    })
  }
  return out
}

const time = (at: string) => {
  const t = Date.parse(at)
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t
}

/** A walk as it stands, with the latest time any of its sources names. */
export function walkState(walk: FeedWalk): FeedWalkState {
  const r = walk.registration
  const times = [
    r.registered.at,
    ...r.rounds.map((x) => x.at),
    ...r.decisions.map((x) => x.at),
    ...r.testimonies.map((x) => x.at),
    ...(r.amendments ?? []).map((x) => x.at),
    ...walk.followups.map((x) => x.at),
    ...walk.discoveries.map((x) => x.at),
  ].filter((t) => !Number.isNaN(Date.parse(t)))
  const updated = times.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a), r.registered.at)
  return {
    id: iri(r.screenwalk, `@r${r.revision}`),
    screenwalk: r.screenwalk,
    reference: r.reference,
    episode: r.episode,
    ...(walk.episode_number !== undefined ? { episode_number: walk.episode_number } : {}),
    revision: r.revision,
    status: r.status,
    ...(walk.title ? { title: walk.title } : {}),
    registered: r.registered,
    updated,
    counts: {
      rounds: r.rounds.length,
      amendments: (r.amendments ?? []).length,
      decisions: r.decisions.length,
      testimonies: r.testimonies.length,
      followup_events: walk.followups.length,
      discovery_events: walk.discoveries.length,
    },
    ...(r.test ? { test: true as const } : {}),
  }
}

/**
 * The events of the walks after the cursor, oldest first, at most `limit` of the types asked for. Each source of
 * each walk is read in its own order and the sources are merged by time, so a page always ends on a prefix of every
 * source and the next cursor misses nothing. Events of other types are passed over and counted as read.
 */
export function portalFeed(walks: FeedWalk[], options: { since?: string | null; limit?: number; types?: string[] | null } = {}): PortalFeed {
  const marks = decodeFeedCursor(options.since)
  const limit = options.limit ?? FEED_DEFAULT_LIMIT
  const types = options.types ?? null
  const queues: Pending[][] = []
  for (const walk of walks) {
    const stamp = walk.registration.screenwalk
    const mark = marks.get(stamp) ?? ([0, 0, 0, 0, 0, 0] as Watermark)
    const per = walkEvents(walk)
    for (const key of SOURCE_KEYS) {
      const pending = per[key].filter((p) => p.mark > mark[SLOT[key]])
      if (pending.length) queues.push(pending)
    }
  }
  const heads = queues.map(() => 0)
  const delivered: PortalFeedEvent[] = []
  let more = false
  for (;;) {
    let best = -1
    for (let q = 0; q < queues.length; q++) {
      if (heads[q] >= queues[q].length) continue
      if (best < 0) {
        best = q
        continue
      }
      const a = queues[q][heads[q]]
      const b = queues[best][heads[best]]
      const ta = time(a.event.at)
      const tb = time(b.event.at)
      if (ta < tb || (ta === tb && (a.stamp < b.stamp || (a.stamp === b.stamp && SOURCE_KEYS.indexOf(a.key) < SOURCE_KEYS.indexOf(b.key))))) best = q
    }
    if (best < 0) break
    const next = queues[best][heads[best]]
    if (typeMatches(next.event.type, types)) {
      if (delivered.length >= limit) {
        more = true
        break
      }
      delivered.push(next.event)
    }
    heads[best] += 1
    const mark = marks.get(next.stamp) ?? ([0, 0, 0, 0, 0, 0] as Watermark)
    const updatedMark = [...mark] as Watermark
    updatedMark[SLOT[next.key]] = Math.max(updatedMark[SLOT[next.key]], next.mark)
    marks.set(next.stamp, updatedMark)
  }
  return {
    schema: PORTAL_FEED_SCHEMA,
    cursor: encodeFeedCursor(marks),
    since: options.since ?? null,
    more,
    count: delivered.length,
    types,
    events: delivered,
    walks: walks.map(walkState),
    waiting: FEED_TYPES_WAITING,
  }
}

// ── Atom ─────────────────────────────────────────────────────────────────────────────────────────────────────────

const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g

export function xmlEscape(s: string): string {
  return s.replace(XML_INVALID, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;")
}

function capacityWords(c: FeedCapacity | null): string {
  if (!c) return "capacity: not recorded by the registry"
  return `capacity: ${c.capacity}${c.mandate_source ? `; mandate: ${c.mandate_source}` : ""}${c.on_behalf_of ? `; on behalf of ${c.on_behalf_of}` : ""}`
}

export interface AtomFeedHead {
  /** The feed's IRI: `miadi-screenwalk:feed` across walks, `miadi-screenwalk:<stamp>/feed` for one walk. */
  id: string
  title: string
  /** Absolute URLs. */
  self: string
  page: string
  events: string
  /** The time when there is no entry to date the feed by. */
  now: string
}

/** Absolute URLs a walk's entries link to: its page, and the record of the entry's subject. */
export interface AtomLinks {
  base: string
}

function subjectHref(base: string, e: PortalFeedEvent): string {
  const walk = `${base}/api/screenwalks/registrations/${encodeURIComponent(e.screenwalk)}`
  if (e.subject.kind === "followup") return `${walk}/followups/${encodeURIComponent(e.subject.id)}`
  if (e.subject.kind === "discovery") return `${walk}/discoveries/${encodeURIComponent(e.subject.id)}`
  return walk
}

function entry(lines: string[], e: { id: string; title: string; updated: string; published?: string; author: FeedActor; categories: { term: string; scheme: string; label?: string }[]; links: { rel: string; type: string; href: string }[]; summary: string; content: string }) {
  lines.push("  <entry>")
  lines.push(`    <id>${xmlEscape(e.id)}</id>`)
  lines.push(`    <title type="text">${xmlEscape(e.title)}</title>`)
  lines.push(`    <updated>${xmlEscape(e.updated)}</updated>`)
  if (e.published) lines.push(`    <published>${xmlEscape(e.published)}</published>`)
  lines.push(`    <author><name>${xmlEscape(e.author.name || "someone unnamed")}</name></author>`)
  for (const c of e.categories) lines.push(`    <category term="${xmlEscape(c.term)}" scheme="${xmlEscape(c.scheme)}"${c.label ? ` label="${xmlEscape(c.label)}"` : ""}/>`)
  for (const l of e.links) lines.push(`    <link rel="${l.rel}" type="${l.type}" href="${xmlEscape(l.href)}"/>`)
  lines.push(`    <summary type="text">${xmlEscape(e.summary)}</summary>`)
  lines.push(`    <content type="text">${xmlEscape(e.content)}</content>`)
  lines.push("  </entry>")
}

/**
 * The Atom rendering of a feed: the newest `limit` events, newest first, each with the same id as in the JSON
 * stream, its words as title and summary (with the act's capacity), and the event's JSON as text content. A walk's
 * record at its current revision is an entry of its own (`<stamp>@r<revision>`) unless an event already carries
 * that id, so a corrected registration appears as a new entry.
 */
export function portalAtom(head: AtomFeedHead, walks: FeedWalk[], options: { base: string; limit?: number; types?: string[] | null }): string {
  const all = portalFeed(walks, { limit: Number.MAX_SAFE_INTEGER, types: options.types ?? null })
  const limit = options.limit ?? 100
  const events = all.events.slice(-limit).reverse()
  const ids = new Set(events.map((e) => e.id))
  const states = all.walks.filter((w) => !ids.has(w.id) && typeMatches("registration.state", options.types ?? null))
  const typeScheme = "miadi-screenwalk:feed/type"
  const actorScheme = "miadi-screenwalk:feed/actor"
  type Item = Parameters<typeof entry>[1]
  const items: Item[] = []
  for (const e of events) {
    items.push({
      id: e.id,
      title: `${e.test ? "[test] " : ""}${e.screenwalk} · ${short(e.summary, 160)}`,
      updated: e.at,
      published: e.at,
      author: e.by,
      categories: [{ term: e.type, scheme: typeScheme }, ...(e.by.kind ? [{ term: e.by.kind, scheme: actorScheme }] : [])],
      links: [
        { rel: "alternate", type: "text/html", href: `${options.base}/screenwalks/${encodeURIComponent(e.screenwalk)}` },
        { rel: "related", type: "application/json", href: subjectHref(options.base, e) },
      ],
      summary: `${e.summary} (${capacityWords(e.capacity)})`,
      content: JSON.stringify(e, null, 2),
    })
  }
  for (const w of states) {
    items.push({
      id: w.id,
      title: `${w.test ? "[test] " : ""}${w.screenwalk} at revision ${w.revision}${w.title ? `: ${w.title}` : ""}`,
      updated: w.updated,
      published: w.registered.at,
      author: w.registered.by,
      categories: [{ term: "registration.state", scheme: typeScheme, label: "the record as it stands" }],
      links: [
        { rel: "alternate", type: "text/html", href: `${options.base}/screenwalks/${encodeURIComponent(w.screenwalk)}` },
        { rel: "related", type: "application/json", href: `${options.base}/api/screenwalks/registrations/${encodeURIComponent(w.screenwalk)}` },
      ],
      summary: `${w.reference} stands at revision ${w.revision}, ${w.status}, in ${w.episode}; ${w.counts.rounds} round(s), ${w.counts.decisions} decision(s), ${w.counts.testimonies} testimony(ies), ${w.counts.amendments} amendment(s), ${w.counts.followup_events} follow-up event(s), ${w.counts.discovery_events} discovery event(s).`,
      content: JSON.stringify(w, null, 2),
    })
  }
  items.sort((a, b) => time(b.updated) - time(a.updated))
  const updated = items.length ? items.reduce((a, b) => (time(b.updated) > time(a) && time(b.updated) !== Number.POSITIVE_INFINITY ? b.updated : a), items[items.length - 1].updated) : head.now
  const lines: string[] = ['<?xml version="1.0" encoding="utf-8"?>', '<feed xmlns="http://www.w3.org/2005/Atom">']
  lines.push(`  <id>${xmlEscape(head.id)}</id>`)
  lines.push(`  <title type="text">${xmlEscape(head.title)}</title>`)
  lines.push(`  <updated>${xmlEscape(updated)}</updated>`)
  lines.push("  <author><name>Miadi Factory</name></author>")
  lines.push('  <generator uri="https://github.com/jgwill/Miadi">Iggy\'s Portal event feed (jgwill/Miadi#1244)</generator>')
  lines.push(`  <link rel="self" type="application/atom+xml" href="${xmlEscape(head.self)}"/>`)
  lines.push(`  <link rel="alternate" type="text/html" href="${xmlEscape(head.page)}"/>`)
  lines.push(`  <link rel="related" type="application/json" href="${xmlEscape(head.events)}"/>`)
  for (const item of items) entry(lines, item)
  lines.push("</feed>")
  return lines.join("\n") + "\n"
}
