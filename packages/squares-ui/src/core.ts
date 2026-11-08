/**
 * Squares: move through an episode's record non-linearly.
 *
 * A square is one unit of the record laid side by side with the others: a
 * thread, or a session that recorded beats. Opening a square shows its beats in
 * date order; a light (a filter) brightens every square it touches without
 * reordering or hiding any. A proposal is someone's grouping of the same beats,
 * kept as a suggestion the author decides on.
 *
 * This module holds the vocabulary and the behaviour as plain functions. It has
 * no framework, no fetch and no filesystem: a host hands it a thread record
 * already parsed, and receives what to draw.
 */

/** A thread's state as a thread record writes it. Any other word is kept as written. */
export type ThreadState = "emerging" | "active" | "resolved" | "deferred" | (string & {})

export interface Thread {
  /** The thread's code in its record, `PT6`. */
  code: string
  title: string
  state?: ThreadState
  /** Where the thread is kept, `miadi-chronicle:120/threads.yaml#PT6`. */
  address?: string
}

export interface Beat {
  /** Unique within the record: `<thread code>|<ref>` when read from a thread record. */
  id: string
  /** The commit, take or record that witnesses the beat. */
  ref: string
  what: string
  /** ISO date or date-time, when the record gives one. */
  date?: string
  /** The session that recorded the beat, when the record names it. */
  session?: string
  /** Every thread the beat belongs to. */
  threads: string[]
}

export interface Session {
  /** The session's name, `ep120-261009-fork-01-plot-threads`. */
  name: string
  /** `trunk`, `branch`, or any role the host gives. */
  role?: string
}

export type SquareKind = "thread" | "session"

export interface Square {
  id: string
  kind: SquareKind
  /** Short label: a thread code, or a session's role. */
  label: string
  title: string
  address?: string
  state?: ThreadState
  role?: string
  /** Beat ids, in date order. */
  beats: string[]
  /** Thread codes the square's beats touch. */
  threads: string[]
  /** True when a card at the desk cites the square's address. */
  cited: boolean
  /** The days its beats were recorded on (`YYYY-MM-DD`), oldest first. */
  days: string[]
}

/** What lights the squares. `all` lights every one. */
export type Light =
  | { by: "all" }
  | { by: "thread"; code: string }
  | { by: "state"; state: ThreadState }
  | { by: "cited" }
  /** Every square holding a beat recorded on this day (`YYYY-MM-DD`): what the Factory's work added that day. */
  | { by: "day"; day: string }

export const LIGHT_ALL: Light = { by: "all" }

export interface Record {
  episodeAddress?: string
  threads: Thread[]
  beats: Beat[]
  sessions: Session[]
}

type Rec = { [key: string]: unknown }
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)
const text = (v: unknown): string | undefined => {
  if (typeof v === "string" && v.trim()) return v.trim()
  if (typeof v === "number" || v instanceof Date) return String(v instanceof Date ? v.toISOString() : v)
  return undefined
}
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter(isRec) : [])

/**
 * Read a parsed thread record (`threads.yaml`): `threads[]` with `code`,
 * `thread` (its title), `state` and `beats[]` of `ref`, `what`, and when present
 * `date` (or `at`) and `session`. A beat listed under two threads with the same
 * ref is one beat belonging to both. Nothing missing is invented: a beat with no
 * date keeps none.
 */
export function readThreadRecord(record: unknown, options: { episodeAddress?: string } = {}): Record {
  const threads: Thread[] = []
  const beats = new Map<string, Beat>()
  const sessions = new Map<string, Session>()
  const root = isRec(record) ? record : {}
  for (const raw of list(root.threads)) {
    const code = text(raw.code)
    if (!code) continue
    const thread: Thread = { code, title: text(raw.thread) ?? text(raw.title) ?? code }
    const state = text(raw.state)
    if (state) thread.state = state
    if (options.episodeAddress) thread.address = `${options.episodeAddress}/threads.yaml#${code}`
    threads.push(thread)
    for (const b of list(raw.beats)) {
      const ref = text(b.ref)
      if (!ref) continue
      const what = text(b.what) ?? ""
      const known = [...beats.values()].find((x) => x.ref === ref && x.what === what)
      if (known) {
        if (!known.threads.includes(code)) known.threads.push(code)
        continue
      }
      const beat: Beat = { id: `${code}|${ref}`, ref, what, threads: [code] }
      const date = text(b.date) ?? text(b.at)
      if (date) beat.date = date
      const session = text(b.session)
      if (session) {
        beat.session = session
        if (!sessions.has(session)) sessions.set(session, { name: session })
      }
      beats.set(beat.id, beat)
    }
  }
  const out: Record = { threads, beats: [...beats.values()], sessions: [...sessions.values()] }
  if (options.episodeAddress) out.episodeAddress = options.episodeAddress
  return out
}

/** Beats in date order; undated beats keep their record order after the dated ones. */
export function inDateOrder(beats: readonly Beat[]): Beat[] {
  return beats
    .map((beat, index) => ({ beat, index }))
    .sort((a, b) => {
      if (a.beat.date && b.beat.date) return a.beat.date.localeCompare(b.beat.date) || a.index - b.index
      if (a.beat.date) return -1
      if (b.beat.date) return 1
      return a.index - b.index
    })
    .map((x) => x.beat)
}

const unique = <T,>(items: T[]) => [...new Set(items)]

/** The day a beat was recorded on, `YYYY-MM-DD`, or undefined when the record gives no date. */
export function dayOf(beat: Beat): string | undefined {
  const m = beat.date ? /^(\d{4}-\d{2}-\d{2})/.exec(beat.date) : null
  return m ? m[1] : undefined
}

const daysOf = (beats: readonly Beat[]) => unique(beats.flatMap((b) => (dayOf(b) ? [dayOf(b)!] : []))).sort()

/** The most recent day any beat in the record was recorded on. */
export function latestDay(record: Record): string | undefined {
  return daysOf(record.beats).at(-1)
}

/** One square per thread, in the record's order. `cited` lists addresses a desk's cards cite. */
export function squaresByThread(record: Record, options: { cited?: Iterable<string> } = {}): Square[] {
  const cited = new Set(options.cited ?? [])
  return record.threads.map((thread) => {
    const beats = inDateOrder(record.beats.filter((b) => b.threads.includes(thread.code)))
    const square: Square = {
      id: `thread:${thread.code}`,
      kind: "thread",
      label: thread.code,
      title: thread.title,
      beats: beats.map((b) => b.id),
      threads: [thread.code],
      cited: thread.address ? cited.has(thread.address) : false,
      days: daysOf(beats),
    }
    if (thread.address) square.address = thread.address
    if (thread.state) square.state = thread.state
    return square
  })
}

/**
 * One square per session, in the order given (else first appearance). Beats
 * with no session gather in one square named by `unsessioned`, or are left
 * out when it is null.
 */
export function squaresBySession(
  record: Record,
  options: { sessions?: readonly Session[]; unsessioned?: string | null } = {},
): Square[] {
  const order = options.sessions?.length ? options.sessions : record.sessions
  const roles = new Map(order.map((s) => [s.name, s.role]))
  const names = unique([...order.map((s) => s.name), ...record.beats.flatMap((b) => (b.session ? [b.session] : []))])
  const squares: Square[] = names.map((name) => {
    const beats = inDateOrder(record.beats.filter((b) => b.session === name))
    const role = roles.get(name)
    const square: Square = {
      id: `session:${name}`,
      kind: "session",
      label: role ?? "session",
      title: name,
      beats: beats.map((b) => b.id),
      threads: unique(beats.flatMap((b) => b.threads)),
      cited: false,
      days: daysOf(beats),
    }
    if (role) square.role = role
    return square
  })
  const loose = record.beats.filter((b) => !b.session)
  const looseName = options.unsessioned === undefined ? "No session named" : options.unsessioned
  if (loose.length && looseName) {
    const beats = inDateOrder(loose)
    squares.push({
      id: "session:",
      kind: "session",
      label: "unnamed",
      title: looseName,
      beats: beats.map((b) => b.id),
      threads: unique(beats.flatMap((b) => b.threads)),
      cited: false,
      days: daysOf(beats),
    })
  }
  return squares.filter((s) => s.beats.length > 0)
}

/** Does the light touch this beat? Only a thread or a day picks beats out within a square. */
export function beatIsLit(beat: Beat, light: Light): boolean {
  if (light.by === "thread") return beat.threads.includes(light.code)
  if (light.by === "day") return dayOf(beat) === light.day
  return true
}

/** Does the light touch this square? A dimmed square stays a square: hosts keep it clickable. */
export function isLit(square: Square, light: Light): boolean {
  switch (light.by) {
    case "all":
      return true
    case "thread":
      return square.threads.includes(light.code)
    case "state":
      return square.state === light.state
    case "cited":
      return square.cited
    case "day":
      return square.days.includes(light.day)
  }
}

export function litCount(squares: readonly Square[], light: Light): number {
  return squares.filter((s) => isLit(s, light)).length
}

export function sameLight(a: Light, b: Light): boolean {
  if (a.by !== b.by) return false
  if (a.by === "thread" && b.by === "thread") return a.code === b.code
  if (a.by === "state" && b.by === "state") return a.state === b.state
  if (a.by === "day" && b.by === "day") return a.day === b.day
  return true
}

export interface LightChoice {
  light: Light
  label: string
}

/**
 * The lights worth offering for these squares: all, the latest day when beats
 * are dated, each state present, each thread, cited when any is.
 */
export function lightsFor(squares: readonly Square[], threads: readonly Thread[]): LightChoice[] {
  const choices: LightChoice[] = [{ light: LIGHT_ALL, label: "All" }]
  const latest = unique(squares.flatMap((s) => s.days)).sort().at(-1)
  if (latest) choices.push({ light: { by: "day", day: latest }, label: `Latest day · ${latest}` })
  const states = unique(squares.flatMap((s) => (s.state ? [s.state] : [])))
  for (const state of states) choices.push({ light: { by: "state", state }, label: state.charAt(0).toUpperCase() + state.slice(1) })
  if (squares.some((s) => s.kind === "session") || states.length === 0) {
    for (const t of threads) choices.push({ light: { by: "thread", code: t.code }, label: `${t.code} · ${t.title}` })
  }
  if (squares.some((s) => s.cited)) choices.push({ light: { by: "cited" }, label: "Cited at the desk" })
  return choices
}

/** The square one step from `id`, wrapping. Walking the strip is offered, never required. */
export function step(squares: readonly Square[], id: string | undefined, by: 1 | -1): Square | undefined {
  if (!squares.length) return undefined
  const at = Math.max(0, squares.findIndex((s) => s.id === id))
  return squares[(at + by + squares.length) % squares.length]
}

/** The beats a square holds, resolved and in date order. */
export function beatsOf(square: Square | undefined, record: Record): Beat[] {
  if (!square) return []
  const byId = new Map(record.beats.map((b) => [b.id, b]))
  return square.beats.flatMap((id) => {
    const beat = byId.get(id)
    return beat ? [beat] : []
  })
}

// ── Perspectives ────────────────────────────────────────────────────────────

/**
 * One reading of a beat from one perspective. `text` null means the one who
 * holds that perspective has not written it: a host shows the gap, never a
 * reading made up on their behalf.
 */
export interface Reading {
  who: string
  register: string
  text: string | null
}

/** The structural reading a record can give by itself: what, threads, date, ref, session. */
export function recordReading(beat: Beat, record: Record, who = "The record"): Reading {
  const titles = new Map(record.threads.map((t) => [t.code, t]))
  const threads = beat.threads
    .map((code) => {
      const t = titles.get(code)
      return t ? `${code}, ${t.title}${t.state ? ` (${t.state})` : ""}` : code
    })
    .join("; ")
  const parts = [`${beat.what}.`, `Thread ${threads}.`]
  const when = beat.date ? ` on ${beat.date}` : ""
  parts.push(`Recorded${when} as ${beat.ref}${beat.session ? `, in ${beat.session}` : ""}.`)
  return { who, register: "structure", text: parts.join(" ") }
}

// ── Proposals ───────────────────────────────────────────────────────────────

export interface ProposedGroup {
  id: string
  name: string
  why: string
}

/** Where each beat sits: beat id → group id. */
export type Placement = { readonly [beatId: string]: string }

export interface Proposal {
  /** Who proposed it, as a reader names them. */
  by: string
  groups: ProposedGroup[]
  placement: Placement
}

export type GroupStatus = "proposed" | "accepted"

export interface GroupView {
  group: ProposedGroup
  beats: Beat[]
  status: GroupStatus
}

/** Move a beat to another group. Returns the new placement and the groups whose acceptance it takes back. */
export function moveBeat(placement: Placement, beatId: string, to: string): { placement: Placement; unsettled: string[] } {
  const from = placement[beatId]
  if (from === to) return { placement, unsettled: [] }
  return { placement: { ...placement, [beatId]: to }, unsettled: unique([from, to].filter((g): g is string => !!g)) }
}

/** The groups with their beats, each marked by whether the author has accepted it. */
export function groupViews(proposal: Proposal, record: Record, accepted: Iterable<string> = []): GroupView[] {
  const yes = new Set(accepted)
  const byId = new Map(record.beats.map((b) => [b.id, b]))
  return proposal.groups.map((group) => ({
    group,
    beats: inDateOrder(
      Object.entries(proposal.placement).flatMap(([id, g]) => {
        const beat = g === group.id ? byId.get(id) : undefined
        return beat ? [beat] : []
      }),
    ),
    status: yes.has(group.id) ? "accepted" : "proposed",
  }))
}
