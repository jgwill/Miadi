/**
 * What /tide shows of a draft being prepared (jgwill/Miadi#691, Episode 548 S2).
 *
 * The readers are Episode 548's (pre-session-draft-audience.md). The author (W1)
 * may see everything except the words: pane, full session id, the state's reason
 * and every label. An observer (W3) sees state, team, target session, a short
 * session id, the version and when it changed, and only the labels its reach
 * opens (F4): episodes, reviews, foundations and packages, and a ceremony or a
 * circle only when the observer is seated there. Paths, repositories and issues
 * stay with the author, because this app cannot tell a private repository from a
 * public one.
 *
 * A projection is built field by field from the keys named here, so a `text` key
 * (or any key a later runtime adds) never reaches the client. React-free and
 * import-free, so it is tested directly: tests/tide-drafts.test.mjs.
 */

export type DraftReach = "author" | "observer"

/** Label kinds as `tide drafts list --json` names them. */
export interface DraftLabels {
  paths?: string[]
  packages?: string[]
  repositories?: string[]
  addresses?: string[]
  issues?: string[]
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
  opened_at: string | null
  changed_at: string | null
  /** Author only: the tmux pane that holds the draft, `<session>:<window>.<pane>`. */
  pane?: string
  /** Author only: the whole session id. */
  session_id?: string | null
  /** Author only: why the draft is in its state (`out of view`). */
  reason?: string | null
}

/** Address schemes an observer may open without a seat. */
const OPEN_SCHEMES = ["miadi-chronicle:", "miadi-review:", "miadi-foundation:"]
/** Address schemes that need a seat: the observer keeps one only when it is in `openable`. */
const SEATED_SCHEMES = ["miadi-ceremony:", "miadi-circle:"]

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
  if (reach === "author") {
    for (const kind of ["issues", "repositories", "paths"] as const) {
      const values = strings(src[kind])
      if (values.length) out[kind] = values
    }
  }
  return out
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
    opened_at: str(d.opened_at),
    changed_at: str(d.changed_at),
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
}

/**
 * The listing for one reader: mctgo drafts, and the shell ones when the author
 * asked for them. Most recently changed first.
 */
export function projectDrafts(
  raws: readonly unknown[],
  options: { reach: DraftReach; shell?: boolean; openable?: ReadonlySet<string> },
): DraftListing {
  const { reach } = options
  const shell = reach === "author" && options.shell === true
  const kindOf = (raw: unknown) => (raw as { kind?: unknown } | null)?.kind
  const drafts = raws
    .filter((raw) => kindOf(raw) === "mctgo" || (shell && kindOf(raw) === "shell"))
    .map((raw) => projectDraft(raw, reach, options.openable))
    .filter((c): c is DraftCard => c !== null)
    .sort((a, b) => (b.changed_at ?? "").localeCompare(a.changed_at ?? ""))
  const listing: DraftListing = { drafts, reach, shell }
  if (reach === "author") listing.shell_count = raws.filter((raw) => kindOf(raw) === "shell").length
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
