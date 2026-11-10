/**
 * One agent session as a person or an agent reads it through
 * GET /api/session and GET /api/session/{id} (jgwill/Miadi#746).
 *
 * The join is the one `@miadi/hooks-interpreter` already makes for an
 * episode's sessions (app/chronicle/lib/episodeSessions.ts): the binding line,
 * the live registry and the witness inventory, by session id. Nothing here
 * builds another join.
 *
 * What a session view keeps apart, as #746 asks:
 * - `record` (what the inventory keeper wrote, dated by its file) and `live`
 *   (what the registry says now). An idle pane may still hold active work.
 * - `work_status` (the record's), `runtime_status` (the process's) and
 *   `closure_status` (the ending proposed or decided for it).
 *
 * Paths, cwd, argv, pid and transcript paths never leave the host. The
 * session's name and pane are operator data: the routes ask the write tier.
 */
import { readFileSync } from "node:fs"
import { sessionJoins, type InventoryCapability, type InventoryItem, type InventoryRelated, type SessionJoin } from "@miadi/hooks-interpreter"
import { missionHome, missionLinkInputsOf, readMissionRecords, type MissionRecord } from "@miadi/llmops/missions"
import { sessionDataRoot, sessionInventoryDir } from "@/app/chronicle/lib/episodeSessions"

export type RuntimeStatus = "running" | "ended" | "not_running"

export interface SessionDisposition {
  /** a exit · b complete then exit · c record only */
  proposed?: string
  decided?: string
  reason?: string
  decided_by?: string
  decided_at?: string
}

export interface SessionTeamFit {
  team?: string
  name?: string
  decided_by?: string
  responsibility?: string
  measured_at?: string
}

export interface SessionView {
  session_id: string
  ref: string
  agent?: string
  name?: string
  host?: string
  /** What the session was asked to do: the record's mission, else the miadi-run prompt that started it. */
  intention: string | null
  mission?: { prompt?: string; name?: string; version?: number; trace?: string; episode?: string }
  /** One of the five circles (jgwill/Miadi#815) when the record names one; none is assigned by inference. */
  accountable_circle: string | null
  /** The legacy T1–T7 team, kept during the move to the five circles. */
  team: { id: string; source?: string } | null
  team_fit?: SessionTeamFit
  episode: { folder: string; number?: number; title?: string; source?: string } | null
  /**
   * Every episode the session is related to, each as its source writes it: the folders the
   * binding line bound it to, then the record's `related.episodes` (miadi-chronicle://<n>).
   */
  episodes: string[]
  /**
   * The miadi-run missions the session belongs to (jgwill/Miadi#993): from the mission records
   * (`~/.miadi/missions`, the seat a mission was given to, the sessions that signed its events),
   * then the ones only the inventory record names.
   */
  missions: SessionMissionView[]
  repo?: string
  /** The record's `links.trace`: each commit the session made, `owner/repo@sha`. */
  commits: string[]
  /** What the record says the session's purpose stands on: episodes, issues, circles, ceremonies, foundations, sessions. */
  related?: InventoryRelated
  /** What the record says the session did with each capability (`uses`, `revises`, `brings-into-being`). */
  capabilities?: InventoryCapability[]
  /** What the session started from: miadi-review:<uuid>, issue refs, files by name. */
  evidence: string[]
  review_refs: string[]
  work_status: string
  runtime_status: RuntimeStatus
  closure_status: string
  first_seen?: string
  last_seen?: string
  last_event?: string
  events: number
  live: { tmux_session?: string; pane_id?: string; status?: string; updated_at?: string } | null
  record: {
    status?: string
    mission?: string
    date?: string
    modified_at: string
    work_completed?: InventoryItem[]
    held_decisions?: InventoryItem[]
    next_steps?: InventoryItem[]
    disposition?: SessionDisposition
    tmux_session_name?: string
  } | null
}

export interface SessionMissionView {
  /** `<miadiRun prompt>.v<N>` */
  id: string
  /** received (given to it), signed (it wrote one of the mission's events), fork-of, named-after, or what the record wrote */
  how: string
  /** for fork-of: the parent session */
  of?: string
  /** where the link was read: a mission record on this host, or only the session's inventory record */
  source: "mission_record" | "inventory_record"
  /** the mission record's state (prepared, launched, …) */
  state?: string
  episode?: string
  given_at?: string
}

export interface SessionListOptions {
  episode?: string
  liveOnly?: boolean
  team?: string
  status?: string
  q?: string
  limit?: number
  sessionIds?: string[]
}

export interface SessionListView {
  sessions: SessionView[]
  count: number
  total: number
  read_at: string
  error?: string
}

/** The five accountable circles of jgwill/Miadi#815. */
export const CIRCLE_IDS = ["story", "stewardship", "engineering", "evaluation", "continuity"] as const

/**
 * The circle an inventory record names in its `circle` field. The join's
 * snapshot does not carry it, so the record is read once more by its path; a
 * value outside the five is not a circle.
 */
function circleOf(path: string | undefined): string | null {
  if (!path) return null
  try {
    const c = (JSON.parse(readFileSync(path, "utf8")) as { circle?: unknown }).circle
    return typeof c === "string" && (CIRCLE_IDS as readonly string[]).includes(c) ? c : null
  } catch {
    return null
  }
}

const DISPOSITION_LABEL: Record<string, string> = { a: "exit", b: "complete_then_exit", c: "record_only" }

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v : undefined
}

function dispositionOf(raw: unknown): SessionDisposition | undefined {
  if (!raw || typeof raw !== "object") return undefined
  const d = raw as Record<string, unknown>
  const out: SessionDisposition = {
    ...(str(d.proposed) ? { proposed: str(d.proposed) } : {}),
    ...(str(d.decided) ? { decided: str(d.decided) } : {}),
    ...(str(d.reason) ? { reason: str(d.reason) } : {}),
    ...(str(d.decided_by) ? { decided_by: str(d.decided_by) } : {}),
    ...(str(d.decided_at) ? { decided_at: str(d.decided_at) } : {}),
  }
  return Object.keys(out).length ? out : undefined
}

function teamFitOf(raw: unknown): SessionTeamFit | undefined {
  if (!raw || typeof raw !== "object") return undefined
  const f = raw as Record<string, any>
  const team = f.team && typeof f.team === "object" ? f.team : null
  const out: SessionTeamFit = {
    ...(str(team?.id) ? { team: team.id } : {}),
    ...(str(team?.name) ? { name: team.name } : {}),
    ...(str(f.decided_by) ? { decided_by: f.decided_by } : {}),
    ...(str(f.responsibility) ? { responsibility: f.responsibility } : {}),
    ...(str(f.measured_at) ? { measured_at: f.measured_at } : {}),
  }
  return Object.keys(out).length ? out : undefined
}

function closureOf(disposition: SessionDisposition | undefined, ended: boolean): string {
  if (disposition?.decided) return `decided:${DISPOSITION_LABEL[disposition.decided] ?? disposition.decided}`
  if (disposition?.proposed) return `proposed:${DISPOSITION_LABEL[disposition.proposed] ?? disposition.proposed}`
  return ended ? "ended_without_decision" : "open"
}

/** Drop absolute paths from a free reference: a file keeps its name only. */
function redactRef(ref: string): string {
  return ref.replace(/^file:(\/[^#]*\/)?([^/#]+)/, "file:$2")
}

const episodeAddressOf = (ref: string | undefined): string | undefined =>
  !ref ? undefined : /^\d+$/.test(ref.trim()) ? `miadi-chronicle://${ref.trim()}` : ref.trim()

function missionsOf(join: SessionJoin, records: ReadonlyMap<string, MissionRecord>): SessionMissionView[] {
  const out: SessionMissionView[] = []
  for (const link of join.missions ?? []) {
    const record = records.get(link.id)
    const episode = episodeAddressOf(record?.episode?.ref)
    const given = link.how === "received" && record?.launch?.claude_session_id === join.session_id ? record.launch.at : null
    out.push({
      id: link.id,
      how: link.how,
      ...(link.of ? { of: link.of } : {}),
      source: "mission_record",
      ...(record?.state ? { state: record.state } : {}),
      ...(episode ? { episode } : {}),
      ...(given ? { given_at: given } : {}),
    })
  }
  for (const m of join.inventory?.missions ?? []) {
    if (out.some((x) => x.id === m.id)) continue
    out.push({ id: m.id, how: m.how ?? "named", source: "inventory_record", ...(m.episode ? { episode: m.episode } : {}), ...(m.given_at ? { given_at: m.given_at } : {}) })
  }
  return out
}

export function sessionViewOf(join: SessionJoin, missionRecords: ReadonlyMap<string, MissionRecord> = new Map()): SessionView {
  const inv = join.inventory
  const disposition = dispositionOf(inv?.disposition)
  const runtime_status: RuntimeStatus = join.live ? "running" : join.ended ? "ended" : "not_running"
  const evidence = (inv?.evidence ?? []).map(redactRef)
  const review_refs = [...new Set(evidence.filter((r) => r.startsWith("miadi-review:")))]
  const circle = circleOf(inv?.path)
  const episodeFolder = join.episode?.id ?? inv?.episode?.folder
  return {
    session_id: join.session_id,
    ref: `session:${join.session_id}`,
    ...(join.agent ? { agent: join.agent } : {}),
    ...(join.name ? { name: join.name } : {}),
    ...(join.host ? { host: join.host } : {}),
    intention: inv?.mission ?? join.mission?.name ?? null,
    ...(join.mission
      ? {
          mission: {
            ...(join.mission.prompt ? { prompt: join.mission.prompt } : {}),
            ...(join.mission.name ? { name: join.mission.name } : {}),
            ...(join.mission.version !== undefined ? { version: join.mission.version } : {}),
            ...(join.mission.trace ? { trace: join.mission.trace } : {}),
            ...(join.mission.episode ? { episode: join.mission.episode } : {}),
          },
        }
      : {}),
    accountable_circle: circle,
    team: join.team ?? (inv?.team ? { id: inv.team, source: "inventory" } : null),
    ...(teamFitOf(inv?.team_fit) ? { team_fit: teamFitOf(inv?.team_fit) } : {}),
    episode: episodeFolder
      ? {
          folder: episodeFolder,
          ...(inv?.episode?.folder === episodeFolder && inv.episode.number !== undefined ? { number: inv.episode.number } : {}),
          ...(inv?.episode?.folder === episodeFolder && inv.episode.title ? { title: inv.episode.title } : {}),
          source: join.episode?.id === episodeFolder ? join.episode.source : "inventory",
        }
      : null,
    episodes: [...new Set([...join.episodes, ...(inv?.related?.episodes ?? [])])],
    missions: missionsOf(join, missionRecords),
    ...(inv?.repo ? { repo: inv.repo } : {}),
    commits: inv?.trace ?? [],
    ...(inv?.related ? { related: inv.related } : {}),
    ...(inv?.capabilities ? { capabilities: inv.capabilities } : {}),
    evidence,
    review_refs,
    work_status: inv?.status ?? "unrecorded",
    runtime_status,
    closure_status: closureOf(disposition, join.ended),
    ...(join.first_seen ? { first_seen: join.first_seen } : {}),
    ...(join.last_seen ? { last_seen: join.last_seen } : {}),
    ...(join.last_event ? { last_event: join.last_event } : {}),
    events: join.events,
    live: join.live
      ? {
          ...(join.live.tmux_session ? { tmux_session: join.live.tmux_session } : {}),
          ...(join.live.pane_id ? { pane_id: join.live.pane_id } : {}),
          ...(join.live.status ? { status: join.live.status } : {}),
          ...(join.live.updated_at ? { updated_at: join.live.updated_at } : {}),
        }
      : null,
    record: inv
      ? {
          ...(inv.status ? { status: inv.status } : {}),
          ...(inv.mission ? { mission: inv.mission } : {}),
          ...(inv.date ? { date: inv.date } : {}),
          modified_at: inv.modified_at,
          ...(inv.work_completed ? { work_completed: inv.work_completed } : {}),
          ...(inv.held_decisions ? { held_decisions: inv.held_decisions } : {}),
          ...(inv.next_steps ? { next_steps: inv.next_steps } : {}),
          ...(disposition ? { disposition } : {}),
          ...(inv.tmux_session_name ? { tmux_session_name: inv.tmux_session_name } : {}),
        }
      : null,
  }
}

function matches(view: SessionView, o: SessionListOptions): boolean {
  if (o.team && view.team?.id !== o.team && view.team_fit?.team !== o.team) return false
  if (o.status && view.work_status !== o.status && view.runtime_status !== o.status) return false
  if (o.q) {
    const needle = o.q.toLowerCase()
    const hay = [view.session_id, view.name, view.intention, view.repo, view.record?.tmux_session_name, ...view.review_refs]
      .filter(Boolean)
      .join("\n")
      .toLowerCase()
    if (!hay.includes(needle)) return false
  }
  return true
}

const newestFirst = (a: SessionView, b: SessionView) => ((b.last_seen ?? b.record?.modified_at ?? "") > (a.last_seen ?? a.record?.modified_at ?? "") ? 1 : -1)

/**
 * The live registries to read: MIADI_SESSION_REGISTRIES as a comma list, `none`
 * for no registry; unset reads the default (this user's ~/.claude/sessions).
 */
function registriesOf(env: NodeJS.ProcessEnv): string[] | undefined {
  const raw = env.MIADI_SESSION_REGISTRIES?.trim()
  if (!raw) return undefined
  if (raw === "none") return []
  return raw.split(",").map((s) => s.trim()).filter(Boolean)
}

export function listSessions(options: SessionListOptions = {}, env: NodeJS.ProcessEnv = process.env): SessionListView {
  const read_at = new Date().toISOString()
  try {
    const registries = registriesOf(env)
    let records: MissionRecord[] = []
    try {
      records = readMissionRecords({ home: missionHome(env) })
    } catch {
      // without the records, a session still names the missions its line and its record name
    }
    const joins = sessionJoins({
      root: sessionDataRoot(env),
      inventoryDir: sessionInventoryDir(env),
      ...(registries ? { registries } : {}),
      ...(options.episode ? { episode: options.episode } : {}),
      ...(options.liveOnly ? { liveOnly: true } : {}),
      ...(options.sessionIds?.length ? { sessionIds: options.sessionIds } : {}),
      missions: missionLinkInputsOf(records),
    })
    const byId = new Map(records.map((r) => [r.id, r]))
    const all = joins.map((j) => sessionViewOf(j, byId)).filter((v) => matches(v, options)).sort(newestFirst)
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 500)
    const sessions = all.slice(0, limit)
    return { sessions, count: sessions.length, total: all.length, read_at }
  } catch (error) {
    return { sessions: [], count: 0, total: 0, read_at, error: error instanceof Error ? error.message : String(error) }
  }
}

export function getSession(sessionId: string, env: NodeJS.ProcessEnv = process.env): SessionView | null | { error: string } {
  const view = listSessions({ sessionIds: [sessionId], limit: 1 }, env)
  if (view.error) return { error: view.error }
  return view.sessions[0] ?? null
}
