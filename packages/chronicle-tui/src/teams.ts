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

import { execFile, execFileSync, spawn, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { insideTmux, tmuxEnv } from "./sessions.js"
import { accountModels, formatAccountModels, jsonAccountModels, readAccountFacts, seatModel, shellAccountModels } from "./models.js"
import { ceremonyEnv, namedCeremonies, whyNotJoin, type NamedCeremony } from "./ceremony.js"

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

/**
 * Find a typed team id without making people reproduce the catalog's capitalization.
 * Exact ids win if a catalog contains case variants.
 */
export function teamById<T extends { id: string }>(teams: readonly T[], id: string): T | undefined {
  return teams.find((team) => team.id === id) ?? teams.find((team) => team.id.toLowerCase() === id.toLowerCase())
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
  const declared = facts.declared?.trim()
  if (declared) {
    const team = teamById(catalog.teams, declared)
    return { id: team?.id ?? declared, name: team?.name ?? null, source: "declared" }
  }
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

/**
 * A team's own words for what it is for: the first sentence of its README
 * section's "Desired outcome", without the date and the quotes around it, at
 * most `max` characters.
 */
export function teamSummary(section: string | undefined, max = 160): string | undefined {
  const line = section?.split("\n").find((l) => /^\s*-\s*\*\*Desired outcome/i.test(l))
  if (!line) return undefined
  let text = line
    .replace(/^\s*-\s*\*\*Desired outcome[^*]*\*\*\s*/i, "")
    .replace(/^\d{4}-\d{2}-\d{2},?\s*/, "")
    .replace(/[`*]/g, "")
    .replace(/^["“]\s*/, "")
  const end = /[.?!](?=["”]?(\s|$))/.exec(text)
  if (end) text = text.slice(0, end.index + 1)
  text = text.replace(/["”]+\.?$/, "").replace(/["”]+$/, "").trim()
  if (!text) return undefined
  if (text.length > max) text = `${text.slice(0, text.lastIndexOf(" ", max - 1)).replace(/[,;:]$/, "")}…`
  return text
}

/** `text` in lines of at most `width`, each after `indent`. */
function wrap(text: string, width: number, indent: string): string[] {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(indent + line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  if (line) lines.push(indent + line)
  return lines
}

/** Every team in a few lines each: its id, name and level, then what it is for in its own words. */
export function formatTeamList(catalog: TeamsCatalog, readme?: string): string {
  if (catalog.error) return `No teams list (${catalog.error}${catalog.file ? `: ${catalog.file}` : ""}). Name it with MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT.\n`
  const out = ["Teams (mct <id> reads one in full):", ""]
  for (const team of catalog.teams) {
    out.push(`${team.id.padEnd(4)}${team.name ?? "unnamed"}${team.level ? ` · ${team.level}` : ""}`)
    const summary = teamSummary(readme ? teamSection(readme, team.id) : undefined)
    if (summary) out.push(...wrap(summary, 84, "    "))
  }
  return `${out.join("\n")}\n`
}

/** Where miadi-run keeps its missions: `MIADI_RUN_HOME`, else ~/.miadi/missions. */
export function missionsHome(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_RUN_HOME?.trim() || path.join(os.homedir(), ".miadi", "missions")
}

/** The miadi-run script of the orchestration kit: `MIADI_RUN_SCRIPT`, else skills/miadi-run/miadi-run.mjs in the kit. */
export function miadiRunScript(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_RUN_SCRIPT?.trim() || path.join(env.MIADI_ORCHESTRATION_KIT_ROOT?.trim() || DEFAULT_KIT_ROOT, "skills", "miadi-run", "miadi-run.mjs")
}

/** A mission id as miadi-run writes it: `<prompt>.v<N>`, one folder name. */
export const MISSION_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}\.v\d+$/

export interface PreparedMission {
  id: string
  brief: string
  reference: string | null
}

/** A mission miadi-run prepared and nobody has launched or given yet; it refuses anything else. */
export function loadMission(env: NodeJS.ProcessEnv, id: string): PreparedMission {
  if (!MISSION_ID.test(id)) throw new Error(`${JSON.stringify(id)} is not a mission id: <prompt>.v<N>, as miadi-run prepare names it`)
  const file = path.join(missionsHome(env), id, "mission.json")
  let mission: { state?: string; prompt?: { brief?: string; reference?: string } }
  try {
    mission = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch {
    throw new Error(`No prepared mission ${id} (${file}). Prepare it first: miadi-run prepare --prompt <name> --version <N> --trace <trace-id> --episode <ref>`)
  }
  if (mission.state !== "prepared") throw new Error(`Mission ${id} is ${mission.state ?? "unreadable"}: a mission is launched or given once, a new run is a new prompt version.`)
  const brief = mission.prompt?.brief
  if (!brief || !fs.existsSync(brief)) throw new Error(`Mission ${id} names no brief that exists (${brief ?? "none"}).`)
  return { id, brief, reference: mission.prompt?.reference ?? null }
}

/** The seat's first prompt, as tide's companion opener words it: the brief names the pinned version and the command that reads it. */
export function missionPrimer(brief: string): string {
  return `Read ${brief} whole first; it says why you are opened.`
}

/**
 * A launch that runs the agent with permissions bypassed: the flag itself, or a launcher known to
 * carry it (`claudeyolo…`, and `miadia` and `miadia2` with their longer names, which are
 * `claudeyolochronicle` with every plugin added).
 */
const BYPASS_LAUNCH = /yolo|--dangerously-skip-permissions|^(miadia|miadicp|miadiclaudeallplugins)2?\b/

export function bypassesPermissions(launch: string | null | undefined): boolean {
  return Boolean(launch && BYPASS_LAUNCH.test(launch.trim()))
}

export interface TeamLaunch {
  launch: string
  /** It runs with permissions bypassed: a person is told before starting it. */
  bypass: boolean
}

/**
 * What a person may choose to start the agent with, first the one to offer first:
 * `MIADI_TEAM_LAUNCH`, then the comma list `MIADI_TEAM_LAUNCHES`, then `claude`. Names, never a
 * command line: anything else takes `--launch` in a terminal, and the cockpit starts only these.
 * Each is run by an interactive shell, which on gaia takes ten seconds, so a host names them
 * rather than having its shell asked each time.
 */
export function teamLaunches(env: NodeJS.ProcessEnv = process.env): TeamLaunch[] {
  const names = [env.MIADI_TEAM_LAUNCH, ...(env.MIADI_TEAM_LAUNCHES ?? "").split(","), "claude"]
    .map((name) => name?.trim() ?? "")
    .filter((name) => /^[A-Za-z0-9][A-Za-z0-9._+-]{0,79}$/.test(name))
  return [...new Set(names)].map((launch) => ({ launch, bypass: bypassesPermissions(launch) }))
}

export interface TeamChoice extends TeamDefinition {
  /** What the team is for, in its own words (`teamSummary`). */
  summary: string | null
}

export interface TeamChoices {
  file: string | null
  error?: TeamsCatalog["error"]
  teams: TeamChoice[]
  launches: TeamLaunch[]
}

/** What a start is chosen from, in a browser or a cockpit. `mct list --json` prints it. */
export function teamChoices(env: NodeJS.ProcessEnv = process.env, catalog: TeamsCatalog = loadTeams(env)): TeamChoices {
  const readme = readTeamsReadme(catalog)
  return {
    file: catalog.file,
    ...(catalog.error ? { error: catalog.error } : {}),
    teams: catalog.teams.map((team) => ({ ...team, summary: teamSummary(readme ? teamSection(readme, team.id) : undefined) ?? null })),
    launches: teamLaunches(env),
  }
}

/** `<topic>-<yyMMddHHmm>` in the reader's clock, the form `mctdraft` leaves a name in. */
export function sessionMinute(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0")
  return `${two(now.getFullYear() % 100)}${two(now.getMonth() + 1)}${two(now.getDate())}${two(now.getHours())}${two(now.getMinutes())}`
}

/** The name a person typed as a session name: spaces become dashes, and it ends in the minute unless it ends in one already. */
export function withMinute(typed: string, minute: string): string {
  const name = typed.trim().replace(/\s+/g, "-").replace(/-+$/, "")
  if (!name) return ""
  return /-\d{10}$/.test(name) ? name : `${name}-${minute}`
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
export async function liveSessionTeams(catalog: TeamsCatalog, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<{ session: string; team: TeamAssignment; cwd: string | null }[]> {
  let out: string
  try {
    out = await tmux(["list-panes", "-a", "-F", "#{session_name}\t#{@miadi-team}\t#{pane_current_path}"], env)
  } catch {
    return []
  }
  return parseSessionFacts(out).map((facts) => ({ session: facts.session, team: resolveTeam(catalog, facts), cwd: facts.cwd ?? null }))
}

export interface NewSessionPlan {
  team: TeamDefinition
  session: string
  cwd: string
  /** What the pane runs, or null for a shell alone. */
  launch: string | null
  /** The launch with the session's name and Remote Control, as the pane's shell runs it. */
  agent: string | null
  /** The file the primer prompt is pasted from once the agent is ready, when there is one. */
  primerFile: string | null
  /** The ceremonies its agent takes part in, when the launch names any. */
  ceremonies?: NamedCeremony[]
  commands: string[][]
}

/** Where primer prompts are kept, one file per session started: `MIADI_PRIMERS_DIR`, else ~/.miadi/primers. */
export function primersDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_PRIMERS_DIR?.trim() || path.join(os.homedir(), ".miadi", "primers")
}

/** `<session>-<yyyyMMddHHmmss>.md` in `dir`, so a name used again keeps the earlier primer. */
export function primerPath(dir: string, session: string, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:T]/g, "").slice(0, 14)
  return path.join(dir, `${session}-${stamp}.md`)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * The session id the draft gave its agent before it was sent (Episode 548, D7): `MIADI_DRAFT_SESSION_ID`
 * in this shell, else in the environment of the tmux session it runs in, which is where tide's restore
 * puts it back after a reboot. Null when there is none, when it is not a UUID, or when a Claude Code
 * conversation already has it: a second send from the same draft starts a session of its own.
 */
export function draftSessionId(
  env: NodeJS.ProcessEnv = process.env,
  readTmux: () => string = () => execFileSync("tmux", ["show-environment", "MIADI_DRAFT_SESSION_ID"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
  projects: string = path.join(os.homedir(), ".claude", "projects"),
): string | null {
  let id = env.MIADI_DRAFT_SESSION_ID?.trim() ?? ""
  if (!id && env.TMUX) {
    try {
      id = readTmux().trim().match(/^MIADI_DRAFT_SESSION_ID=(.+)$/m)?.[1]?.trim() ?? ""
    } catch {
      id = ""
    }
  }
  if (!UUID.test(id)) return null
  const used = fs.readdirSync(projects, { withFileTypes: true })
    .some((dir) => dir.isDirectory() && fs.existsSync(path.join(projects, dir.name, `${id}.jsonl`)))
  return used ? null : id
}

export const shellQuote = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`)

/** The shell the pane runs the launch in: `$SHELL` when it names one, else bash. Interactive, so the person's aliases are there. */
export function launchShell(env: NodeJS.ProcessEnv = process.env): string {
  const shell = env.SHELL?.trim()
  return shell && path.isAbsolute(shell) && /^[\w./-]+$/.test(shell) ? shell : "bash"
}

/**
 * The tmux commands that start `session` on `teamId`: the session, its team
 * declared, then the agent started in its pane. The pane keeps a shell after
 * the agent exits, so its last screen stays readable.
 *
 * The agent options are Claude Code's own launch flags, appended to the launch:
 * `-n <session>` (what /rename does, unless `name` is false) and
 * `--remote-control <session>` (what /remote-control does). The primer is not
 * on the command line: a launcher such as `claude "$@" --dangerously-skip-permissions`
 * would put its own flags after it, and tide's restore relaunches the command
 * line. `primeWhenReady` pastes it once the agent is up.
 */
export function planNewSession(
  catalog: TeamsCatalog,
  options: {
    team: string
    session: string
    cwd: string
    launch: string | null
    shell?: string
    name?: boolean
    remote?: boolean
    primerFile?: string | null
    /** The id `mctdraft` gave the draft this session comes from: `--session-id`, for Claude Code only. */
    sessionId?: string | null
    /** Exported for the agent alone, so its binding line names the mission (MIADI_RUN_MISSION); with no launch, for the shell. */
    agentEnv?: Record<string, string>
    /** Claude Code's `--model`, appended to the launch (jgwill/Miadi#1081). */
    model?: string | null
    /** The ceremonies its agent takes part in, exported for the agent as the mission is (jgwill/Miadi#1124). */
    ceremonies?: NamedCeremony[]
  },
): NewSessionPlan {
  if (catalog.error) throw new Error(`No teams list (${catalog.error}${catalog.file ? `: ${catalog.file}` : ""}). Name it with MIADI_TEAMS_FILE or MIADI_ORCHESTRATION_KIT_ROOT.`)
  const team = teamById(catalog.teams, options.team)
  if (!team) throw new Error(`No team ${JSON.stringify(options.team)} in ${catalog.file}. Teams: ${catalog.teams.map((t) => t.id).join(", ")}`)
  if (!TEAM_ID.test(team.id)) throw new Error(`${JSON.stringify(team.id)} is not a team id tmux can hold`)
  if (!NEW_SESSION_NAME.test(options.session)) {
    throw new Error(`A session name is a letter or digit, then letters, digits, _ @ + -, at most 200 (tmux turns : and . into _): ${JSON.stringify(options.session)}`)
  }
  if (!path.isAbsolute(options.cwd)) throw new Error(`The folder must be absolute: ${options.cwd}`)
  // tmux reads -c as a format, so #{…} and #(…) in a folder's name would not stay its name.
  if (options.cwd.includes("#")) throw new Error(`A folder with # in its name cannot be given to tmux: ${options.cwd}`)
  const target = `=${options.session}:`
  const commands = [
    ["tmux", "new-session", "-d", "-s", options.session, "-c", options.cwd],
    ["tmux", "set-option", "-t", target, "@miadi-team", team.id],
  ]
  const launch = options.launch?.trim() || null
  const primerFile = options.primerFile ?? null
  const model = options.model?.trim() || null
  if (model && !launch) throw new Error("--model needs an agent: leave out --no-launch.")
  if (model && options.name === false) throw new Error("--model is a Claude Code launch flag; an agent started with --no-name is not Claude Code.")
  if (model && !/^[A-Za-z0-9][A-Za-z0-9._:\[\]-]*$/.test(model)) throw new Error(`Not a model id: ${JSON.stringify(model)}`)
  // Claude Code starts Code Mode only without Remote Control (measured 2026-11-22, jgwill/Miadi#1081):
  // refuse the pair instead of starting a seat that silently runs without the mode it was asked for.
  if (options.remote && options.agentEnv?.CLAUDE_CODE_EXPERIMENTAL_CODE_MODE) {
    throw new Error("Code Mode (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE) does not start with Remote Control: add --no-remote (mctgo turns Remote Control on).")
  }
  if (!launch && (options.remote || primerFile)) throw new Error("Remote Control and a primer prompt need an agent: leave out --no-launch.")
  const agentEnv = { ...options.agentEnv, ...ceremonyEnv(options.ceremonies ?? []) }
  const names = Object.keys(agentEnv)
  for (const key of names) if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) throw new Error(`Not an environment name: ${key}`)
  const exports = names.map((key) => `export ${key}=${shellQuote(agentEnv[key]!)}; `).join("")
  const shell = options.shell ?? launchShell()
  let agent: string | null = null
  if (!launch && names.length) {
    // A shell alone keeps what --env names: an agent started in it by hand inherits it (mctshcodemode,
    // CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 and ANTHROPIC_MODEL, jgwill/Miadi#1081).
    commands.push(["tmux", "respawn-pane", "-k", "-t", target, "-c", options.cwd, `${shell} -c ${shellQuote(`${exports}exec ${shell} -i`)}`])
  }
  if (launch) {
    const words = [launch]
    if (options.name !== false) words.push("-n", shellQuote(options.session))
    if (options.remote) words.push("--remote-control", shellQuote(options.session))
    if (model) words.push("--model", shellQuote(model))
    if (options.sessionId && options.name !== false) {
      if (!UUID.test(options.sessionId)) throw new Error(`Not a session id: ${JSON.stringify(options.sessionId)}`)
      words.push("--session-id", options.sessionId)
    }
    agent = words.join(" ")
    // Set for the agent and unset before the shell that follows it, so an agent started by hand later is not the mission's.
    const unsets = names.length ? `; unset ${names.join(" ")}` : ""
    commands.push(["tmux", "respawn-pane", "-k", "-t", target, "-c", options.cwd, `${shell} -ic ${shellQuote(`${exports}${agent}${unsets}; exec ${shell} -i`)}`])
  }
  return { team, session: options.session, cwd: options.cwd, launch, agent, primerFile, ...(options.ceremonies?.length ? { ceremonies: options.ceremonies } : {}), commands }
}

/** The commands as a person would type them. */
export function planText(plan: NewSessionPlan): string {
  return plan.commands.map((command) => command.map(shellQuote).join(" ")).join("\n")
}

/** Sixteen hex characters naming what a plan does, so a confirm can start what was shown and no other plan. */
export function planFingerprint(plan: NewSessionPlan, primer: string | null): string {
  return createHash("sha256")
    .update(JSON.stringify([plan.team.id, plan.session, plan.cwd, plan.agent, primer, ...(plan.ceremonies ?? [])]))
    .digest("hex")
    .slice(0, 16)
}

/** What `mct new --json` answers: the plan, why not, or the pane that now runs it. */
export interface NewSessionAnswer {
  state: "ready" | "refused" | "changed" | "started"
  reason?: string
  team?: { id: string; name: string | null }
  session?: string
  cwd?: string
  launch?: string | null
  agent?: string | null
  bypass?: boolean
  remote?: boolean
  primer?: boolean
  ceremonies?: NamedCeremony[]
  commands?: string[]
  fingerprint?: string
  pane?: string | null
  primer_file?: string | null
}

export function planAnswer(state: NewSessionAnswer["state"], plan: NewSessionPlan, primer: string | null, remote: boolean): NewSessionAnswer {
  return {
    state,
    team: { id: plan.team.id, name: plan.team.name },
    session: plan.session,
    cwd: plan.cwd,
    launch: plan.launch,
    agent: plan.agent,
    bypass: bypassesPermissions(plan.launch),
    remote,
    primer: primer !== null,
    ...(plan.ceremonies ? { ceremonies: plan.ceremonies } : {}),
    commands: plan.commands.map((command) => command.map(shellQuote).join(" ")),
    fingerprint: planFingerprint(plan, primer),
  }
}

/** A path as a person writes it: `~` and `~/x` are their home. */
export function expandHome(dir: string, home: string = os.homedir()): string {
  return dir === "~" ? home : dir.startsWith("~/") ? path.join(home, dir.slice(2)) : dir
}

export interface NewSessionChoices {
  team: string
  session: string
  cwd: string
  launch: string | null
  remote?: boolean
  name?: boolean
  primer?: string | null
  agentEnv?: Record<string, string>
  model?: string | null
  ceremonies?: NamedCeremony[]
  /** Take the id a `mctgo` draft in this shell or tmux session was given. Only the draft's own line should: the browser's form says false. */
  draft?: boolean
}

/** The plan these choices make, and the primer it pastes. Refuses by throwing, with the reason as its message. */
export function planChoices(catalog: TeamsCatalog, choices: NewSessionChoices, env: NodeJS.ProcessEnv = process.env, now: Date = new Date()): { plan: NewSessionPlan; primer: string | null } {
  if (!fs.statSync(choices.cwd, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`Not a folder: ${choices.cwd}`)
  const primer = choices.primer ?? null
  if (primer !== null && !primer.trim()) throw new Error("The primer prompt is empty.")
  const name = choices.name !== false
  let sessionId: string | null = null
  try {
    sessionId = name && choices.draft !== false ? draftSessionId(env) : null
  } catch {
    sessionId = null // no ~/.claude/projects to read: the agent picks its own id
  }
  const plan = planNewSession(catalog, {
    team: choices.team,
    session: choices.session,
    cwd: choices.cwd,
    launch: choices.launch,
    shell: launchShell(env),
    name,
    remote: choices.remote,
    primerFile: primer !== null ? primerPath(primersDir(env), choices.session, now) : null,
    sessionId,
    agentEnv: choices.agentEnv,
    model: choices.model,
    ceremonies: choices.ceremonies,
  })
  return { plan, primer }
}

/** The first pane of a session, once it exists. */
export async function firstPane(session: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<string | null> {
  try {
    return (await tmux(["list-panes", "-t", `=${session}:`, "-F", "#{pane_id}"], env)).split("\n")[0]?.trim() || null
  } catch {
    return null
  }
}

/**
 * Start what the plan says: its primer written, its tmux commands run, the helper that pastes the
 * primer once the agent is ready. Refuses a session that exists. Every way to start a session
 * comes through here: `mct new`, the browser's `N`, and the cockpit by way of `mct new --json`.
 */
export async function startNewSession(
  plan: NewSessionPlan,
  primer: string | null,
  options: {
    env?: NodeJS.ProcessEnv
    tenv?: NodeJS.ProcessEnv
    prime?: TeamsIO["prime"]
    mission?: { id: string; authorizedBy: string }
    /** Start the primer's helper under tmux, for a caller a service manager may restart: it must outlive that caller. */
    helperUnderTmux?: boolean
  } = {},
): Promise<{ pane: string | null }> {
  const env = options.env ?? process.env
  const tenv = options.tenv ?? tmuxEnv(env)
  if (plan.primerFile && primer !== null) {
    fs.mkdirSync(path.dirname(plan.primerFile), { recursive: true })
    // No last line break: pasted, it would sit in the prompt box after the text.
    fs.writeFileSync(plan.primerFile, primer.replace(/\s+$/, ""), { mode: 0o600 })
  }
  const since = Date.now()
  await runNewSession(plan, tenv)
  if (plan.primerFile) {
    if (options.prime) options.prime(plan.session, plan.primerFile, since, options.mission)
    else if (options.helperUnderTmux) await primerUnderTmux(plan.session, plan.primerFile, since, tenv)
    else spawnPrimer(plan.session, plan.primerFile, since, env, options.mission)
  }
  return { pane: await firstPane(plan.session, tenv) }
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
  let created = false
  try {
    for (const [, ...args] of plan.commands) {
      await tmux(args, env)
      created = true
    }
  } catch (error) {
    // Half a start is no start: the session this made a moment ago goes, so a refusal means nothing runs.
    if (created) await tmux(["kill-session", "-t", `=${plan.session}`], env).catch(() => undefined)
    throw error
  }
}

/** A tmux server answers here. A caller that is a service never starts one: it would hold the service's environment and die with it. */
export async function tmuxServerRuns(env: NodeJS.ProcessEnv = tmuxEnv()): Promise<boolean> {
  try {
    await tmux(["list-sessions", "-F", "#{session_name}"], env)
    return true
  } catch {
    return false
  }
}

/** The binding line: the capture root as the hooks resolve it, then `data/terminal_bindings.jsonl`. */
export function bindingsFile(env: NodeJS.ProcessEnv = process.env): string {
  for (const name of ["CLAUDE_SESSIONDATA_ROOT", "MIADI_SESSION_DIR", "MIADI_SESSIONDATA_ROOT", "SESSION_DATA_ROOT"]) {
    const value = env[name]?.trim()
    if (value) return path.join(value, "data", "terminal_bindings.jsonl")
  }
  return "/src/_sessiondata/data/terminal_bindings.jsonl"
}

/** An agent session started in tmux session `session` at or after `since` (ms), by the binding line's last 512 KB. */
export function agentStarted(file: string, session: string, since: number): boolean {
  let text: string
  try {
    const fd = fs.openSync(file, "r")
    try {
      const size = fs.fstatSync(fd).size
      const length = Math.min(size, 512 * 1024)
      const buf = Buffer.alloc(length)
      fs.readSync(fd, buf, 0, length, size - length)
      text = buf.toString("utf8")
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return false
  }
  for (const line of text.split("\n")) {
    if (!line.includes(session)) continue
    try {
      const entry = JSON.parse(line) as { event?: string; at?: string; tmux?: { session?: string } | null }
      if (entry.event === "session.start" && entry.tmux?.session === session && Date.parse(entry.at ?? "") >= since) return true
    } catch {}
  }
  return false
}

export interface PrimeOptions {
  session: string
  /** The primer, pasted whole. */
  file: string
  env?: NodeJS.ProcessEnv
  /** When the session was started (ms); an agent start before it is someone else's. */
  since?: number
  /** How long to wait for the binding line before trusting the screen alone, for an agent without the capture hooks. */
  bindingWaitMs?: number
  /** How long the screen must hold still. */
  stableMs?: number
  timeoutMs?: number
  pollMs?: number
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** A plain shell in the pane's foreground: the agent has not started, or has exited, and a paste would run as commands. */
export const SHELL_COMMAND = /^-?(ba|z|fi|da|k|c|tc|a)?sh$/

/** The agent is asking something with a list to choose from (trust this folder, accept this mode): an Enter would answer it. */
export const AGENT_DIALOG = /^[\s│|]*❯\s*\d+\.\s/m

/**
 * Paste the primer into the session's agent once it is ready, and press Enter.
 * Ready: its binding line says an agent session started there (or
 * `bindingWaitMs` passed), something other than a shell holds the pane's
 * foreground, no list is waiting for an answer, and its screen held still for
 * `stableMs`, digits aside, so a clock or a token count does not keep it waiting.
 * A pane left with its shell gets nothing: a first prompt pasted there would run
 * as commands (jgwill/Miadi#936). The paste is
 * bracketed, so a line break in the primer does not send it early. The outcome
 * is written beside the primer, `<file>.sent` or `<file>.failed`, with when and why.
 */
export async function primeWhenReady(options: PrimeOptions): Promise<{ sent: boolean; reason: string }> {
  const env = options.env ?? process.env
  const tenv = tmuxEnv(env)
  const since = options.since ?? Date.now()
  const bindingWaitMs = options.bindingWaitMs ?? (Number(env.MIADI_PRIMER_BINDING_WAIT_MS) || 90_000)
  const stableMs = options.stableMs ?? 2500
  const timeoutMs = options.timeoutMs ?? 300_000
  const pollMs = options.pollMs ?? 500
  const target = `=${options.session}:`
  const bindings = bindingsFile(env)
  const finish = (sent: boolean, reason: string) => {
    try {
      fs.writeFileSync(`${options.file}.${sent ? "sent" : "failed"}`, `${new Date().toISOString()} ${reason}\n`)
    } catch {}
    return { sent, reason }
  }
  const begun = Date.now()
  let started = false
  let last = ""
  let foreground = ""
  let asking = false
  let stableSince = Date.now()
  while (Date.now() - begun < timeoutMs) {
    await pause(pollMs)
    if (!(await sessionExists(options.session, tenv))) return finish(false, "the session is gone")
    // A few seconds of slack: the hook's clock and this one are read apart.
    started ||= agentStarted(bindings, options.session, since - 5000)
    if (!started && Date.now() - begun < bindingWaitMs) continue
    let screen: string
    try {
      foreground = (await tmux(["display-message", "-p", "-t", target, "#{pane_current_command}"], tenv)).trim()
      if (SHELL_COMMAND.test(foreground)) {
        stableSince = Date.now()
        continue
      }
      const shown = await tmux(["capture-pane", "-p", "-t", target], tenv)
      if (AGENT_DIALOG.test(shown)) {
        asking = true
        stableSince = Date.now()
        continue
      }
      asking = false
      screen = shown.replace(/\d/g, "")
    } catch {
      continue
    }
    if (screen !== last) {
      last = screen
      stableSince = Date.now()
      continue
    }
    if (Date.now() - stableSince < stableMs) continue
    try {
      const buffer = `mct-primer-${options.session}`
      await tmux(["load-buffer", "-b", buffer, options.file], tenv)
      await tmux(["paste-buffer", "-p", "-d", "-b", buffer, "-t", target], tenv)
      await pause(800)
      await tmux(["send-keys", "-t", target, "Enter"], tenv)
    } catch (error) {
      return finish(false, `tmux refused the paste: ${(error as Error).message}`)
    }
    return finish(true, started ? "sent after the agent started" : "sent on a still screen, no binding line seen")
  }
  const seconds = Math.round(timeoutMs / 1000)
  if (asking) return finish(false, `the agent was still asking a question after ${seconds}s, and the primer does not answer it`)
  if (SHELL_COMMAND.test(foreground)) return finish(false, `the pane held a shell after ${seconds}s, with no agent to give the primer to`)
  return finish(false, `the agent was not ready after ${seconds}s`)
}

/**
 * Start the primer's helper apart from this process, so `mct new -d` returns at
 * once and the primer still arrives. It keeps the person's environment: a
 * mission's `given` reads its keys from there or from the .env it names.
 */
export function spawnPrimer(
  session: string,
  file: string,
  since: number,
  env: NodeJS.ProcessEnv = process.env,
  mission?: { id: string; authorizedBy: string },
): void {
  const bin = fileURLToPath(new URL("./mct.js", import.meta.url))
  const args = [bin, "prime", session, file, String(since), ...(mission ? ["--mission", mission.id, "--authorized-by", mission.authorizedBy] : [])]
  spawn(process.execPath, args, { detached: true, stdio: "ignore", env }).unref()
}

/**
 * The primer's helper as a job of the tmux server: it outlives the caller, even one a service
 * manager restarts with its whole control group, and the agent still gets its first prompt.
 */
async function primerUnderTmux(session: string, file: string, since: number, tenv: NodeJS.ProcessEnv): Promise<void> {
  const bin = fileURLToPath(new URL("./mct.js", import.meta.url))
  const line = [process.execPath, bin, "prime", session, file, String(since)].map(shellQuote).join(" ")
  await tmux(["run-shell", "-b", `${line} >/dev/null 2>&1`], tenv)
}

/**
 * Record that the seat received the mission: `miadi-run given <mission> --session
 * <tmux session> --authorized-by <who>`, which checks the pinned version against
 * the provider and adds the execution observation. Its output is kept in
 * `<primer>.given`.
 */
export function recordGiven(env: NodeJS.ProcessEnv, file: string, session: string, mission: string, authorizedBy: string): boolean {
  const ran = spawnSync(process.execPath, [miadiRunScript(env), "given", mission, "--session", session, "--authorized-by", authorizedBy], {
    env,
    encoding: "utf8",
    timeout: 120_000,
  })
  const tail = `${ran.stdout ?? ""}${ran.stderr ?? ""}`.trim().split("\n").slice(-12).join("\n")
  try {
    fs.writeFileSync(`${file}.given`, `${new Date().toISOString()} exit ${ran.status ?? ran.error?.message}\n${tail}\n`)
  } catch {}
  return ran.status === 0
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
miadi-chronicle teams list                  every team in two or three lines: what it is for, in its own words
miadi-chronicle teams models [--json | --shell] [<model>...]
                                            the models this account can start a seat on, and why the others are left out
miadi-chronicle teams new <id> <session> ["primer prompt"] [--cwd <dir>] [--launch <command> | --no-launch]
                          [--model <id>] [--env NAME=value]... [--remote | --no-remote] [--prompt <text> | --prompt-file <file>]
                          [--mission <prompt>.v<N> --authorized-by <who>] [--ceremony <id>... [--role <role>]]
                          [--no-name] [-a | -d] [--dry-run]

A team is a group of agent sessions with a human lead and an agent lead, named
in jgwill/miadi-orchestration-kit: teams/teams.json for machines, teams/README.md
for people. Every agent session's team is written in its binding line
($MIADI_SESSION_DIR/data/terminal_bindings.jsonl, "team": {id, source}), and
the Tide cockpit shows it on the session's bar.

A session's team, in this order: declared (MIADI_TEAM in the agent's
environment, or the tmux session option @miadi-team), then the session's name
in a team's sessions, then its folder (the longest of a team's folders it is
in or below), then a team's name_patterns. Otherwise unassigned.

new        Start a tmux session on a team, with an agent in it:
             tmux new-session -d -s <session> -c <dir>
             tmux set-option -t =<session>: @miadi-team <id>
             tmux respawn-pane -k -t =<session>: "$SHELL -ic '<launch> -n <session>; exec $SHELL -i'"
           The team is declared before the agent starts, because the binding
           line reads it once, at the start. Then it attaches (inside tmux, it
           switches to it). An existing session is never touched.
  --cwd <dir>           where it works (default: this folder)
  --launch <command>    what starts the agent, run in an interactive shell so
                        aliases work (default: $MIADI_TEAM_LAUNCH, else claude)
  --no-launch           a shell alone, no agent
  --env NAME=value      exported for the agent alone and unset after it exits;
                        with --no-launch, exported in the shell, so an agent
                        started there inherits it; repeat it
                        (CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1, ANTHROPIC_MODEL=<id>)
  -a, --attach          attach once it starts (the default; it wins over an earlier -d)
  -d, --detached        do not attach: the session starts and you stay here
  --dry-run             print the commands, run nothing
  --json                answer as JSON for a program, and never attach: with
                        --dry-run the plan and its fingerprint, without it the
                        session started and its pane. A refusal is exit 4, and
                        a host with no tmux server is one: a service does not
                        start the tmux server.
  --expect <fingerprint>
                        start only the plan with this fingerprint (exit 4 and
                        the new plan otherwise)

  Claude Code's own launch flags, appended to the launch:
  -n <session>          always: the agent is named after its tmux session, as
                        /rename would (--no-name leaves it out, for an agent
                        that is not Claude Code)
  --model <id>          --model <id>: the model the agent starts on, an id
                        \`mct models\` lists or any other Claude Code takes
                        (opus is the latest Opus). A model this account cannot run (mct
                        models: on a Pro plan that cannot pay with usage credits,
                        Fable) starts the seat on the account's default instead,
                        with a note; so does --env ANTHROPIC_MODEL=<id>.
                        MIADI_TIDE_KEEP_MODEL=1 keeps it.
  --no-remote           no Remote Control, even after --remote (mctgo passes --remote
                        first): Code Mode, CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1, needs it
  --remote              --remote-control <session>: open the session to Remote
                        Control, as /remote-control would, so the Claude app
                        on a phone can take it
  (MIADI_DRAFT_SESSION_ID)
                        --session-id <uuid>: the id mctdraft chose for the
                        draft this session comes from, read from the shell or
                        its tmux session, never one a conversation already has
  --prompt <text>       a primer: the first prompt, kept in $MIADI_PRIMERS_DIR
  --prompt-file <file>  (default ~/.miadi/primers; - is standard input). A helper
                        waits until the agent has started (its binding line)
                        and its screen holds still, pastes it and presses Enter
                        (never into a shell or a question), then writes
                        <primer>.sent or <primer>.failed beside it. It is never
                        on the agent's command line, so tide's restore after a
                        reboot does not send it again. Any agent takes it.
                        Words after the session name are a primer too.
  --mission <prompt>.v<N>
                        start the seat on a mission miadi-run prepared: the
                        agent runs with MIADI_RUN_MISSION, so its binding line
                        names the mission; its primer is "Read <brief> whole
                        first", and the brief has it read the pinned prompt
                        version from the tracing provider. Once that is pasted,
                        miadi-run given records the seat (<primer>.given).
  --authorized-by <who> the person whose word starts the mission, as miadi-run
                        records it. Needed with --mission, never assumed.
  --ceremony <id>       the ceremony the session takes part in, by its whole id or
                        its address miadi-ceremony://<id>; repeat it for several.
                        It goes with a session that is resumed too:
                        --launch "claude --resume <session id>". Miadi is asked first,
                        with this account's key (MIADI_ACCOUNT_TOKEN): when a
                        ceremony is not open to it, or is closed, nothing starts
                        and the answer says why. The agent runs with
                        MIADI_CEREMONY, and its own hooks (the plugin
                        miadi-session-observability, for Claude Code) write its
                        participation at the start and change it at the end
                        (several ceremonies need the plugin 0.1.72). A place a
                        person suspended stays so: the session is told how to
                        take it again.
  --role <role>         what it does there, the same in each: worker (the default), witness,
                        coordinator or companion

The list is MIADI_TEAMS_FILE, else $MIADI_ORCHESTRATION_KIT_ROOT/teams/teams.json,
else ${DEFAULT_KIT_ROOT}/teams/teams.json. models.json beside it is the list of
models \`mct models\` offers.

With no team or no session on a terminal, \`mct new\` opens the chronicle browser's form for it:
choose the team, then the name, folder, agent, Remote Control and primer, and read the plan.
\`mct list --json\` prints the teams and what this host may launch.

A team does not change what the agent loads yet: every team starts with the
same launcher. Plugins per team are step P5 in the kit's teams/README.md.
`

export interface TeamsIO {
  /** Start the primer's helper (tests replace it). */
  prime?: (session: string, file: string, since: number, mission?: { id: string; authorizedBy: string }) => void
  out: (text: string) => void
  err: (text: string) => void
  env?: NodeJS.ProcessEnv
  cwd?: string
  tty?: boolean
  /** What `--prompt-file -` reads, for a test. Otherwise standard input. */
  stdin?: string
}

/** `miadi-chronicle teams …`. Returns the exit code: 0 ok, 1 failed, 2 usage. */
export async function teamsMain(argv: string[], io: TeamsIO): Promise<number> {
  const env = io.env ?? process.env
  const catalog = loadTeams(env)
  const tenv = tmuxEnv(env)
  // Not with --json: a first prompt may be the word --help, and a program never wants the usage.
  if ((argv.includes("--help") || argv.includes("-h")) && !argv.includes("--json")) {
    io.out(`${TEAMS_USAGE}\n${formatTeamList(catalog, readTeamsReadme(catalog))}`)
    return 0
  }
  if (argv[0] === "list") {
    if (argv.includes("--json")) {
      // With the models this account can start a seat on (`mct models`), for a cockpit's form.
      io.out(`${JSON.stringify({ ...teamChoices(env, catalog), models: jsonAccountModels(accountModels(env)) })}\n`)
      return catalog.error ? 1 : 0
    }
    io.out(formatTeamList(catalog, readTeamsReadme(catalog)))
    return catalog.error ? 1 : 0
  }

  // `mct models`: the models this account can start a seat on, for a person, a shell (fn_miadi.sh's
  // _mct_pick_model) or a program.
  if (argv[0] === "models") {
    const rest = argv.slice(1)
    const unknown = rest.find((arg) => arg.startsWith("-") && arg !== "--json" && arg !== "--shell")
    if (unknown || (rest.includes("--json") && rest.includes("--shell"))) {
      io.err(`usage: mct models [--json | --shell] [<model>...]\n`)
      return 2
    }
    const found = accountModels(env, rest.filter((arg) => !arg.startsWith("-")))
    io.out(rest.includes("--json") ? `${JSON.stringify(jsonAccountModels(found))}\n` : rest.includes("--shell") ? shellAccountModels(found) : formatAccountModels(found))
    return 0
  }

  // `mct prime <session> <file> [since]`: the helper `new` starts for a primer.
  if (argv[0] === "prime") {
    const [, session, file, since] = argv
    const flag = (name: string) => (argv.indexOf(name) > 0 ? argv[argv.indexOf(name) + 1] : undefined)
    const mission = flag("--mission")
    const authorizedBy = flag("--authorized-by")
    if (!session || !file || (mission && !authorizedBy)) {
      io.err("usage: mct prime <session> <primer file> [since ms] [--mission <id> --authorized-by <who>]\n")
      return 2
    }
    const outcome = await primeWhenReady({ session, file, env, since: since && /^\d+$/.test(since) ? Number(since) : undefined })
    ;(outcome.sent ? io.out : io.err)(`${outcome.reason}\n`)
    if (!outcome.sent) return 1
    if (mission && authorizedBy) return recordGiven(env, file, session, mission, authorizedBy) ? 0 : 1
    return 0
  }

  if (argv[0] === "new") {
    const positional: string[] = []
    let cwd = io.cwd ?? process.cwd()
    let launch: string | null = env.MIADI_TEAM_LAUNCH?.trim() || "claude"
    let detached = false
    let dryRun = false
    let name = true
    let remote = false
    let prompt: string | null = null
    let promptFile: string | null = null
    let missionId: string | null = null
    let authorizedBy: string | null = null
    let json = false
    let expect: string | null = null
    let model: string | null = null
    const ceremoniesGiven: string[] = []
    let role: string | null = null
    const userEnv: Record<string, string> = {}
    for (let index = 1; index < argv.length; index++) {
      const arg = argv[index]!
      if (arg === "--cwd") cwd = path.resolve(expandHome(argv[++index] ?? ""))
      else if (arg === "--model") model = argv[++index] ?? ""
      else if (arg === "--env") {
        const pair = argv[++index] ?? ""
        const eq = pair.indexOf("=")
        if (eq < 1) {
          io.err(`--env takes NAME=value, got ${JSON.stringify(pair)}\n`)
          return 2
        }
        userEnv[pair.slice(0, eq)] = pair.slice(eq + 1)
      }
      else if (arg === "--launch") launch = argv[++index] ?? ""
      else if (arg === "--no-launch") launch = null
      else if (arg === "--no-name") name = false
      else if (arg === "--remote") remote = true
      else if (arg === "--no-remote") remote = false
      else if (arg === "--prompt") prompt = argv[++index] ?? ""
      else if (arg === "--prompt-file") promptFile = argv[++index] ?? ""
      else if (arg === "--mission") missionId = argv[++index] ?? ""
      else if (arg === "--authorized-by") authorizedBy = argv[++index] ?? ""
      else if (arg === "--ceremony") ceremoniesGiven.push(argv[++index] ?? "")
      else if (arg === "--role") {
        const value = argv[index + 1]
        role = value && !value.startsWith("-") ? argv[++index]! : ""
      }
      else if (arg === "-d" || arg === "--detached") detached = true
      else if (arg === "-a" || arg === "--attach") detached = false
      else if (arg === "--dry-run") dryRun = true
      else if (arg === "--json") json = true
      else if (arg === "--expect") expect = argv[++index] ?? ""
      else if (arg.startsWith("-")) {
        io.err(`Unknown option ${arg}\n\n${TEAMS_USAGE}`)
        return 2
      } else positional.push(arg)
    }
    if (positional.length < 2) {
      // A person at a terminal gets the form; a program still gets the usage.
      if (io.tty === true && argv.length <= 2) {
        const bin = fileURLToPath(new URL("./bin.js", import.meta.url))
        const opened = spawnSync(process.execPath, [bin, "--new", ...positional.slice(0, 1)], { stdio: "inherit", env })
        return opened.status ?? 1
      }
      io.err(`teams new needs a team id and a session name.\n\n${TEAMS_USAGE}`)
      return 2
    }
    const refused = (reason: string): number => {
      io.out(`${JSON.stringify({ state: "refused", reason })}\n`)
      return 4
    }
    // A model this account cannot run would stop the seat at Claude Code's usage-credits question
    // before its first prompt: the seat starts on the account's default, and the note says so.
    const facts = model?.trim() || userEnv.ANTHROPIC_MODEL?.trim() ? readAccountFacts(env) : null
    if (facts && model?.trim()) {
      const chosen = seatModel(model.trim(), env, facts)
      if (chosen.note) io.err(`model ${chosen.note}\n`)
      model = chosen.model
    }
    if (facts && userEnv.ANTHROPIC_MODEL?.trim()) {
      const chosen = seatModel(userEnv.ANTHROPIC_MODEL.trim(), env, facts)
      if (chosen.note) io.err(`ANTHROPIC_MODEL ${chosen.note}\n`)
      userEnv.ANTHROPIC_MODEL = chosen.model
    }
    let plan: NewSessionPlan
    let primer: string | null = null
    let mission: PreparedMission | null = null
    let ceremonies: NamedCeremony[] = []
    try {
      if (role !== null && !role.trim()) throw new Error("--role requires a role: worker, witness, coordinator, or companion.")
      if (ceremoniesGiven.length) ceremonies = namedCeremonies(ceremoniesGiven, role)
      else if (role !== null) throw new Error("--role goes with --ceremony.")
      const words = positional.slice(2).join(" ")
      const sources = [prompt !== null, promptFile !== null, words !== "", missionId !== null].filter(Boolean).length
      if (sources > 1) throw new Error("One start: --prompt, --prompt-file, words after the session name, or --mission.")
      if (missionId !== null) {
        authorizedBy = authorizedBy?.trim() || null
        if (!authorizedBy) throw new Error("--mission needs --authorized-by <who>: the person whose word starts it. It is never assumed.")
        mission = loadMission(env, missionId)
        primer = missionPrimer(mission.brief)
      } else if (authorizedBy !== null) throw new Error("--authorized-by goes with --mission.")
      else if (promptFile === "-") primer = io.stdin !== undefined ? io.stdin : fs.readFileSync(0, "utf8")
      else primer = promptFile !== null ? fs.readFileSync(path.resolve(io.cwd ?? process.cwd(), promptFile), "utf8") : prompt ?? (words || null)
      const agentEnv: Record<string, string> = { ...userEnv, ...(mission ? { MIADI_RUN_MISSION: mission.id, ...(env.MIADI_RUN_HOME?.trim() ? { MIADI_RUN_HOME: env.MIADI_RUN_HOME.trim() } : {}) } : {}) }
      ;({ plan } = planChoices(catalog, { team: positional[0]!, session: positional[1]!, cwd, launch, name, remote, primer, agentEnv, model, ceremonies }, env))
    } catch (error) {
      if (json) return refused((error as Error).message)
      io.err(`${(error as Error).message}\n`)
      return 2
    }
    // One that refuses starts nothing: a session half in its ceremonies is not what was asked.
    const notJoined = (await Promise.all(ceremonies.map((one) => whyNotJoin(one, env)))).filter(Boolean).join("\n")
    if (notJoined) {
      if (json) return refused(notJoined)
      io.err(`${notJoined}\n`)
      return 1
    }
    const fingerprint = planFingerprint(plan, primer)
    if (json) {
      if (!(await tmuxServerRuns(tenv))) return refused("No tmux server runs on this host yet. Start one at a terminal, then try again.")
      if (await sessionExists(plan.session, tenv)) return refused(`tmux session ${plan.session} already exists`)
      if (dryRun) {
        io.out(`${JSON.stringify(planAnswer("ready", plan, primer, remote))}\n`)
        return 0
      }
    }
    if (expect !== null && expect !== fingerprint && !dryRun) {
      if (json) io.out(`${JSON.stringify(planAnswer("changed", plan, primer, remote))}\n`)
      else io.err(`The plan changed: its fingerprint is ${fingerprint}, not ${expect}.\n`)
      return 4
    }
    if (dryRun) {
      io.out(
        `${planText(plan)}\n` +
          (plan.primerFile ? `# then the primer, written to ${plan.primerFile}, is pasted once the agent is ready: ${JSON.stringify(primer)}\n` : "") +
          (mission ? `# then: miadi-run given ${mission.id} --session ${plan.session} --authorized-by ${JSON.stringify(authorizedBy)}\n` : "") +
          (detached ? `# it stays detached: tmux attach -t ${plan.session}\n` : "# then it attaches\n"),
      )
      return 0
    }
    let pane: string | null = null
    try {
      ;({ pane } = await startNewSession(plan, primer, {
        env,
        tenv,
        prime: io.prime,
        mission: mission && authorizedBy ? { id: mission.id, authorizedBy } : undefined,
        helperUnderTmux: json,
      }))
    } catch (error) {
      if (json) {
        io.out(`${JSON.stringify({ ...planAnswer("refused", plan, primer, remote), reason: (error as Error).message })}\n`)
        return 1
      }
      io.err(`${(error as Error).message}\n`)
      return 1
    }
    if (json) {
      io.out(`${JSON.stringify({ ...planAnswer("started", plan, primer, remote), pane, primer_file: plan.primerFile })}\n`)
      return 0
    }
    io.out(
      `${plan.session} is on ${teamLabel(plan.team)}, in ${plan.cwd}${plan.agent ? `, running ${plan.launch}` : ", a shell alone"}.\n` +
        `Its binding line will say "team": {"id": "${plan.team.id}", "source": "declared"}.\n` +
        (plan.agent && name ? `The agent is named ${plan.session}.\n` : "") +
        (remote ? `Remote Control is on, named ${plan.session}: the Claude app lists it once the agent is up.\n` : "") +
        (plan.primerFile ? `The primer (${plan.primerFile}) is pasted once the agent is ready; ${path.basename(plan.primerFile)}.sent says when.\n` : "") +
        ceremonies.map((one) => `It takes part in miadi-ceremony://${one.id} as ${one.role}: its binding line will say session.ceremony, once its hooks have written its participation.\n`).join("") +
        (mission ? `It starts mission ${mission.id}; ${path.basename(plan.primerFile ?? "")}.given keeps what miadi-run given recorded.\n` : ""),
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
  const team = teamById(catalog.teams, argv[0])
  if (!team) {
    io.err(catalog.error ? formatTeams(catalog, live) : `No team ${JSON.stringify(argv[0])}. Teams: ${catalog.teams.map((t) => t.id).join(", ")}\n`)
    return 1
  }
  const readme = readTeamsReadme(catalog)
  io.out(formatTeam(team, live.filter((s) => s.team.id === team.id), readme ? teamSection(readme, team.id) : undefined))
  return 0
}
