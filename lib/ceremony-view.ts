/**
 * How a list of ceremony records reads to a person: each held ceremony with
 * its closing beside it, the open ones first, and times and durations in
 * words. Dependency-free so `tests/ceremony-view.test.mjs` can compile it
 * alone, and so it can be lifted into `@medicine-wheel/*` when the wheel's
 * packages carry a presentation layer. jgwill/Miadi#648.
 */

export interface CeremonyRecord {
  id: string
  type: string
  direction: string
  intentions?: string[]
  participants?: string[]
  timestamp: string
  episode_path?: string
  circle_id?: string
  research_context?: string
  /** Set on a closing: the id of the ceremony it closes. */
  closes?: string
  /** The door that opened it, as the wheel keeps it. */
  source?: string
}

export interface HeldCeremony {
  ceremony: CeremonyRecord
  /** The latest closing that names this ceremony, when there is one. */
  closing?: CeremonyRecord
  open: boolean
  /** Opening to closing, in milliseconds. Absent while open. */
  durationMs?: number
}

const time = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN
  return Number.isNaN(t) ? 0 : t
}

/**
 * Fold closings into the ceremonies they close. A closing whose ceremony is
 * not in the list is not shown on its own. Open ceremonies come first, then
 * closed ones; each group is newest first.
 */
export function holdCeremonies(records: readonly CeremonyRecord[]): HeldCeremony[] {
  const closings = new Map<string, CeremonyRecord>()
  for (const r of records) {
    if (r.type !== "closing" || !r.closes) continue
    const seen = closings.get(r.closes)
    if (!seen || time(r.timestamp) > time(seen.timestamp)) closings.set(r.closes, r)
  }
  const held = records
    .filter((r) => r.type !== "closing")
    .map((ceremony): HeldCeremony => {
      const closing = closings.get(ceremony.id)
      if (!closing) return { ceremony, open: true }
      return { ceremony, closing, open: false, durationMs: Math.max(0, time(closing.timestamp) - time(ceremony.timestamp)) }
    })
  return held.sort((a, b) => Number(b.open) - Number(a.open) || time(b.ceremony.timestamp) - time(a.ceremony.timestamp))
}

/** "<1 min", "14 min", "2 h 5 min", "3 days". */
export function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return "<1 min"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    const rest = minutes % 60
    return rest ? `${hours} h ${rest} min` : `${hours} h`
  }
  const days = Math.floor(hours / 24)
  return days === 1 ? "1 day" : `${days} days`
}

export interface WhenOptions {
  now?: Date
  locale?: string
  timeZone?: string
}

/**
 * A short label for when a ceremony was held, as a mail client dates a message:
 * the time for today, "Yesterday", the date within the year, the date with the
 * year before that. `full` carries the whole date and time for a tooltip.
 */
export function formatWhen(iso: string, options: WhenOptions = {}): { label: string; full: string } {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return { label: iso, full: iso }
  const { now = new Date(), locale, timeZone } = options
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
  const dayOf = (d: Date) => day.format(d)
  const full = new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "full", timeStyle: "short" }).format(at)
  if (dayOf(at) === dayOf(now)) return { label: new Intl.DateTimeFormat(locale, { timeZone, hour: "numeric", minute: "2-digit" }).format(at), full }
  if (dayOf(at) === dayOf(new Date(now.getTime() - 86_400_000))) return { label: "Yesterday", full }
  const sameYear = dayOf(at).slice(0, 4) === dayOf(now).slice(0, 4)
  return { label: new Intl.DateTimeFormat(locale, { timeZone, month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }).format(at), full }
}

const TYPE_LABELS: Record<string, string> = {
  talking_circle: "Talking circle",
  opening: "Opening",
  closing: "Closing",
  smudging: "Smudging",
  spirit_feeding: "Spirit feeding",
}

export function ceremonyTypeLabel(type: string): string {
  return TYPE_LABELS[type] ?? type.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())
}

/** The episode number in an episode directory name, e.g. "349". */
export function episodeNumber(path: string | undefined): string | undefined {
  return path?.match(/-episode-(\d+)-/)?.[1]
}

/** What the list knows around a ceremony: its episode's title, its circle's name. */
export interface CeremonyContext {
  episode?: { number?: number; title?: string }
  circle?: { name: string }
}

export interface CeremonyHeadline {
  /** What the ceremony is about, in the words nearest to it. */
  title: string
  /** Where the title came from; `type` means nothing better was known. */
  source: "intention" | "research_context" | "episode" | "circle" | "type"
  /** "Episode 349 · Title", when the ceremony is bound to an episode. */
  episode?: string
}

/**
 * The line a ceremony card leads with. A ceremony's own intention says most;
 * then its research context; then the episode it serves; then the circle it
 * was held in; the type ("Talking circle") only when nothing else is known.
 */
export function ceremonyHeadline(ceremony: CeremonyRecord, context: CeremonyContext = {}): CeremonyHeadline {
  const n = context.episode?.number ?? episodeNumber(ceremony.episode_path)
  const epTitle = context.episode?.title?.trim()
  const episode = ceremony.episode_path
    ? [n !== undefined ? `Episode ${n}` : ceremony.episode_path, epTitle].filter(Boolean).join(" · ")
    : undefined
  const intention = ceremony.intentions?.map((s) => s.trim()).find(Boolean)
  if (intention) return { title: intention, source: "intention", episode }
  const research = ceremony.research_context?.trim()
  if (research) return { title: research, source: "research_context", episode }
  if (epTitle) return { title: epTitle, source: "episode", episode }
  const circle = context.circle?.name.trim()
  const type = ceremonyTypeLabel(ceremony.type)
  if (circle) return { title: `${type} in ${circle}`, source: "circle", episode }
  return { title: type, source: "type", episode }
}

/**
 * What a list response carries beside its ceremonies (`GET /api/ceremony/list`,
 * `GET /api/circles/[id]`): each bound episode's number and title, each
 * circle's name, and each participant's name, keyed by `episode_path`,
 * `circle_id` and person id.
 */
export interface CeremonyListContext {
  episodes: Record<string, NonNullable<CeremonyContext["episode"]>>
  circles: Record<string, NonNullable<CeremonyContext["circle"]>>
  people: Record<string, { name: string }>
}

export const EMPTY_LIST_CONTEXT: CeremonyListContext = { episodes: {}, circles: {}, people: {} }

/**
 * A participant as a person reads them: their name when the list knows it.
 * A wheel id nobody could name reads as "someone", never as the id; a
 * participant logged by hand as free text is already a name.
 */
export function participantName(id: string, list: CeremonyListContext | undefined): string {
  const name = list?.people[id]?.name?.trim()
  if (name) return name
  return /^(node|system):/.test(id) ? "someone" : id
}

/** The part of a list context that speaks about one ceremony. */
export function contextFor(ceremony: CeremonyRecord, list: CeremonyListContext | undefined): CeremonyContext {
  if (!list) return {}
  return {
    episode: ceremony.episode_path ? list.episodes[ceremony.episode_path] : undefined,
    circle: ceremony.circle_id ? list.circles[ceremony.circle_id] : undefined,
  }
}

/** Read a list context from an API answer, tolerating its absence. */
export function readListContext(data: unknown): CeremonyListContext {
  const c = (data as { context?: Partial<CeremonyListContext> } | null)?.context
  return {
    episodes: c?.episodes && typeof c.episodes === "object" ? c.episodes : {},
    circles: c?.circles && typeof c.circles === "object" ? c.circles : {},
    people: c?.people && typeof c.people === "object" ? c.people : {},
  }
}
