/**
 * Which team each tmux session belongs to, by the kit's own list (jgwill/Miadi#817).
 *
 * The list is `teams/teams.json` in jgwill/miadi-orchestration-kit, the same file
 * the binding line reads for every agent session (jgwill/miadi-orchestration-kit#56).
 * This module reads it by the binding line's contract and resolves a session by the
 * binding line's rules, in the same order, so the cockpit and the binding line agree:
 *
 *   1. declared   the tmux session option `@miadi-team`
 *   2. session    the session's name is in a team's `sessions`
 *   3. folder     the session's folder is a team's folder or below it; the longest wins
 *   4. name       a team's `name_patterns` regular expression matches the session's name
 *   otherwise     unassigned
 *
 * Two differences, both from where the server stands. The binding line also takes a
 * declared team from `MIADI_TEAM` in the agent's own environment; a server cannot see
 * an agent's environment, so only the tmux option declares here. And the binding line
 * matches on the agent session's name too; here a session is named by tmux alone, and
 * its folder is its first pane's. The binding line calls rule 4 `name`; this module's
 * answers call it `name_pattern`.
 *
 * Where the list is: `MIADI_TEAMS_FILE`, else `$MIADI_ORCHESTRATION_KIT_ROOT/teams/teams.json`,
 * else the kit's checkout on gaia when it exists. The :3335 service carries
 * `MIADI_ORCHESTRATION_KIT_ROOT` (checked 2026-10-19).
 *
 * A change made from the cockpit sets the tmux option (`setSessionTeam` in @miadi/tide)
 * and is written, one JSON line per change, to `team-assignments.jsonl` in the factory
 * folder. That ledger is how the names we give sessions can be read back later.
 */

import fs from "node:fs"
import path from "node:path"

/** The kit's checkout on gaia, used only when no variable names the list and the path exists. */
export const DEFAULT_KIT_ROOT = "/workspace/repos/jgwill/miadi-orchestration-kit"
export const TEAM_LEDGER = "team-assignments.jsonl"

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

export type TeamSummary = Pick<TeamDefinition, "id" | "name" | "level" | "human_lead" | "agent_lead">

export type TeamSource =
  | "declared"
  | "session"
  | "folder"
  | "name_pattern"
  | "no rule matched"
  | "no teams file"
  | "unreadable teams file"

export interface TeamAssignment {
  id: string
  name: string | null
  source: TeamSource
}

export interface TeamsCatalog {
  /** The list that was read, or null when none was found. */
  file: string | null
  teams: TeamDefinition[]
  /** Set when there is no list to resolve with; every undeclared session then answers it as its source. */
  error?: "no teams file" | "unreadable teams file"
}

/** What a session offers the rules. */
export interface SessionFacts {
  session: string
  cwd?: string | null
  /** The `@miadi-team` session option. */
  declared?: string | null
  /** An agent session's own name, when the caller knows one; the binding line matches it too. */
  agentName?: string | null
}

/** The path of the teams list, or null when no variable names one and the kit's checkout is absent. */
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

/** The teams list as data. A file that is missing answers "no teams file"; one that does not parse, "unreadable teams file". */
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
    body = fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")
  } catch {
    return { file, teams: [], error: "no teams file" }
  }
  try {
    return parseTeams(JSON.parse(body), file)
  } catch {
    return { file, teams: [], error: "unreadable teams file" }
  }
}

export function teamsSummary(catalog: TeamsCatalog): TeamSummary[] {
  return catalog.teams.map(({ id, name, level, human_lead, agent_lead }) => ({ id, name, level, human_lead, agent_lead }))
}

export function teamName(catalog: TeamsCatalog, id: string): string | null {
  return catalog.teams.find((t) => t.id === id)?.name ?? null
}

/** A pattern jq could not compile makes the binding line answer "unreadable"; here it is skipped, and the other rules still answer. */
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
  if (declared) return { id: declared, name: teamName(catalog, declared), source: "declared" }
  if (catalog.error) return { id: "unassigned", name: null, source: catalog.error }

  const names = [facts.session, facts.agentName ?? ""].filter((n) => n !== "")
  const bySession = catalog.teams.find((t) => t.sessions.some((s) => names.includes(s)))
  if (bySession) return { id: bySession.id, name: bySession.name, source: "session" }

  const cwd = facts.cwd ?? ""
  let byFolder: { team: TeamDefinition; length: number } | null = null
  if (cwd !== "") {
    for (const team of catalog.teams) {
      for (const folder of team.folders) {
        if (cwd !== folder && !cwd.startsWith(`${folder}/`)) continue
        // jq sorts by length, longest first, and keeps the list's order among equals: the first team wins a tie.
        if (!byFolder || folder.length > byFolder.length) byFolder = { team, length: folder.length }
      }
    }
  }
  if (byFolder) return { id: byFolder.team.id, name: byFolder.team.name, source: "folder" }

  const byName = catalog.teams.find((t) => t.name_patterns.some((p) => names.some((n) => matches(p, n))))
  if (byName) return { id: byName.id, name: byName.name, source: "name_pattern" }

  return { id: "unassigned", name: null, source: "no rule matched" }
}

/** Each session's team, keyed by session name. */
export function assignTeams(catalog: TeamsCatalog, sessions: SessionFacts[]): Record<string, TeamAssignment> {
  const out: Record<string, TeamAssignment> = {}
  for (const s of sessions) out[s.session] = resolveTeam(catalog, s)
  return out
}

/** Who changed a session's team. */
export type TeamChangeActor =
  | { kind: "person"; id: string; name: string }
  | { kind: "tailnet"; id: string; name: string }
  | { kind: "writer token" }

export interface TeamChange {
  session: string
  team: TeamAssignment
  previous: TeamAssignment | null
  by: TeamChangeActor
  /** The change is a new session started on the team: where, and what it runs. `account` is named when it is not the service's own (jgwill/Miadi#1301). */
  started?: { cwd: string; launch: string | null; bypass: boolean; remote: boolean; primer: boolean; account?: string }
  /** An agent started it through the start_sessions grant of this person (jgwill/Miadi#1203). */
  on_behalf_of?: { person_id: string; through: "agent of" }
}

/** Append one change to the ledger in `dir`. Returns the line written. */
export function recordTeamChange(dir: string, change: TeamChange, now: Date = new Date()): string {
  const line = JSON.stringify({ at: now.toISOString(), ...change })
  fs.mkdirSync(dir, { recursive: true })
  fs.appendFileSync(path.join(dir, TEAM_LEDGER), `${line}\n`, { mode: 0o640 })
  return line
}
