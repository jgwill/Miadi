/**
 * Teams from a terminal (jgwill/Miadi#817): list them, read one, and start a
 * tmux session on one with an agent waiting for its first prompt.
 *
 * The list is `teams/teams.json` in jgwill/miadi-orchestration-kit, the file the
 * binding line reads for every agent session (jgwill/miadi-orchestration-kit#56),
 * and each team's text is its section of `teams/README.md` beside it. A session
 * is resolved by the binding line's rules, in the same order, as the cockpit's
 * `lib/factory-teams.ts` in jgwill/Miadi does:
 *
 *   1. declared   the tmux session option `@miadi-team`
 *   2. session    the session's name is in a team's `sessions`
 *   3. folder     the session's folder is a team's folder or below it; the longest wins
 *   4. name       a team's `name_patterns` regular expression matches the session's name
 *   otherwise     unassigned
 *
 * A new session is declared before its agent starts: the binding line reads the
 * option once, when the agent's session starts.
 */

import { execFile, spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { insideTmux, tmuxEnv } from "./sessions.js"

/** The kit's checkout on gaia, used only when no variable names the list and the path exists. */
export const DEFAULT_KIT_ROOT = "/workspace/repos/jgwill/miadi-orchestration-kit"

/** A team id the option may hold, as `setSessionTeam` in @miadi/tide accepts it. */
export const TEAM_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/

/** A name tmux keeps as given: no `:` or `.`, which it would turn into `_`. */
export const NEW_SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9_@+-]{0,199}$/

export interface TeamDefinition {
  id: string
  name: string | null
  level: string | null
  human_lead: string | null
  agent_lead: string | null
  sessions: string[]
  folders: string[]
  name_patterns: string[]
}

export type TeamSource = "declared" | "session" | "folder" | "name_pattern" | "no rule matched" | "no teams file" | "unreadable teams file"

export interface TeamAssignment {
  id: string
  name: string | null
  source: TeamSource
}

export interface TeamsCatalog {
  /** The list that was read, or null when none was found. */
  file: string | null
  teams: TeamDefinition[]
  error?: "no teams file" | "unreadable teams file"
}

/** What a session offers the rules. */
export interface SessionFacts {
  session: string
  cwd?: string | null
  /** The `@miadi-team` session option. */
  declared?: string | null
}

/** The path of the teams list: `MIADI_TEAMS_FILE`, else `$MIADI_ORCHESTRATION_KIT_ROOT/teams/teams.json`, else the kit on gaia when present. */
export function teamsFile(env: NodeJS.ProcessEnv = process.env, exists: (p: string) => boolean = fs.existsSync): string | null {
  const named = env.MIADI_TEAMS_FILE?.trim()
  if (named) return named
  const kit = env.MIADI_ORCHESTRATION_KIT_ROOT?.trim()
  if (kit) return path.join(kit, "teams", "teams.json")
  const fallback = path.join(DEFAULT_KIT_ROOT, "teams", "teams.json")
  return exists(fallback) ? fallback : null
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : [])
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null)

export function parseTeams(raw: unknown, file: string | null): TeamsCatalog {
  const list = (raw as { teams?: unknown } | null)?.teams
  if (!Array.isArray(list)) return { file, teams: [], error: "unreadable teams file" }
  const teams: TeamDefinition[] = []
  for (const t of list as Record<string, unknown>[]) {
    if (!t || typeof t !== "object" || typeof t.id !== "string" || t.id === "") continue
    teams.push({
      id: t.id,
      name: text(t.name),
      level: text(t.level),
      human_lead: text(t.human_lead),
      agent_lead: text(t.agent_lead),
      sessions: strings(t.sessions),
      folders: strings(t.folders),
      name_patterns: strings(t.name_patterns),
    })
  }
  return { file, teams }
}

export function loadTeams(env: NodeJS.ProcessEnv = process.env): TeamsCatalog {
  const file = teamsFile(env)
  if (!file) return { file: null, teams: [], error: "no teams file" }
  let body: string
  try {
    body = fs.readFileSync(file, "utf8")
  } catch {
    return { file, teams: [], error: "no teams file" }
  }
  try {
    return parseTeams(JSON.parse(body), file)
  } catch {
    return { file, teams: [], error: "unreadable teams file" }
  }
}

function matches(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern).test(value)
  } catch {
    return false
  }
}

/** The session's team and the rule that found it. */
export function resolveTeam(catalog: TeamsCatalog, facts: SessionFacts): TeamAssignment {
  const nameOf = (id: string) => catalog.teams.find((t) => t.id === id)?.name ?? null
  const declared = facts.declared?.trim()
  if (declared) return { id: declared, name: nameOf(declared), source: "declared" }
  if (catalog.error) return { id: "unassigned", name: null, source: catalog.error }

  const bySession = catalog.teams.find((t) => t.sessions.includes(facts.session))
  if (bySession) return { id: bySession.id, name: bySession.name, source: "session" }

  const cwd = facts.cwd ?? ""
  let byFolder: { team: TeamDefinition; length: number } | null = null
  if (cwd !== "") {
    for (const team of catalog.teams) {
      for (const folder of team.folders) {
        if (cwd !== folder && !cwd.startsWith(`${folder}/`)) continue
        // Longest first, and the list's order among equals: the first team wins a tie.
        if (!byFolder || folder.length > byFolder.length) byFolder = { team, length: folder.length }
      }
    }
  }
  if (byFolder) return { id: byFolder.team.id, name: byFolder.team.name, source: "folder" }

  const byName = catalog.teams.find((t) => t.name_patterns.some((p) => matches(p, facts.session)))
  if (byName) return { id: byName.id, name: byName.name, source: "name_pattern" }

  return { id: "unassigned", name: null, source: "no rule matched" }
}

/**
 * A team's section of `teams/README.md`: from its `## <id> ·` heading to the
 * next `## `, without the heading. Undefined when the README has none.
 */
export function teamSection(readme: string, id: string): string | undefined {
  const lines = readme.split("\n")
  const start = lines.findIndex((line) => line.startsWith(`## ${id} `) || line === `## ${id}`)
  if (start < 0) return undefined
  let end = lines.findIndex((line, index) => index > start && line.startsWith("## "))
  if (end < 0) end = lines.length
  return lines.slice(start + 1, end).join("\n").trim()
}

/** The README beside the list, read whole, or undefined. */
export function readTeamsReadme(catalog: TeamsCatalog): string | undefined {
  if (!catalog.file) return undefined
  try {
    return fs.readFileSync(path.join(path.dirname(catalog.file), "README.md"), "utf8")
  } catch {
    return undefined
  }
}

function tmux(args: string[], env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("tmux", args, { env, timeout: 10_000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error(String(stderr || error.message).trim()))
      else resolve(stdout)
    })
  })
}

/** Each live session's declared team and its first pane's folder, as @miadi/tide's `sessionTeams` reads them. */
export function parseSessionFacts(stdout: string): SessionFacts[] {
  const seen = new Map<string, SessionFacts>()
  for (const line of stdout.split("\n")) {
    const [session, declared, cwd] = line.split("\t")
    if (!session || seen.has(session)) continue
    seen.set(session, { session, declared: declared || null, cwd: cwd || null })
  }
  return [...seen.values()]
}

/** The live sessions with their team. None when no tmux server runs. */
export async function liveSessionTeams(catalog: TeamsCatalog, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<{ session: string; team: TeamAssignment }[]> {
  let out: string
  try {
    out = await tmux(["list-panes", "-a", "-F", "#{session_name}\t#{@miadi-team}\t#{pane_current_path}"], env)
  } catch {
    return []
  }
  return parseSessionFacts(out).map((facts) => ({ session: facts.session, team: resolveTeam(catalog, facts) }))
}

export interface NewSessionPlan {
  team: TeamDefinition
  session: string
  cwd: string
  /** What the pane runs, or null for a shell alone. */
  launch: string | null
  commands: string[][]
}

const shellQuote = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`)

/** The shell the pane runs the launch in: `$SHELL` when it names one, else bash. Interactive, so the person's aliases are there. */
export function launchShell(env: NodeJS.ProcessEnv = process.env): string {
  const shell = env.SHELL?.trim()
  return shell && path.isAbsolute(shell) && /^[\w./-]+$/.test(shell) ? shell : "bash"
}

/**
 * The tmux commands that start `session` on `teamId`: the session, its team
 * declared, then the agent started in its pane. The pane keeps a shell after
 * the agent exits, so its last screen stays readable.
 */
export function planNewSession(
  catalog: TeamsCatalog,
  options: { team: string; session: string; cwd: string; launch: string | null; shell?: string },
): NewSessionPlan {
  if (catalog.error) throw new Error(`No teams list (${catalog.error}${catalog.file ? `: ${catalog.file}` : ""}). Name it with MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT.`)
  const team = catalog.teams.find((t) => t.id === options.team)
  if (!team) throw new Error(`No team ${JSON.stringify(options.team)} in ${catalog.file}. Teams: ${catalog.teams.map((t) => t.id).join(", ")}`)
  if (!TEAM_ID.test(team.id)) throw new Error(`${JSON.stringify(team.id)} is not a team id tmux can hold`)
  if (!NEW_SESSION_NAME.test(options.session)) {
    throw new Error(`A session name is a letter or digit, then letters, digits, _ @ + -, at most 200 (tmux turns : and . into _): ${JSON.stringify(options.session)}`)
  }
  if (!path.isAbsolute(options.cwd)) throw new Error(`The folder must be absolute: ${options.cwd}`)
  const target = `=${options.session}:`
  const commands = [
    ["tmux", "new-session", "-d", "-s", options.session, "-c", options.cwd],
    ["tmux", "set-option", "-t", target, "@miadi-team", team.id],
  ]
  const launch = options.launch?.trim() || null
  if (launch) {
    const shell = options.shell ?? launchShell()
    commands.push(["tmux", "respawn-pane", "-k", "-t", target, "-c", options.cwd, `${shell} -ic ${shellQuote(`${launch}; exec ${shell} -i`)}`])
  }
  return { team, session: options.session, cwd: options.cwd, launch, commands }
}

/** The commands as a person would type them. */
export function planText(plan: NewSessionPlan): string {
  return plan.commands.map((command) => command.map(shellQuote).join(" ")).join("\n")
}

export async function sessionExists(session: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<boolean> {
  try {
    await tmux(["has-session", "-t", `=${session}`], env)
    return true
  } catch {
    return false
  }
}

/** Run the plan. Refuses a session that already exists, so no one's session is taken over. */
export async function runNewSession(plan: NewSessionPlan, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<void> {
  if (await sessionExists(plan.session, env)) throw new Error(`tmux session ${plan.session} already exists`)
  for (const [, ...args] of plan.commands) await tmux(args, env)
}

const teamLabel = (team: Pick<TeamDefinition, "id" | "name">) => (team.name ? `${team.id} · ${team.name}` : team.id)

function sessionsLine(sessions: { session: string; team: TeamAssignment }[], indent: string, limit = 6): string {
  if (!sessions.length) return `${indent}live: none`
  const shown = sessions.slice(0, limit).map((s) => `${s.session} (${s.team.source})`)
  const more = sessions.length > limit ? `, +${sessions.length - limit} more` : ""
  return `${indent}live: ${shown.join(", ")}${more}`
}

/** Every team, its leads and its live sessions. */
export function formatTeams(catalog: TeamsCatalog, live: { session: string; team: TeamAssignment }[]): string {
  if (catalog.error) return `No teams list (${catalog.error}${catalog.file ? `: ${catalog.file}` : ""}). Name it with MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT.\n`
  const out = [`Teams, from ${catalog.file}`, ""]
  for (const team of catalog.teams) {
    out.push(`${teamLabel(team)}${team.level ? `  (${team.level})` : ""}`)
    out.push(`    leads: ${[team.human_lead, team.agent_lead].filter(Boolean).join(", ") || "none named"}`)
    out.push(sessionsLine(live.filter((s) => s.team.id === team.id), "    "))
  }
  const unassigned = live.filter((s) => !catalog.teams.some((t) => t.id === s.team.id))
  if (unassigned.length) out.push(`unassigned or unknown: ${unassigned.length} live session${unassigned.length === 1 ? "" : "s"}`)
  out.push("", "One team in full: miadi-chronicle teams <id>. A session on one: miadi-chronicle teams new <id> <session>.")
  return `${out.join("\n")}\n`
}

/** One team: who leads it, how a session joins it, its live sessions, and its section of the README. */
export function formatTeam(team: TeamDefinition, live: { session: string; team: TeamAssignment }[], section?: string): string {
  const list = (items: string[]) => (items.length ? items.join(", ") : "none")
  const out = [
    `${teamLabel(team)}${team.level ? `  (${team.level})` : ""}`,
    `leads: ${team.human_lead ?? "none named"} (human), ${team.agent_lead ?? "none named"} (agent)`,
    "",
    `A session is on ${team.id} when, in this order:`,
    `  declared  its tmux option says so: miadi-chronicle teams new ${team.id} <session>, or tmux set-option -t <session> @miadi-team ${team.id}`,
    `  session   its name is one of: ${list(team.sessions)}`,
    `  folder    it works in or below: ${list(team.folders)}`,
    `  name      its name matches: ${list(team.name_patterns)}`,
    "",
    `Live sessions on ${team.id} now (by rule):`,
    ...(live.length ? live.map((s) => `  ${s.session}  ${s.team.source}`) : ["  none"]),
  ]
  if (section) out.push("", "From teams/README.md:", "", section)
  return `${out.join("\n")}\n`
}

export const TEAMS_USAGE = `miadi-chronicle teams                       every team, its leads and its live tmux sessions
miadi-chronicle teams <id>                  one team: its rules, its live sessions, its README section
miadi-chronicle teams new <id> <session> [--cwd <dir>] [--launch <command> | --no-launch] [-d] [--dry-run]

A team is a group of agent sessions with a human lead and an agent lead, named
in jgwill/miadi-orchestration-kit: teams/teams.json for machines, teams/README.md
for people. Every agent session's team is written in its binding line
($MIADI_SESSION_DIR/data/terminal_bindings.jsonl, "team": {id, source}), and
the Tide cockpit shows it on the session's bar.

A session's team, in this order: declared (MIADI_TEAM in the agent's
environment, or the tmux session option @miadi-team), then the session's name
in a team's sessions, then its folder (the longest of a team's folders it is
in or below), then a team's name_patterns. Otherwise unassigned.

new        Start a tmux session on a team, with an agent waiting for your prompt:
             tmux new-session -d -s <session> -c <dir>
             tmux set-option -t =<session>: @miadi-team <id>
             tmux respawn-pane -k -t =<session>: "$SHELL -ic '<launch>; exec $SHELL -i'"
           The team is declared before the agent starts, because the binding
           line reads it once, at the start. Then it attaches (inside tmux, it
           switches to it). An existing session is never touched.
  --cwd <dir>         where it works (default: this folder)
  --launch <command>  what starts the agent, run in an interactive shell so
                      aliases work (default: $MIADI_TEAM_LAUNCH, else claude)
  --no-launch         a shell alone
  -d, --detached      do not attach
  --dry-run           print the commands, run nothing

The list is MIADI_TEAMS_FILE, else $MIADI_ORCHESTRATION_KIT_ROOT/teams/teams.json,
else ${DEFAULT_KIT_ROOT}/teams/teams.json.

A team does not change what the agent loads yet: every team starts with the
same launcher. Plugins per team are step P5 in the kit's teams/README.md.
`

export interface TeamsIO {
  out: (text: string) => void
  err: (text: string) => void
  env?: NodeJS.ProcessEnv
  cwd?: string
  tty?: boolean
}

/** `miadi-chronicle teams …`. Returns the exit code: 0 ok, 1 failed, 2 usage. */
export async function teamsMain(argv: string[], io: TeamsIO): Promise<number> {
  const env = io.env ?? process.env
  if (argv.includes("--help") || argv.includes("-h")) {
    io.out(TEAMS_USAGE)
    return 0
  }
  const catalog = loadTeams(env)
  const tenv = tmuxEnv(env)

  if (argv[0] === "new") {
    const positional: string[] = []
    let cwd = io.cwd ?? process.cwd()
    let launch: string | null = env.MIADI_TEAM_LAUNCH?.trim() || "claude"
    let detached = false
    let dryRun = false
    for (let index = 1; index < argv.length; index++) {
      const arg = argv[index]!
      if (arg === "--cwd") cwd = path.resolve(argv[++index] ?? "")
      else if (arg === "--launch") launch = argv[++index] ?? ""
      else if (arg === "--no-launch") launch = null
      else if (arg === "-d" || arg === "--detached") detached = true
      else if (arg === "--dry-run") dryRun = true
      else if (arg.startsWith("-")) {
        io.err(`Unknown option ${arg}\n\n${TEAMS_USAGE}`)
        return 2
      } else positional.push(arg)
    }
    if (positional.length !== 2) {
      io.err(`teams new needs a team id and a session name.\n\n${TEAMS_USAGE}`)
      return 2
    }
    let plan: NewSessionPlan
    try {
      if (!fs.statSync(cwd, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`Not a folder: ${cwd}`)
      plan = planNewSession(catalog, { team: positional[0]!, session: positional[1]!, cwd, launch, shell: launchShell(env) })
    } catch (error) {
      io.err(`${(error as Error).message}\n`)
      return 2
    }
    if (dryRun) {
      io.out(`${planText(plan)}\n`)
      return 0
    }
    try {
      await runNewSession(plan, tenv)
    } catch (error) {
      io.err(`${(error as Error).message}\n`)
      return 1
    }
    io.out(
      `${plan.session} is on ${teamLabel(plan.team)}, in ${plan.cwd}${plan.launch ? `, running ${plan.launch}` : ""}.\n` +
        `Its binding line will say "team": {"id": "${plan.team.id}", "source": "declared"}.\n`,
    )
    if (detached || io.tty === false) {
      io.out(`Attach: tmux attach -t ${plan.session}\n`)
      return 0
    }
    if (insideTmux(env)) {
      try {
        await tmux(["switch-client", "-t", `=${plan.session}:`], tenv)
      } catch (error) {
        io.err(`Created, but could not switch to it: ${(error as Error).message}\nAttach: tmux attach -t ${plan.session}\n`)
        return 1
      }
      return 0
    }
    const attached = spawnSync("tmux", ["attach-session", "-t", `=${plan.session}`], { stdio: "inherit", env: tenv })
    return attached.status === 0 ? 0 : 1
  }

  if (argv.length > 1) {
    io.err(`Unexpected ${argv.slice(1).join(" ")}\n\n${TEAMS_USAGE}`)
    return 2
  }
  const live = await liveSessionTeams(catalog, tenv)
  if (!argv[0]) {
    io.out(formatTeams(catalog, live))
    return catalog.error ? 1 : 0
  }
  const team = catalog.teams.find((t) => t.id === argv[0])
  if (!team) {
    io.err(catalog.error ? formatTeams(catalog, live) : `No team ${JSON.stringify(argv[0])}. Teams: ${catalog.teams.map((t) => t.id).join(", ")}\n`)
    return 1
  }
  const readme = readTeamsReadme(catalog)
  io.out(formatTeam(team, live.filter((s) => s.team.id === team.id), readme ? teamSection(readme, team.id) : undefined))
  return 0
}
