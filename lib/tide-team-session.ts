/**
 * Starting a session on a team from the cockpit (jgwill/Miadi#936): what the page and its route
 * agree on, React-free so it is tested directly (tests/tide-team-session.test.mjs). The start
 * itself is `mct new` in @miadi/chronicle-tui, reached through @miadi/tide.
 */

/** A name tmux keeps as given: no `:` or `.`. The same rule as `mct new`. */
export const SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9_@+-]{0,199}$/
const TEAM_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/
const FINGERPRINT = /^[0-9a-f]{16}$/
/** The id of a prepared session (lib/tide-prepared.ts): 128 random bits, in hex. */
export const PREPARED_ID = /^[0-9a-f]{32}$/

/** What the agent choice holds for a shell alone, where a launch is a launcher's name. */
export const SHELL_ALONE = "__shell__"

/**
 * A model a session may start on (jgwill/Miadi#1022). The list is the kit's teams/models.json, which
 * the server reads (lib/factory-models.ts) and the page asks for at /api/tide/models
 * (jgwill/Miadi#1338). The id is written on the agent's command line, which a shell runs, so a start
 * takes one of the list and never typed text, and the list holds nothing but ids of this shape.
 * Every launcher this host offers is Claude Code, which takes `--model <id>`.
 */
export interface SessionModel {
  id: string
  name: string
}

const MODEL_ID = /^claude-[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Whether text has the shape of a model id, so it is safe on a command line. Not whether it is offered. */
export function isModelId(value: unknown): value is string {
  return typeof value === "string" && MODEL_ID.test(value)
}

/** The list as data: each id once, a line without a model id skipped, and a model without a name called by its id. */
export function parseSessionModels(raw: unknown): SessionModel[] {
  const list = (raw as { models?: unknown } | null)?.models
  const models: SessionModel[] = []
  for (const item of Array.isArray(list) ? (list as ({ id?: unknown; name?: unknown } | null)[]) : []) {
    const id = item?.id
    if (!isModelId(id) || models.some((m) => m.id === id)) continue
    models.push({ id, name: typeof item?.name === "string" && item.name.trim() ? item.name.trim() : id })
  }
  return models
}

export function isSessionModel(value: unknown, models: readonly SessionModel[]): value is string {
  return isModelId(value) && models.some((m) => m.id === value)
}

/** The launch `mct new` takes: the launcher's name, then `--model <id>` when one was chosen. */
export function launchWithModel(launch: string | null, model: string | null): string | null {
  if (launch === null) return null
  if (model === null) return launch
  if (!isModelId(model)) throw new Error(`Not a model a session starts on: ${JSON.stringify(model)}`)
  return `${launch} --model ${model}`
}

/**
 * Code Mode: Claude Code works with its tools through code (jgwill/Miadi#1082). `mct new --env`
 * exports it for the agent alone, and it does not start with Remote Control (chronicle-tui 0.27.1).
 */
export const CODE_MODE_ENV = "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE"

/** Whether a plan `mct new` answered starts its agent in Code Mode: its command exports the variable. */
export function planInCodeMode(commands: readonly string[] | undefined): boolean {
  return (commands ?? []).some((c) => c.includes(`export ${CODE_MODE_ENV}=1;`))
}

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

/** An account's address as a start names it: `jgi@gaia`. What it resolves to is the gate's to say (lib/session-gate.ts). */
const ACCOUNT_ADDRESS = /^[a-z_][a-z0-9_-]{0,31}@[a-z0-9][a-z0-9.-]{0,62}$/

/** An account a person may start a session on a team in (`teamAccounts`, lib/cockpit-accounts.ts). */
export interface StartAccount {
  address: string
  /** The name of the person who holds it. */
  owner?: string
  /** It is the person's own, or their person's for an agent. */
  own: boolean
  /** The account this cockpit's service runs in: a start that names none is there. */
  default: boolean
}

/** What a plan says of its account, beside what `mct new` answers (jgwill/Miadi#1301). */
export interface PlanAccount {
  account?: string
  account_default?: boolean
}

/** The account a start is in: the one chosen while it is still offered, else the service's own. */
export function startAccountOf(accounts: readonly StartAccount[], chosen: string): StartAccount | null {
  return accounts.find((a) => a.address === chosen) ?? accounts.find((a) => a.default) ?? accounts[0] ?? null
}

/** Whose account it is, and whether it is the default, in a few words: "yours", "Mia's, default". */
export function accountWords(account: StartAccount): string {
  return [account.own ? "yours" : account.owner ? `${account.owner}'s` : null, account.default ? "default" : null].filter(Boolean).join(", ")
}

/** What the form holds. It outlives a change of team: a person who looks at another team keeps what they typed. */
export interface StartValues {
  /** The address of the account chosen, or "" for the service's own, the default (jgwill/Miadi#1301). */
  account: string
  team: string | null
  typed: string
  folder: string
  /** The person changed the folder, so another team's default does not replace it. */
  folderTouched: boolean
  /** A launch name, the shell-alone mark, or "" for the host's first. */
  launch: string
  /** The id of a model of the list, or "" for the launcher's own. */
  model: string
  remote: boolean
  /** Code Mode for the agent; Remote Control is off while it is on. */
  codeMode: boolean
  prompt: string
}

export const EMPTY_START: StartValues = { account: "", team: null, typed: "", folder: "", folderTouched: false, launch: "", model: "", remote: true, codeMode: false, prompt: "" }

/** The same values on another team: its prefix on the name, its first folder unless one was chosen. */
export function retargetStart(values: StartValues, team: { id: string; folders: readonly string[] }): StartValues {
  const prefix = `${team.id.toLowerCase()}-`
  const was = values.team ? `${values.team.toLowerCase()}-` : null
  const typed = !values.typed || values.typed === was ? prefix : was && values.typed.startsWith(was) ? `${prefix}${values.typed.slice(was.length)}` : values.typed
  return { ...values, team: team.id, typed, folder: values.folderTouched ? values.folder : (team.folders[0] ?? "") }
}

export interface TeamSessionBody {
  /** The account the session runs in, or null for the service's own. */
  account: string | null
  team: string
  session: string
  cwd: string
  launch: string | null
  /** The id of a model of the list, or null for the launcher's own. */
  model: string | null
  remote: boolean
  /** Start the agent in Code Mode (CODE_MODE_ENV=1), without Remote Control. */
  codeMode: boolean
  prompt: string | null
  run: boolean
  expect?: string
  /** The prepared session this start comes from, or null. */
  prepared: string | null
}

/**
 * The body of POST /api/tide/teams/sessions, or why not. `launch` is one of the names this host
 * offers or null for a shell alone, never a command line: the pane's shell runs it. `model` is one
 * of `models` or absent, for the same reason.
 */
export function parseTeamSessionBody(raw: unknown, launches: readonly string[], models: readonly SessionModel[]): { body: TeamSessionBody } | { error: string } {
  const b = (raw ?? {}) as Record<string, unknown>
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "")
  const account = b.account === null || b.account === undefined ? null : text(b.account)
  if (account !== null && !ACCOUNT_ADDRESS.test(account)) return { error: "account must be an account's address, <user>@<host>." }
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
  const model = isSessionModel(b.model, models) ? b.model : null
  const modelAsked = !(b.model === null || b.model === undefined || b.model === "")
  if (modelAsked && model === null) {
    const asked = isModelId(b.model) ? `${b.model} is not offered. ` : ""
    if (models.length === 0) return { error: `${asked}The list of models could not be read, so only the launcher's own starts.` }
    return { error: `${asked}A model is one of ${models.map((m) => m.id).join(", ")}, or the launcher's own.` }
  }
  if (model !== null && launch === null) return { error: "A model needs an agent: a shell alone starts none." }
  const codeMode = b.code_mode === true
  if (codeMode && launch === null) return { error: "Code Mode needs an agent: a shell alone starts none." }
  if (codeMode && b.remote === true) return { error: "Code Mode does not start with Remote Control: turn one of them off." }
  const prompt = typeof b.prompt === "string" && b.prompt.trim() ? b.prompt : null
  if (prompt !== null && new TextEncoder().encode(prompt).length > PRIMER_MAX) return { error: `The first prompt is longer than ${PRIMER_MAX} bytes.` }
  const run = b.run === true
  const expect = typeof b.expect === "string" && FINGERPRINT.test(b.expect) ? b.expect : undefined
  if (run && !expect) return { error: "A start names the plan that was shown: expect, its fingerprint." }
  const prepared = b.prepared === null || b.prepared === undefined ? null : text(b.prepared)
  if (prepared !== null && !PREPARED_ID.test(prepared)) return { error: "prepared must be the id of a prepared session." }
  return { body: { account, team, session, cwd, launch, model, remote: b.remote === true, codeMode, prompt, run, expect, prepared } }
}

/**
 * Where a person lands once a session has started: its pane in the cockpit, the inventory read live.
 * `account` is named when it is not the service's own: a pane id is one pane only inside one account.
 */
export function startedHref(session: string, pane: string | null | undefined, account?: string | null): string {
  const q = new URLSearchParams({ mux: "tmux", session })
  if (pane) q.set("pane", pane)
  q.set("fresh", "1")
  if (account) q.set("account", account)
  return `/tide?${q.toString()}`
}
