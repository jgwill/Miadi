/**
 * Talking circles from the terminal (jgwill/Miadi#706, P3).
 *
 * The browser takes part in a circle the way the web pages do
 * (`app/circles/[id]/page.tsx`, `app/ceremony/[id]/page.tsx`), through the
 * same routes and nothing else:
 *
 * - `GET /api/circles` and `GET /api/circles/{id}`: the circles, and one circle
 *   with its members and the ceremonies it held.
 * - `GET /api/chronicle/episodes/{ref}/wheel`: the ceremonies held in an
 *   episode, as this reader may see them.
 * - `GET /api/ceremony/{id}`: one ceremony whole, its turns and diary, and
 *   `can`, what the routes would accept from this reader.
 * - `POST …/turns`, `…/turns/{beat}/witness`, `…/diary`, `…/close`, and
 *   `POST /api/circles/{id}/ceremonies`: speaking, witnessing, the diary,
 *   closing, and opening a ceremony.
 *
 * Each of these is a person's act. The routes refuse the writer token
 * ("Sign in as a person to speak"), so every write here goes as
 * `MIADI_PERSON_TOKEN` and nothing else (`MiadiApi.postAsPerson`). The browser
 * offers an act only where `can` says the route would take it.
 *
 * A turn is a person's words. It is shown inside its ceremony to a reader the
 * app lets read that ceremony, as the ceremony page shows it, and never on a
 * card or in a list (jgwill/Miadi#680, D3).
 */

import { wrapSegments } from "./model.js"
import { ApiError, type MiadiApi } from "./api.js"
import { clean, cleanLine } from "./text.js"

export const DIRECTIONS = ["east", "south", "west", "north"] as const

/** What `POST /api/circles/{id}/ceremonies` opens. A closing is made by closing a ceremony. */
export const CEREMONY_TYPES = ["talking_circle", "opening", "smudging", "spirit_feeding"] as const

/** The diary's phases and kinds, as the ceremony page offers them. */
export const DIARY_PHASES = ["miigwechiwendam", "nindokendaan", "ningwaab", "nindoodam", "migwech"] as const
export const PHASE_LABELS: Record<string, string> = {
  miigwechiwendam: "Miigwechiwendam · sacred space",
  nindokendaan: "Nindokendaan · gathering",
  ningwaab: "Ningwaab · integration",
  nindoodam: "Nindoodam · creative expression",
  migwech: "Migwech · closing",
}
export const ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"] as const

/** `talking_circle` as people say it. */
export const typeLabel = (type: string | undefined) => cleanLine((type ?? "ceremony").replace(/_/g, " "))

// ---------------------------------------------------------------------------
// Records, as the routes answer them (measured on :3335, 2026-10-03)
// ---------------------------------------------------------------------------

export interface CeremonyRecord {
  id: string
  type: string
  direction?: string
  intentions?: string[]
  timestamp?: string
  circle_id?: string
  episode_path?: string
  episode_number?: number
  /** On a closing: the ceremony it closes. */
  closes?: string
  participants?: string[]
}

export interface HeldCeremony {
  ceremony: CeremonyRecord
  open: boolean
  /** The latest closing that names it. */
  closing?: CeremonyRecord
}

const time = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isNaN(t) ? 0 : t
}

/**
 * Fold closings into the ceremonies they close: open ones first, then closed,
 * each newest first. The same fold as the web's `holdCeremonies`
 * (`lib/ceremony-view.ts`); a closing whose ceremony is not listed is not shown.
 */
export function holdCeremonies(records: readonly CeremonyRecord[]): HeldCeremony[] {
  const closings = new Map<string, CeremonyRecord>()
  for (const record of records) {
    if (record.type !== "closing" || !record.closes) continue
    const seen = closings.get(record.closes)
    if (!seen || time(record.timestamp) > time(seen.timestamp)) closings.set(record.closes, record)
  }
  return records
    .filter((record) => record.type !== "closing")
    .map((ceremony): HeldCeremony => {
      const closing = closings.get(ceremony.id)
      return closing ? { ceremony, open: false, closing } : { ceremony, open: true }
    })
    .sort((a, b) => Number(b.open) - Number(a.open) || time(b.ceremony.timestamp) - time(a.ceremony.timestamp))
}

/** The words a ceremony goes by in a list: its first intention, else its kind. */
export function ceremonyHeadline(ceremony: CeremonyRecord): string {
  const intention = (ceremony.intentions ?? []).map((line) => cleanLine(line).replace(/\s+/g, " ").trim()).find(Boolean)
  return intention ?? typeLabel(ceremony.type)
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** When, as a mail client dates a message: the time today, the day this year, the date before. */
export function whenOf(iso: string | undefined, now: Date = new Date()): string {
  const t = iso ? new Date(iso) : null
  if (!t || Number.isNaN(t.getTime())) return ""
  const hm = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`
  const day = `${MONTHS[t.getMonth()]} ${t.getDate()}`
  if (t.toDateString() === now.toDateString()) return hm
  if (t.getFullYear() === now.getFullYear()) return `${day} ${hm}`
  return `${day}, ${t.getFullYear()}`
}

// ---------------------------------------------------------------------------
// Circles
// ---------------------------------------------------------------------------

export interface CircleRow {
  id: string
  name: string
  intention?: string
  direction?: string
  type?: string
  active: boolean
  /** The reader sits in it. */
  member: boolean
  facilitator?: string
  /** The episode it was opened for. */
  episode?: string
  /** It was opened for, or held a ceremony in, the episode in focus. */
  forEpisode: boolean
}

export interface CirclesIndex {
  /** The episode in focus, as the wheel names it. */
  episode?: { path: string; number?: number; title?: string }
  /** The ceremonies held in that episode which this reader may read. */
  held: HeldCeremony[]
  /** The circles this reader sees: the episode's first, then theirs, then the others. */
  circles: CircleRow[]
}

interface CircleAnswer {
  id: string
  name: string
  intention?: string
  direction?: string
  circle_type?: string
  active?: boolean
  member?: boolean
  facilitator_name?: string
  episode_path?: string
}

const circleRow = (circle: CircleAnswer, forEpisode = false): CircleRow => ({
  id: circle.id,
  name: cleanLine(circle.name),
  intention: circle.intention ? cleanLine(circle.intention).replace(/\s+/g, " ").trim() : undefined,
  direction: circle.direction,
  type: circle.circle_type,
  active: circle.active !== false,
  member: circle.member === true,
  facilitator: circle.facilitator_name ? cleanLine(circle.facilitator_name) : undefined,
  episode: circle.episode_path,
  forEpisode,
})

/** The circles this reader sees and, when an episode is in focus, what it held. */
export async function loadCircles(api: MiadiApi, episodePath?: string): Promise<CirclesIndex> {
  const [list, wheel] = await Promise.all([
    api.get<{ circles?: CircleAnswer[] }>("/api/circles"),
    episodePath
      ? api
          .get<{
            episode?: { path: string; number?: number; title?: string }
            ceremonies?: CeremonyRecord[]
            circles?: Array<{ id: string }>
          }>(`/api/chronicle/episodes/${encodeURIComponent(episodePath)}/wheel`)
          .catch((error: unknown) => {
            // A community episode answers 404 to a reader it is hidden from: then it held nothing for them.
            if (error instanceof ApiError && error.status === 404) return null
            throw error
          })
      : Promise.resolve(null),
  ])
  const forEpisode = new Set((wheel?.circles ?? []).map((circle) => circle.id))
  const circles = (list.circles ?? []).map((circle) => circleRow(circle, forEpisode.has(circle.id)))
  const rank = (row: CircleRow) => (row.forEpisode ? 0 : row.member ? 1 : 2)
  return {
    episode: wheel?.episode ? { ...wheel.episode, title: wheel.episode.title ? cleanLine(wheel.episode.title) : undefined } : undefined,
    held: holdCeremonies(wheel?.ceremonies ?? []),
    // A stable sort keeps the app's order (newest circle first) inside each group.
    circles: circles.map((row, index) => ({ row, index })).sort((a, b) => rank(a.row) - rank(b.row) || a.index - b.index).map(({ row }) => row),
  }
}

export type CircleEntry =
  | { kind: "heading"; text: string }
  | { kind: "ceremony"; held: HeldCeremony }
  | { kind: "circle"; circle: CircleRow }

/** The circles overlay as rows: the episode's ceremonies, then the circles, each group under a heading. */
export function circleEntries(index: CirclesIndex): CircleEntry[] {
  const entries: CircleEntry[] = []
  if (index.episode) {
    const label = index.episode.number !== undefined ? `ep ${index.episode.number}` : index.episode.path
    entries.push({ kind: "heading", text: index.held.length ? `Held in ${label}` : `No ceremony held in ${label} that you may read` })
    for (const held of index.held) entries.push({ kind: "ceremony", held })
  }
  const groups: Array<[string, CircleRow[]]> = [
    [index.episode ? "Gathered for this episode" : "", index.circles.filter((c) => c.forEpisode)],
    ["Your circles", index.circles.filter((c) => !c.forEpisode && c.member)],
    ["Other circles", index.circles.filter((c) => !c.forEpisode && !c.member)],
  ]
  for (const [heading, rows] of groups) {
    if (rows.length === 0) continue
    entries.push({ kind: "heading", text: heading })
    for (const circle of rows) entries.push({ kind: "circle", circle })
  }
  return entries
}

export interface CircleView {
  circle: CircleRow
  members: Array<{ name: string; role: string }>
  /** The reader's seat, when they sit here. */
  seat?: string
  can: { open_ceremony: boolean; invite: boolean; manage: boolean }
  held: HeldCeremony[]
  /** Episode numbers and titles for the ceremonies' rows. */
  episodes: Record<string, { number?: number; title?: string }>
}

export async function readCircle(api: MiadiApi, id: string): Promise<CircleView> {
  const view = await api.get<{
    circle: CircleAnswer
    members?: Array<{ role?: string; person_id?: string; person?: { name?: string } | null }>
    me?: { role?: string } | null
    can?: { open_ceremony?: boolean; invite?: boolean; manage?: boolean }
    ceremonies?: CeremonyRecord[]
    context?: { episodes?: Record<string, { number?: number; title?: string }> }
  }>(`/api/circles/${encodeURIComponent(id)}`)
  return {
    circle: circleRow({ ...view.circle, member: Boolean(view.me) }),
    members: (view.members ?? []).map((member) => ({ name: cleanLine(member.person?.name ?? member.person_id ?? "someone"), role: cleanLine(member.role ?? "member") })),
    seat: view.me?.role ? cleanLine(view.me.role) : undefined,
    can: { open_ceremony: view.can?.open_ceremony === true, invite: view.can?.invite === true, manage: view.can?.manage === true },
    held: holdCeremonies(view.ceremonies ?? []),
    episodes: view.context?.episodes ?? {},
  }
}

// ---------------------------------------------------------------------------
// One ceremony
// ---------------------------------------------------------------------------

export interface Turn {
  id: string
  speaker?: string
  speakerName: string
  title?: string
  said: string
  timestamp?: string
  witnesses: string[]
  witnessNames: string[]
  /** A facilitator of the circle witnessed it. */
  facilitatorWitnessed: boolean
}

export interface DiaryEntry {
  id: string
  who: string
  phase: string
  kind: string
  content: string
  timestamp?: string
}

export interface CeremonyView {
  id: string
  type: string
  direction?: string
  intentions: string[]
  timestamp?: string
  episode?: { path: string; number?: number }
  subject?: { name: string; url?: string }
  circle?: { id: string; name: string; members: Array<{ name: string; role: string }> }
  present: string[]
  turns: Turn[]
  diary: DiaryEntry[]
  closing?: { learnings: string[]; timestamp?: string }
  closed: boolean
  me?: { id: string; name: string; member: boolean; facilitator: boolean }
  /** What the routes would take from this reader now, as the app says. */
  can: { speak: boolean; witness: boolean; diary: boolean; close: boolean }
}

export async function readCeremony(api: MiadiApi, id: string): Promise<CeremonyView> {
  const view = await api.get<{
    ceremony: CeremonyRecord & { participants?: string[] }
    episode?: { episode_path: string; episode_number?: number } | null
    subject?: { name?: string; url?: string } | null
    circle?: { id: string; name: string; members?: Array<{ name?: string; role?: string; person_id?: string }> } | null
    turns?: Array<{
      id: string
      title?: string
      prose?: string
      description?: string
      timestamp?: string
      speaker?: string
      speaker_name?: string
      witnesses?: string[]
      witness_names?: string[]
      facilitator_witnessed?: boolean
    }>
    diary?: Array<{ id: string; participant?: string; phase?: string; entryType?: string; content?: string; timestamp?: string; metadata?: { participant_name?: string } }>
    closing?: { intentions?: string[]; timestamp?: string } | null
    closed?: boolean
    names?: Record<string, string>
    me?: { id: string; name: string; member?: boolean; facilitator?: boolean } | null
    can?: { speak?: boolean; witness?: boolean; diary?: boolean; close?: boolean }
  }>(`/api/ceremony/${encodeURIComponent(id)}`)
  const names = view.names ?? {}
  const name = (pid: string) => cleanLine(names[pid] ?? pid)
  const closed = Boolean(view.closed)
  return {
    // A reference may name a ceremony by the start of its id: every write goes under the whole one.
    id: view.ceremony.id,
    type: view.ceremony.type,
    direction: view.ceremony.direction,
    intentions: (view.ceremony.intentions ?? []).map((line) => clean(line).trim()).filter(Boolean),
    timestamp: view.ceremony.timestamp,
    episode: view.episode ? { path: view.episode.episode_path, number: view.episode.episode_number } : undefined,
    subject: view.subject?.name ? { name: cleanLine(view.subject.name), url: view.subject.url } : undefined,
    circle: view.circle
      ? {
          id: view.circle.id,
          name: cleanLine(view.circle.name),
          members: (view.circle.members ?? []).map((m) => ({ name: cleanLine(m.name ?? m.person_id ?? "someone"), role: cleanLine(m.role ?? "member") })),
        }
      : undefined,
    present: (view.ceremony.participants ?? []).map(name),
    turns: (view.turns ?? []).map((turn) => ({
      id: turn.id,
      speaker: turn.speaker,
      speakerName: cleanLine(turn.speaker_name ?? turn.speaker ?? "someone"),
      title: turn.title ? cleanLine(turn.title) : undefined,
      said: clean(turn.prose ?? turn.description ?? ""),
      timestamp: turn.timestamp,
      witnesses: turn.witnesses ?? [],
      witnessNames: (turn.witness_names ?? (turn.witnesses ?? []).map(name)).map((w) => cleanLine(w)),
      facilitatorWitnessed: turn.facilitator_witnessed === true,
    })),
    diary: (view.diary ?? []).map((entry) => ({
      id: entry.id,
      who: cleanLine(entry.metadata?.participant_name ?? (entry.participant ? name(entry.participant) : "someone")),
      phase: cleanLine(entry.phase ?? ""),
      kind: cleanLine(entry.entryType ?? ""),
      content: clean(entry.content ?? ""),
      timestamp: entry.timestamp,
    })),
    closing: view.closing ? { learnings: (view.closing.intentions ?? []).map((line) => clean(line).trim()).filter(Boolean), timestamp: view.closing.timestamp } : undefined,
    closed,
    me: view.me
      ? { id: view.me.id, name: cleanLine(view.me.name), member: view.me.member === true, facilitator: view.me.facilitator === true }
      : undefined,
    can: {
      speak: view.can?.speak === true && !closed,
      witness: view.can?.witness === true && !closed,
      diary: view.can?.diary === true,
      close: view.can?.close === true && !closed,
    },
  }
}

/** Whether this reader may witness this turn now, as the ceremony page decides: not their own, not twice, not once closed. */
export function mayWitness(view: CeremonyView, turn: Turn): boolean {
  return view.can.witness && Boolean(view.me) && turn.speaker !== view.me!.id && !turn.witnesses.includes(view.me!.id)
}

/** Learnings as typed or pasted: one per line, or separated by ` | `. */
export function splitLearnings(text: string): string[] {
  return text
    .split(/\n| \| /)
    .map((line) => line.trim())
    .filter(Boolean)
}

// ---------------------------------------------------------------------------
// The person's acts
// ---------------------------------------------------------------------------

const ceremonyPath = (id: string) => `/api/ceremony/${encodeURIComponent(id)}`

export function speak(api: MiadiApi, id: string, said: string): Promise<{ turn?: { id: string } }> {
  return api.postAsPerson(`${ceremonyPath(id)}/turns`, { said })
}

export function witness(api: MiadiApi, id: string, turnId: string): Promise<{ turn?: { id: string } }> {
  return api.postAsPerson(`${ceremonyPath(id)}/turns/${encodeURIComponent(turnId)}/witness`, {})
}

export function writeDiary(api: MiadiApi, id: string, entry: { phase: string; entryType: string; content: string }): Promise<{ entry?: { id: string } }> {
  return api.postAsPerson(`${ceremonyPath(id)}/diary`, entry)
}

export function closeCeremony(api: MiadiApi, id: string, learnings: string[]): Promise<{ closing?: { id: string }; already?: boolean }> {
  return api.postAsPerson(`${ceremonyPath(id)}/close`, { learnings })
}

export function openCeremony(
  api: MiadiApi,
  circleId: string,
  input: { type: string; direction: string; intention: string; episode_path?: string },
): Promise<{ ceremony: CeremonyRecord }> {
  return api.postAsPerson(`/api/circles/${encodeURIComponent(circleId)}/ceremonies`, input)
}

// ---------------------------------------------------------------------------
// A ceremony as screen lines
// ---------------------------------------------------------------------------

export type Tone = "mark" | "name" | "meta" | "text" | "title" | "witness"

export interface CeremonyLine {
  parts: Array<{ text: string; tone: Tone }>
  /** The turn or diary entry this line belongs to. */
  item?: number
}

export interface CeremonyScreen {
  lines: CeremonyLine[]
  /** The first line of each item. */
  starts: number[]
  /** The line after each item's last. */
  ends: number[]
}

function wrapped(text: string, width: number, indent: string, tone: Tone, item?: number): CeremonyLine[] {
  const lines: CeremonyLine[] = []
  for (const paragraph of text.split("\n")) {
    for (const segments of wrapSegments([{ text: paragraph, style: "text" }], Math.max(8, width - indent.length))) {
      lines.push({ parts: [{ text: indent + segments.map((s) => s.text).join(""), tone }], item })
    }
  }
  return lines
}

/** The turns (with their witnesses and the closing), or the diary, as lines no wider than `width`. */
export function ceremonyLines(view: CeremonyView, tab: "turns" | "diary", width: number, now: Date = new Date()): CeremonyScreen {
  const lines: CeremonyLine[] = []
  const starts: number[] = []
  const ends: number[] = []
  const item = (index: number, head: CeremonyLine["parts"], body: CeremonyLine[]) => {
    if (index > 0) lines.push({ parts: [{ text: " ", tone: "text" }] })
    starts.push(lines.length)
    lines.push({ parts: head, item: index }, ...body)
    ends.push(lines.length)
  }
  if (tab === "turns") {
    if (view.turns.length === 0) lines.push({ parts: [{ text: "No one has spoken yet.", tone: "meta" }] })
    view.turns.forEach((turn, index) => {
      const body = turn.title && turn.title !== `${turn.speakerName} speaks` ? wrapped(turn.title, width, "  ", "title", index) : []
      body.push(...wrapped(turn.said, width, "  ", "text", index))
      if (turn.witnessNames.length) {
        const by = `witnessed by ${turn.witnessNames.join(", ")}${turn.facilitatorWitnessed ? " · a facilitator" : ""}`
        body.push(...wrapped(by, width, "  ", "witness", index))
      }
      item(index, [{ text: `${index + 1} `, tone: "mark" }, { text: turn.speakerName, tone: "name" }, { text: ` · ${whenOf(turn.timestamp, now)}`, tone: "meta" }], body)
    })
    if (view.closing) {
      lines.push({ parts: [{ text: " ", tone: "text" }] })
      lines.push({ parts: [{ text: `Closed ${whenOf(view.closing.timestamp, now)}`, tone: "name" }] })
      for (const learning of view.closing.learnings) lines.push(...wrapped(`· ${learning}`, width, "  ", "text"))
    }
  } else {
    if (view.diary.length === 0) lines.push({ parts: [{ text: "The diary is empty.", tone: "meta" }] })
    view.diary.forEach((entry, index) => {
      item(
        index,
        [{ text: entry.who, tone: "name" }, { text: ` · ${entry.phase} · ${entry.kind} · ${whenOf(entry.timestamp, now)}`, tone: "meta" }],
        wrapped(entry.content, width, "  ", "text", index),
      )
    })
  }
  return { lines, starts, ends }
}

/** The scroll that keeps item `selected` in a window of `room` lines, starting from `scroll`. */
export function scrollTo(screen: CeremonyScreen, selected: number, scroll: number, room: number): number {
  const start = screen.starts[selected]
  if (start === undefined) return 0
  const end = screen.ends[selected] ?? start + 1
  const max = Math.max(0, screen.lines.length - room)
  if (start < scroll) return Math.min(start, max)
  // An item taller than the window shows from its first line.
  if (end > scroll + room) return Math.min(max, end - start > room ? start : end - room)
  return Math.min(scroll, max)
}
