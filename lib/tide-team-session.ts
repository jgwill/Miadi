/**
 * Starting a session on a team from the cockpit (jgwill/Miadi#936): what the page and its route
 * agree on, React-free so it is tested directly (tests/tide-team-session.test.mjs). The start
 * itself is `mct new` in @miadi/chronicle-tui, reached through @miadi/tide.
 */

/** A name tmux keeps as given: no `:` or `.`. The same rule as `mct new`. */
export const SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9_@+-]{0,199}$/
const TEAM_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/
const FINGERPRINT = /^[0-9a-f]{16}$/

/** The most a first prompt may hold, in bytes. */
export const PRIMER_MAX = 100_000

/** `-<yyMMddHHmm>` in the reader's clock, the end `mctdraft` leaves on a name. */
export function sessionMinute(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0")
  return `${two(now.getFullYear() % 100)}${two(now.getMonth() + 1)}${two(now.getDate())}${two(now.getHours())}${two(now.getMinutes())}`
}

/** The name a person typed as a session's name: spaces become dashes, and it ends in the minute unless it ends in one already. */
export function withMinute(typed: string, minute: string): string {
  const name = typed.trim().replace(/\s+/g, "-").replace(/-+$/, "")
  if (!name) return ""
  return /-\d{10}$/.test(name) ? name : `${name}-${minute}`
}

/**
 * The folders offered for a team, the first of them filled in: its own, then the checkout the app
 * runs from, then those its live sessions work in. A live session's folder is never the default: one
 * may sit in a home directory, and the agent starts there with permissions bypassed.
 */
export function teamFolders(own: readonly string[], live: readonly string[], checkout?: string): string[] {
  return [...new Set([...own, ...(checkout ? [checkout] : []), ...live])]
}

/** What the form holds. It outlives a change of team: a person who looks at another team keeps what they typed. */
export interface StartValues {
  team: string | null
  typed: string
  folder: string
  /** The person changed the folder, so another team's default does not replace it. */
  folderTouched: boolean
  /** A launch name, the shell-alone mark, or "" for the host's first. */
  launch: string
  remote: boolean
  prompt: string
}

export const EMPTY_START: StartValues = { team: null, typed: "", folder: "", folderTouched: false, launch: "", remote: true, prompt: "" }

/** The same values on another team: its prefix on the name, its first folder unless one was chosen. */
export function retargetStart(values: StartValues, team: { id: string; folders: readonly string[] }): StartValues {
  const prefix = `${team.id.toLowerCase()}-`
  const was = values.team ? `${values.team.toLowerCase()}-` : null
  const typed = !values.typed || values.typed === was ? prefix : was && values.typed.startsWith(was) ? `${prefix}${values.typed.slice(was.length)}` : values.typed
  return { ...values, team: team.id, typed, folder: values.folderTouched ? values.folder : (team.folders[0] ?? "") }
}

export interface TeamSessionBody {
  team: string
  session: string
  cwd: string
  launch: string | null
  remote: boolean
  prompt: string | null
  run: boolean
  expect?: string
}

/**
 * The body of POST /api/tide/teams/sessions, or why not. `launch` is one of the names this host
 * offers or null for a shell alone, never a command line: the pane's shell runs it.
 */
export function parseTeamSessionBody(raw: unknown, launches: readonly string[]): { body: TeamSessionBody } | { error: string } {
  const b = (raw ?? {}) as Record<string, unknown>
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "")
  const team = text(b.team)
  if (!TEAM_ID.test(team)) return { error: "team must be a team id" }
  const session = text(b.session)
  if (!SESSION_NAME.test(session)) {
    return { error: "A session's name is a letter or digit, then letters, digits, _ @ + -, at most 200." }
  }
  const cwd = text(b.cwd)
  if (!cwd.startsWith("/") && !cwd.startsWith("~")) return { error: "The folder must be a full path." }
  const launch = b.launch === null ? null : text(b.launch)
  if (launch !== null && !launches.includes(launch)) return { error: `This host starts ${launches.join(", ")} or a shell alone.` }
  const prompt = typeof b.prompt === "string" && b.prompt.trim() ? b.prompt : null
  if (prompt !== null && new TextEncoder().encode(prompt).length > PRIMER_MAX) return { error: `The first prompt is longer than ${PRIMER_MAX} bytes.` }
  const run = b.run === true
  const expect = typeof b.expect === "string" && FINGERPRINT.test(b.expect) ? b.expect : undefined
  if (run && !expect) return { error: "A start names the plan that was shown: expect, its fingerprint." }
  return { body: { team, session, cwd, launch, remote: b.remote === true, prompt, run, expect } }
}

/** Where a person lands once a session has started: its pane in the cockpit, the inventory read live. */
export function startedHref(session: string, pane: string | null | undefined): string {
  const q = new URLSearchParams({ mux: "tmux", session })
  if (pane) q.set("pane", pane)
  q.set("fresh", "1")
  return `/tide?${q.toString()}`
}
