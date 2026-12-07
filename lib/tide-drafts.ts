/**
 * What /tide shows of a draft being prepared (jgwill/Miadi#691, Episode 548 S2).
 *
 * The readers are Episode 548's (pre-session-draft-audience.md). The author (W1)
 * may see everything except the words: pane, full session id, the state's reason
 * and every label. An observer (W3) sees state, team, target session, a short
 * session id, the version and when it changed, and only the labels its reach
 * opens (F4): episodes, reviews, foundations, packages and capabilities (a
 * capability's page answers any reader, Episode 568), and a ceremony or a circle
 * only when the observer is seated there. Paths, repositories and issues stay with
 * the author, because this app cannot tell a private repository from a public one.
 *
 * A ready draft (ironsilk ≥ 0.9.61, Episode 548 R1) carries its moment and window
 * for both readers: when a session will start is what an observer is there to learn.
 *
 * A projection is built field by field from the keys named here, so a `text` key
 * (or any key a later runtime adds) never reaches the client. React-free and
 * import-free, so it is tested directly: tests/tide-drafts.test.mjs.
 */

export type DraftReach = "author" | "observer"

/**
 * Who reads drafts being prepared, and who decides on them: a set of people in the
 * community, by permission, not only the author (Guillaume, 2026-10-31). Admins hold
 * both through their role; anyone else is given them in /admin.
 */
export const DRAFTS_READ_PERMISSION = "tide_drafts_read"
export const DRAFTS_WRITE_PERMISSION = "tide_drafts_write"
/** Run a draft now: admins through their role, anyone else given it in /admin. */
export const DRAFTS_RUN_PERMISSION = "tide_drafts_run"

/** What the gate knows about a caller of /api/tide/drafts. */
export interface DraftCaller {
  /** A named Miadi person: whether their role writes, and the two draft permissions. */
  person?: { writes: boolean; readsDrafts: boolean; decidesDrafts: boolean }
  /** No person named, but the write gate admits the request (the writer token, loopback). */
  writerWithoutPerson?: boolean
}

/**
 * The reach a caller reads drafts with, or null when they may not read them.
 * A named person decides (W1's detail) with `tide_drafts_write` or a role that
 * writes, as what episodes hold is managed (lib/chronicle-holdings.ts): the
 * permission admits them below the write tier. With `tide_drafts_read` they read
 * as an observer (W3), and with neither they read nothing. A request naming
 * nobody keeps the API gate's answer.
 */
export function reachOf(caller: DraftCaller): DraftReach | null {
  const p = caller.person
  if (p) {
    if (p.decidesDrafts || p.writes) return "author"
    return p.readsDrafts ? "observer" : null
  }
  return caller.writerWithoutPerson ? "author" : "observer"
}

/** Label kinds as `tide drafts list --json` names them. */
export interface DraftLabels {
  paths?: string[]
  packages?: string[]
  repositories?: string[]
  addresses?: string[]
  issues?: string[]
  /** `miadi-capability://…`: what the draft's paths and packages name in each repository's capability map (jgwill/Miadi#1023). */
  capabilities?: string[]
  team?: string
}

/** One draft as the client receives it. Absent fields are the ones its reach does not carry. */
export interface DraftCard {
  id: string
  state: string
  kind: string
  team: string | null
  target_session: string | null
  /** The first 8 characters of the session id the draft started, or null. */
  session_short: string | null
  labels: DraftLabels
  version: number
  /** A ready draft's moment, ISO UTC; null when a scheduler judges it, or when not ready. */
  send_at: string | null
  /** `judged` when a scheduler seat chooses the moment. */
  scheduler: string | null
  /** How late after its moment a ready draft may still go, in seconds. Null unless ready. */
  window_seconds: number | null
  opened_at: string | null
  changed_at: string | null
  /** What tide completes before Enter, as labels (`a single quote closed`); empty when the line is complete. */
  completion: string[]
  /** Author only: the tmux pane that holds the draft, `<session>:<window>.<pane>`. */
  pane?: string
  /** Author only: the whole session id. */
  session_id?: string | null
  /** Author only: why the draft is in its state (`out of view`). */
  reason?: string | null
  /** When its line ran, ISO UTC; null until it was sent (ironsilk ≥ 0.9.83). */
  sent_at: string | null
  /** When tide found the agent of the session it started, ISO UTC; null until it started. */
  started_at: string | null
  /**
   * The tmux session the draft became: where tide found its agent (ironsilk ≥ 0.9.83), else
   * the session it names, once it started and that name holds no `$(…)`. Null before.
   */
  started_session: string | null
}

/** Address schemes an observer may open without a seat. */
const OPEN_SCHEMES = ["miadi-chronicle:", "miadi-review:", "miadi-foundation:"]
/** Address schemes that need a seat: the observer keeps one only when it is in `openable`. */
const SEATED_SCHEMES = ["miadi-ceremony:", "miadi-circle:"]

/** A capability address, as tide labels it and /capabilities opens it. */
const CAPABILITY = /^miadi-capability:\/\/[\w.@-]+(?:\/[\w.@-]+)+$/

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null)
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []

/** The ceremony and circle addresses of these drafts, which the route checks against the observer's seats. */
export function seatedAddresses(raws: readonly unknown[]): string[] {
  const found = new Set<string>()
  for (const raw of raws) {
    const labels = (raw as { labels?: { addresses?: unknown } } | null)?.labels
    for (const address of strings(labels?.addresses)) {
      if (SEATED_SCHEMES.some((s) => address.startsWith(s))) found.add(address)
    }
  }
  return [...found]
}

/** `miadi-ceremony://<uuid>` → `{ kind: "ceremony", id }`, `miadi-circle://circle:…` → `{ kind: "circle", id }`. */
export function seatedTarget(address: string): { kind: "ceremony" | "circle"; id: string } | null {
  const m = /^miadi-(ceremony|circle):(?:\/\/)?([^\s/?#]+)$/.exec(address.trim())
  return m ? { kind: m[1] as "ceremony" | "circle", id: m[2] } : null
}

function labelsFor(raw: unknown, reach: DraftReach, openable: ReadonlySet<string>): DraftLabels {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const out: DraftLabels = {}
  const team = str(src.team)
  if (team) out.team = team
  const packages = strings(src.packages)
  if (packages.length) out.packages = packages
  const addresses = strings(src.addresses).filter(
    (a) =>
      reach === "author" ||
      OPEN_SCHEMES.some((s) => a.startsWith(s)) ||
      (SEATED_SCHEMES.some((s) => a.startsWith(s)) && openable.has(a)),
  )
  if (addresses.length) out.addresses = addresses
  const capabilities = strings(src.capabilities).filter((a) => CAPABILITY.test(a))
  if (capabilities.length) out.capabilities = capabilities
  if (reach === "author") {
    for (const kind of ["issues", "repositories", "paths"] as const) {
      const values = strings(src[kind])
      if (values.length) out[kind] = values
    }
  }
  return out
}

/** A tmux session name the cockpit can open: no `$(…)` left to run in it. */
const TMUX_SESSION = /^[A-Za-z0-9_][A-Za-z0-9_+~.-]{0,199}$/

function startedSession(d: Record<string, unknown>): string | null {
  if (str(d.state) !== "started") return null
  const named = str(d.started_session) ?? str(d.target_session)
  return named && TMUX_SESSION.test(named) ? named : null
}

/**
 * One draft for one reader. `openable` holds the ceremony and circle addresses an
 * observer is seated in; the author's projection ignores it. Null for a row with no id.
 */
export function projectDraft(raw: unknown, reach: DraftReach, openable: ReadonlySet<string> = new Set()): DraftCard | null {
  if (!raw || typeof raw !== "object") return null
  const d = raw as Record<string, unknown>
  const id = str(d.id)
  if (!id || !/^[0-9a-f]{4,64}$/.test(id)) return null
  const sessionId = str(d.session_id)
  const card: DraftCard = {
    id,
    state: str(d.state) ?? "unknown",
    kind: str(d.kind) ?? "unknown",
    team: str(d.team),
    target_session: str(d.target_session),
    session_short: sessionId ? sessionId.slice(0, 8) : null,
    labels: labelsFor(d.labels, reach, openable),
    version: typeof d.version === "number" && Number.isFinite(d.version) ? d.version : 0,
    send_at: str(d.send_at),
    scheduler: str(d.scheduler),
    window_seconds: typeof d.window_seconds === "number" && Number.isFinite(d.window_seconds) ? d.window_seconds : null,
    opened_at: str(d.opened_at),
    changed_at: str(d.changed_at),
    completion: Array.isArray(d.completion) ? d.completion.filter((c): c is string => typeof c === "string" && c.length <= 80) : [],
    sent_at: str(d.sent_at),
    // Before ironsilk 0.9.83 a started draft carries no started_at: it closed when it started.
    started_at: str(d.started_at) ?? (str(d.state) === "started" ? str(d.closed_at) : null),
    started_session: startedSession(d),
  }
  if (reach === "author") {
    card.pane = str(d.pane) ?? ""
    card.session_id = sessionId
    card.reason = str(d.reason)
  }
  return card
}

export interface DraftListing {
  drafts: DraftCard[]
  reach: DraftReach
  /** Whether shell drafts are in `drafts`. Only the author's listing carries them. */
  shell: boolean
  /** Author only: how many open shell drafts tide holds, for the toggle. */
  shell_count?: number
  /**
   * The mctgo drafts that became a session in the last day (`tide.draft.started`), the
   * newest first: the way from a sent draft to the session it started (jgwill/Miadi#1080).
   * Apart from `drafts`, which holds the ones still being prepared.
   */
  became: DraftCard[]
  /**
   * The mctgo drafts that became a session before that day and that tide still keeps (a week).
   * The Drafts tab does not list them. They are here so the session a draft was written in and
   * the session it became keep leading to each other for as long as tide knows both.
   */
  earlier: DraftCard[]
}

/** The states tide keeps a draft open in (pane_drafts.py OPEN_STATES). */
export const OPEN_DRAFT_STATES: ReadonlySet<string> = new Set(["typing", "parked", "restored", "restoring", "ready", "launching"])
/** How long a draft that became a session stays in the listing's `became`. */
export const BECAME_KEEP_MS = 24 * 3600 * 1000

/**
 * The listing for one reader: mctgo drafts, and the shell ones when the author
 * asked for them. Most recently changed first. `raws` may hold closed drafts
 * (`tide drafts list --all`): only the open ones are listed as drafts, and the
 * mctgo ones started within `BECAME_KEEP_MS` of `now` as `became`.
 */
export function projectDrafts(
  raws: readonly unknown[],
  options: { reach: DraftReach; shell?: boolean; openable?: ReadonlySet<string>; now?: number },
): DraftListing {
  const { reach } = options
  const now = options.now ?? Date.now()
  const shell = reach === "author" && options.shell === true
  const kindOf = (raw: unknown) => (raw as { kind?: unknown } | null)?.kind
  // A row without a state is read as open, as the listing without --all gave only open drafts.
  const stateOf = (raw: unknown) => (raw as { state?: unknown } | null)?.state
  const open = raws.filter((raw) => typeof stateOf(raw) !== "string" || OPEN_DRAFT_STATES.has(stateOf(raw) as string))
  const drafts = open
    .filter((raw) => kindOf(raw) === "mctgo" || (shell && kindOf(raw) === "shell"))
    .map((raw) => projectDraft(raw, reach, options.openable))
    .filter((c): c is DraftCard => c !== null)
    .sort((a, b) => (b.changed_at ?? "").localeCompare(a.changed_at ?? ""))
  // Before ironsilk 0.9.83 a started draft carries no started_at: its closing is the start.
  const startedAt = (raw: unknown) => {
    const r = raw as { started_at?: unknown; closed_at?: unknown }
    return Date.parse(typeof r.started_at === "string" ? r.started_at : typeof r.closed_at === "string" ? r.closed_at : "")
  }
  const startedCards = (recent: boolean) => raws
    .filter((raw) => kindOf(raw) === "mctgo" && stateOf(raw) === "started" && (now - startedAt(raw) <= BECAME_KEEP_MS) === recent)
    .map((raw) => projectDraft(raw, reach, options.openable))
    .filter((c): c is DraftCard => c !== null)
    .sort((a, b) => becameAt(b).localeCompare(becameAt(a)))
  const became = startedCards(true)
  const earlier = startedCards(false)
  const listing: DraftListing = { drafts, reach, shell, became, earlier }
  if (reach === "author") listing.shell_count = open.filter((raw) => kindOf(raw) === "shell").length
  return listing
}

/** "4m ago", "3h ago", "2d ago" from an ISO time; "" when it does not parse. */
export function changedAgo(iso: string | null, now: number = Date.now()): string {
  const at = iso ? Date.parse(iso) : NaN
  if (!Number.isFinite(at)) return ""
  const s = Math.max(0, Math.round((now - at) / 1000))
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`
  return `${Math.floor(s / 86_400)}d ago`
}

// ── The ready flag (Episode 548 R1, R2) ───────────────────────────────────────

/** The states tide lets a person flag ready: an open draft not already flagged. */
const FLAGGABLE = new Set(["typing", "parked", "restored"])

/** Whether the card offers "Ready…": a mctgo line naming its session, open and not flagged. */
/** What mctgo starts a session from, as tide checks it before Enter. */
const SESSION_NAME = /^[\w.@:+-]+$/

export function canFlagReady(card: Pick<DraftCard, "kind" | "state" | "target_session">): boolean {
  return card.kind === "mctgo" && SESSION_NAME.test(card.target_session ?? "") && FLAGGABLE.has(card.state)
}

const RUNNABLE = new Set(["typing", "parked", "restored", "ready"])

/** A draft tide runs now: a mctgo line naming a session, open at its prompt. */
export function canRunNow(card: Pick<DraftCard, "kind" | "state" | "target_session">): boolean {
  return card.kind === "mctgo" && SESSION_NAME.test(card.target_session ?? "") && RUNNABLE.has(card.state)
}

/** The body of POST /api/tide/drafts/<id>/run: the `changed_at` the confirm showed. */
export function runRequest(body: unknown): { seen: string } | { error: string } {
  const seen = (body as { seen?: unknown } | null)?.seen
  if (typeof seen !== "string" || !/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/.test(seen)) {
    return { error: "say what you saw: { seen: \"<the draft's changed_at>\" }, so a draft changed since is not run" }
  }
  return { seen }
}

/** 3600 → "1 h", 5400 → "1 h 30 min", 1800 → "30 min", 172800 → "2 d"; "" for nothing. */
export function windowWords(seconds: number | null | undefined): string {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return ""
  const d = Math.floor(seconds / 86_400)
  const h = Math.floor((seconds % 86_400) / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return [d && `${d} d`, h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ") || `${Math.round(seconds)} s`
}

/** An ISO time the route passes to `--at`: a date, a time and an offset, so it means one moment. */
const AT_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/
/** A delay: `90m`, `1h`, `4h30m`, `2d`. */
const DELAY = /^(?:\d{1,4}[smhd]){1,4}$/

export type ReadyWhen = { at: string } | { in: string } | { judged: true }

/**
 * The body of POST /api/tide/drafts/<id>/ready, checked: exactly one of
 * `{ in: "1h" }`, `{ at: "<ISO time with its offset>" }` (later than now), `{ judged: true }`.
 * A time without an offset is refused: the server's clock would read it, not the person's.
 */
export function readyRequest(body: unknown, now: number = Date.now()): { when: ReadyWhen } | { error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>
  const given = (["at", "in", "judged"] as const).filter((k) => b[k] !== undefined && b[k] !== null && b[k] !== false)
  if (given.length !== 1) return { error: "say when, once: { in: \"1h\" }, { at: \"<ISO time with offset>\" } or { judged: true }" }
  const [key] = given
  if (key === "judged") return b.judged === true ? { when: { judged: true } } : { error: "judged must be true" }
  const value = typeof b[key] === "string" ? (b[key] as string).trim() : ""
  if (key === "in") return DELAY.test(value) ? { when: { in: value } } : { error: "in must be a delay: 90m, 1h, 4h, 2d" }
  if (!AT_WITH_OFFSET.test(value)) return { error: "at must be an ISO time with its offset, as 2026-10-31T15:00:00-04:00" }
  const at = Date.parse(value)
  if (!Number.isFinite(at)) return { error: "at is not a time" }
  if (at <= now) return { error: "the moment has passed: give a later time" }
  return { when: { at: value } }
}

/** A Date as an ISO time in the reader's own clock: `2026-10-31T15:00:00-04:00`. */
export function isoWithOffset(date: Date): string {
  const pad = (n: number) => String(Math.abs(n)).padStart(2, "0")
  const off = -date.getTimezoneOffset()
  const sign = off >= 0 ? "+" : "-"
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(Math.trunc(off / 60))}:${pad(off % 60)}`
  )
}

/** `HH:MM` in the reader's clock → the next moment it names: today, or tomorrow once passed. */
export function nextMoment(hhmm: string, now: Date = new Date()): string | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) return null
  const [h, min] = [Number(m[1]), Number(m[2])]
  if (h > 23 || min > 59) return null
  const at = new Date(now)
  at.setHours(h, min, 0, 0)
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1)
  return isoWithOffset(at)
}

/**
 * tide's reason for refusing a draft verb (its `Error: …` line) as an HTTP answer:
 * 404 no such draft, 400 a prefix naming several or a moment that cannot be, 409 a
 * draft whose state does not allow it. Anything else is tide failing: 502.
 */
export function draftRefusal(said: string): { status: number; error: string } {
  const error = said.replace(/^[\s\S]*?Error:\s*/, "").trim() || said.trim()
  if (/^no draft/.test(error)) return { status: 404, error }
  if (/^more than one draft/.test(error)) return { status: 400, error: `${error}: give more of the id` }
  if (/moment has passed|say when|not a time|not a duration|Invalid value/i.test(error)) return { status: 400, error }
  if (/not open|not ready|being typed back|only an open draft|not a mctgo line|not complete|earlier tmux server|flagged judged|changed since|names no session/.test(error)) return { status: 409, error }
  return { status: 502, error }
}

// ── The author reads the words (Episode 548 PT1, W1) ─────────────────────────

/** The setting that names who types at the prompts of the account this server runs as. */
export const DRAFTS_AUTHOR_ENV = "MIADI_DRAFTS_AUTHOR"

/** A wheel person id: `node:<kind>:<digits>:<suffix>`. */
const PERSON_ID = /^node:[a-z]+:\d+:[a-z0-9]+$/

/**
 * Who authors the drafts in the store this server reads, as a person id, or null.
 *
 * W1 in Episode 548 is "the person who types the draft". The account's own person
 * (#887, `MIADI_ACCOUNT_PERSON` in `~/.miadi/person.env`) is that person when a human
 * has their own Unix account. An account a person works through (gaia's `mia`, whose
 * own person is Mia while Guillaume types at its prompts) names its author with
 * `MIADI_DRAFTS_AUTHOR`, which wins. Anything that is not a person id names nobody.
 */
export function draftAuthorOf(source: { setting?: string | null; personEnv?: string | null }): string | null {
  const setting = source.setting?.trim()
  if (setting) return PERSON_ID.test(setting) ? setting : null
  const line = /^\s*(?:export\s+)?MIADI_ACCOUNT_PERSON\s*=\s*["']?([^"'\s#]+)/m.exec(source.personEnv ?? "")
  return line && PERSON_ID.test(line[1]) ? line[1] : null
}

/** Who reads the words of the drafts, and how. */
export type DraftWordsReader = { as: "author" } | { as: "agent of"; person_id: string }

/**
 * Whether a person reads the words of the drafts this server reads: their author, or an agent the
 * author lets reach their sessions in full (`session_full` on the service relation, the person's
 * choice on /me/agents). Guillaume answered H2 on 2026-12-07: his agent reads the words of his
 * drafts (jgwill/Miadi#1203). A witness grant reads the drafts without their words, and a grant to
 * start alone reads none. No author, or nobody named: null.
 */
export function draftWordsReaderOf(source: {
  author: string | null
  personId: string | null | undefined
  served?: readonly { person_id: string; reach: string | null }[] | null
}): DraftWordsReader | null {
  const { author, personId } = source
  if (!author || !personId) return null
  if (personId === author) return { as: "author" }
  return source.served?.some((p) => p.person_id === author && p.reach === "session_full") ? { as: "agent of", person_id: author } : null
}

/**
 * The tmux session whose prompt holds a draft: the session part of its pane
 * address (`<session>:<window>.<pane>`). The pane is its author's alone, so a
 * reader who is not the author gets null, and the cockpit offers them no way
 * to the pane.
 */
export function draftHostSession(card: Pick<DraftCard, "pane">): string | null {
  const pane = card.pane?.trim()
  if (!pane) return null
  const colon = pane.lastIndexOf(":")
  const session = colon > 0 ? pane.slice(0, colon) : pane
  return /^[A-Za-z0-9_][A-Za-z0-9_+~.-]{0,199}$/.test(session) ? session : null
}

/** One draft a session's card shows. */
export interface HostedDraft {
  id: string
  state: string
  kind: string
  /**
   * On the session a draft was written in, once it was sent: the session it became. The card of
   * the drafting session leads there (2026-11-24: a draft sent from the cockpit left its pane
   * with no way to the session it had just started).
   */
  became?: string
  /*
   * What the pane's own state says of the draft it holds (jgwill/Miadi#1120): its version, the
   * session it will start, and for a ready draft its moment. All of it is on the DraftCard the
   * page already polls; absent where an older listing does not carry it.
   */
  version?: number
  /** The tmux session the draft's line names: the one it will start. */
  target_session?: string | null
  send_at?: string | null
  scheduler?: string | null
  window_seconds?: number | null
  /** When its line ran; still set on a draft given back parked by `tide.draft.unstarted`. */
  sent_at?: string | null
}

/** The fields of a DraftCard a HostedDraft carries, when the card has them. */
type HostedFields = Partial<Pick<DraftCard, "version" | "target_session" | "send_at" | "scheduler" | "window_seconds" | "sent_at">>

function hostedFrom(card: Pick<DraftCard, "id" | "state" | "kind"> & HostedFields): HostedDraft {
  const out: HostedDraft = { id: card.id, state: card.state, kind: card.kind }
  if (typeof card.version === "number") out.version = card.version
  if (card.target_session !== undefined) out.target_session = card.target_session
  if (card.send_at !== undefined) out.send_at = card.send_at
  if (card.scheduler !== undefined) out.scheduler = card.scheduler
  if (card.window_seconds !== undefined) out.window_seconds = card.window_seconds
  if (card.sent_at !== undefined) out.sent_at = card.sent_at
  return out
}

/** The drafts of a listing by the session that holds them, in the listing's order. */
export function draftsBySession(cards: readonly (Pick<DraftCard, "id" | "state" | "kind" | "pane"> & HostedFields)[]): Record<string, HostedDraft[]> {
  const out: Record<string, HostedDraft[]> = {}
  for (const card of cards) {
    const session = draftHostSession(card)
    if (!session) continue
    ;(out[session] ??= []).push(hostedFrom(card))
  }
  return out
}

/** When a draft became its session: `started_at`, else when it last changed. */
export function becameAt(card: Pick<DraftCard, "started_at" | "changed_at">): string {
  return card.started_at ?? card.changed_at ?? ""
}

/**
 * The drafts that became each tmux session, newest first, so the card of a session a
 * draft started can lead back to that draft (jgwill/Miadi#1080).
 */
export function draftsByStartedSession(cards: readonly Pick<DraftCard, "id" | "state" | "kind" | "started_session">[]): Record<string, HostedDraft[]> {
  const out: Record<string, HostedDraft[]> = {}
  for (const card of cards) {
    if (!card.started_session) continue
    ;(out[card.started_session] ??= []).push({ id: card.id, state: card.state, kind: card.kind })
  }
  return out
}

/**
 * The drafts written in each tmux session that became another session, newest first: the other
 * end of `draftsByStartedSession`, so the session a draft was written in leads to the session it
 * started. Only the author's cards hold a pane, so only the author gets this end.
 */
export function draftsSentFromSession(
  cards: readonly (Pick<DraftCard, "id" | "state" | "kind" | "pane" | "started_session"> & HostedFields)[],
): Record<string, HostedDraft[]> {
  const out: Record<string, HostedDraft[]> = {}
  for (const card of cards) {
    const host = draftHostSession(card)
    if (!host || !card.started_session || host === card.started_session) continue
    ;(out[host] ??= []).push({ ...hostedFrom(card), became: card.started_session })
  }
  return out
}

/** The cockpit open on a tmux session's active pane: the deep link /tide already reads. */
export function cockpitSessionHref(session: string): string {
  return `/tide?mux=tmux&session=${encodeURIComponent(session)}`
}

/**
 * Whether the cockpit's pane list is behind a draft (jgwill/Miadi#1082): a draft is launching, so a
 * session is being created, or a draft just became a session the list does not hold yet. While it
 * is, the cockpit reads the list again every few seconds instead of every 30.
 */
export function paneListBehind(
  hosts: Readonly<Record<string, readonly Pick<HostedDraft, "state">[]>>,
  justBecame: readonly string[],
  listed: ReadonlySet<string>,
): boolean {
  if (Object.values(hosts).some((list) => list.some((d) => d.state === "launching"))) return true
  // Only the sessions drafts just became: an older one that has closed is never listed again.
  return justBecame.some((session) => !listed.has(session))
}
