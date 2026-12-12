/**
 * Missions: the record miadi-run keeps for each pinned prompt version given to a seat, the
 * mission SwarmClaw keeps, and one view both map into (jgwill/Miadi#868).
 *
 * `MissionView` uses SwarmClaw's field names wherever the meaning is the same (title, goal,
 * successCriteria, rootSessionId, agentIds, status, milestones, createdAt, startedAt, endedAt),
 * so a later sync writes to fields that already line up. Each source keeps its own record and its
 * own controls; the view is read-only. Metadata only: no key and no prompt text cross it.
 *
 * Writers: miadi-run in jgwill/miadi-orchestration-kit (`skills/miadi-run`, `miadi-run/mission@1`)
 * and SwarmClaw (`runtime/swarmclaw`, ed38ba5, `src/types/mission.ts`).
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { promptLabelsOf } from "./labels.js"

// ---------- miadi-run's record ----------

export const MISSION_RECORD_SCHEMA = "miadi-run/mission@1"

export type MiadiRunState = "prepared" | "launched" | "returned"
export type MiadiRunObservationKind = "research" | "preparation" | "execution" | "return"

export interface MissionRecordObservation {
  kind: MiadiRunObservationKind
  at: string
  ok: boolean
  /** the session that wrote it (miadi-run 0.6.0) */
  by?: string
  /** a research or return observation's summary (miadi-run 0.6.0, or backfill) */
  summary?: string
  error?: string
}

export interface MissionRecord {
  schema: typeof MISSION_RECORD_SCHEMA
  /** `<prompt-name>.v<N>` */
  id: string
  state: MiadiRunState
  prompt: { domain: string; name: string; version: number; reference: string; sha256: string; labels_at_prepare?: string[]; brief?: string }
  trace: { domain: string; id: string; reference: string; name?: string | null; session?: string | null; root?: string | null }
  episode: { ref: string; relations?: Array<{ reference: string; relation?: string; status: number | string; held?: boolean }> }
  launcher?: { kind: string; seat?: string; session?: string | null; plan_state?: string | null; delivers_brief?: boolean }
  prepared_at: string
  prepared_by?: string | null
  launch: {
    authorized_by: string | null
    at: string | null
    executed: boolean
    via?: "tide" | "given" | "draft"
    session?: string | null
    claude_session_id?: string | null
    tide_session_id?: string | null
    recorded_by?: string | null
  }
  observations: MissionRecordObservation[]
}

export const isMissionRecord = (value: unknown): value is MissionRecord => {
  const r = value as Partial<MissionRecord> | null
  return !!r && r.schema === MISSION_RECORD_SCHEMA && typeof r.id === "string" && typeof r.prompt?.name === "string" && typeof r.prompt?.version === "number"
}

/** Where miadi-run keeps its records: `$MIADI_RUN_HOME`, else `~/.miadi/missions`. */
export function missionHome(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_RUN_HOME?.trim() || join(homedir(), ".miadi", "missions")
}

/** Every record under the home, newest prepared first. An unreadable folder is skipped, never a throw. */
export function readMissionRecords(options: { home?: string } = {}): MissionRecord[] {
  const home = options.home ?? missionHome()
  if (!existsSync(/*turbopackIgnore: true*/ home)) return []
  const records: MissionRecord[] = []
  for (const name of readdirSync(/*turbopackIgnore: true*/ home)) {
    const file = join(home, name, "mission.json")
    if (!existsSync(file)) continue
    try {
      const record = JSON.parse(readFileSync(file, "utf8"))
      if (isMissionRecord(record)) records.push(record)
    } catch {
      // a record being written, or a torn one: the next read sees it
    }
  }
  return records.sort((a, b) => String(b.prepared_at).localeCompare(String(a.prepared_at)))
}

// ---------- SwarmClaw's mission (only what the view reads) ----------

export type SwarmclawMissionStatus = "draft" | "running" | "paused" | "completed" | "failed" | "cancelled" | "budget_exhausted"

export interface SwarmclawMilestone {
  id: string
  at: number
  kind: string
  summary: string
  evidence?: string[]
  sessionId?: string | null
  runId?: string | null
}

export interface SwarmclawMission {
  id: string
  title: string
  goal: string
  successCriteria: string[]
  rootSessionId: string
  agentIds: string[]
  status: SwarmclawMissionStatus
  milestones: SwarmclawMilestone[]
  createdAt: number
  updatedAt: number
  startedAt?: number | null
  endedAt?: number | null
  endReason?: string | null
}

// ---------- the view ----------

export type MissionSource = "miadi-run" | "swarmclaw" | "connector" | "factory"
export type MissionStatus = SwarmclawMissionStatus | "awaiting_decision"

/**
 * How a session belongs to a mission. `received`: the seat it was given to. `signed`: a session
 * that wrote one of its events. `fork-of`: a fork of a session that belongs (`of` names it).
 * `named-after`: a session whose name begins with the prompt's name. `root` and `milestone`: a
 * SwarmClaw mission's root session and the sessions on its milestones. `cited`: a session a
 * connector request names in its refs, the work it was asked from or about; it did none of it.
 */
export type MissionSessionHow = "received" | "signed" | "fork-of" | "named-after" | "root" | "milestone" | "cited"

export interface MissionSessionLink {
  id: string
  how: MissionSessionHow
  of?: string
  tmux?: string | null
  team?: string | null
}

export interface MissionMilestoneView {
  kind: string
  at: string
  summary?: string
  sessionId?: string | null
}

export interface MissionView {
  id: string
  source: MissionSource
  title: string
  goal: string
  successCriteria: string[]
  /** The mission's lifecycle state across the sources. */
  status: MissionStatus
  /** the source's own word for it (R10: miadi-run's returned reads as completed) */
  sourceStatus: string
  rootSessionId: string | null
  agentIds: string[]
  sessions: MissionSessionLink[]
  /** the teams of its sessions, from the binding line (SessionJoin.team) */
  teams: string[]
  milestones: MissionMilestoneView[]
  createdAt: string | null
  startedAt: string | null
  endedAt: string | null
  /** episode numbers, as `miadi-chronicle://<n>` names them */
  episodes: string[]
  /** miadi-run only. `labels` are the version's labels when it was pinned (`labels_at_prepare`), set only when the record kept them. */
  prompt?: { reference: string; name: string; version: number; labels?: string[] }
  trace?: string
  authorizedBy?: string | null
  via?: string | null
  /** connector only: the request's own approval page, where a person decides it and reads its receipt */
  approvalUrl?: string
  /** A factory Mission may refer to a saved terminal draft version. */
  terminalDraftUrl?: string
  terminalDraftVersion?: number
}

const MIADI_RUN_STATUS: Record<MiadiRunState, MissionStatus> = { prepared: "draft", launched: "running", returned: "completed" }

/** The mission part of a prompt name: `miadiRun-2610121041-pde-into-miadi-chronicle` → `pde-into-miadi-chronicle`. */
export function missionTitleOf(promptName: string): string {
  return promptName.replace(/^miadiRun-\d{10}-/, "") || promptName
}

/** `044` and `44` name one episode. */
export function episodeNumberOf(ref: unknown): string | null {
  const m = /^(?:ep)?0*(\d{1,4})$/.exec(String(ref ?? "").trim())
  return m ? m[1] : null
}

/** The episodes a text names by address (`miadi-chronicle://548`, `miadi-chronicle:548`). Plain "episode 548" does not count. */
export function episodeAddressesIn(text: string): string[] {
  const found = new Set<string>()
  for (const m of text.matchAll(/miadi-chronicle:(?:\/\/)?0*(\d{1,4})\b/g)) found.add(m[1])
  return [...found]
}

const iso = (ms: number | null | undefined): string | null => (typeof ms === "number" && Number.isFinite(ms) ? new Date(ms).toISOString() : null)
// A mission's team is the team of the sessions that did its work: received, forked, named after.
// A session that only signed (recorded a hand-off, wrote a return for another) lends no team; when
// no working session has one, the view names none (Mino seat, 2026-10-25: a weaker true word beats
// a stronger wrong one).
const teamsOf = (sessions: MissionSessionLink[]): string[] =>
  [...new Set(sessions.filter((s) => s.how !== "signed" && s.how !== "cited").map((s) => s.team).filter((t): t is string => !!t && t !== "unassigned"))]

/**
 * The sessions a record names by itself: the seat it was given to, then every session that
 * signed one of its events. A host that reads the binding line adds forks and names
 * (@miadi/hooks-interpreter `linkMissions`) and passes the result as `sessions`.
 */
export function recordSessions(record: MissionRecord): MissionSessionLink[] {
  const out: MissionSessionLink[] = []
  const add = (id: string | null | undefined, how: MissionSessionHow) => {
    if (id && !out.some((s) => s.id === id)) out.push({ id, how })
  }
  add(record.launch?.claude_session_id, "received")
  for (const by of [record.prepared_by, record.launch?.recorded_by, ...(record.observations ?? []).map((o) => o.by)]) add(by, "signed")
  return out
}

/**
 * What @miadi/hooks-interpreter's `linkMissions` reads from each record: the prompt's name, the
 * seat it was given to, and the sessions that signed its events.
 */
export function missionLinkInputsOf(records: readonly MissionRecord[]): Array<{ id: string; promptName: string; seats: string[]; signers: string[] }> {
  return records.map((r) => ({
    id: r.id,
    promptName: r.prompt.name,
    seats: r.launch?.claude_session_id ? [r.launch.claude_session_id] : [],
    signers: [...new Set([r.prepared_by, r.launch?.recorded_by, ...(r.observations ?? []).map((o) => o.by)].filter((s): s is string => !!s))],
  }))
}

export function fromMiadiRun(record: MissionRecord, options: { sessions?: MissionSessionLink[] } = {}): MissionView {
  const sessions = options.sessions ?? recordSessions(record)
  const done = (record.observations ?? []).filter((o) => o.ok)
  const lastReturn = done.map((o) => o.kind).lastIndexOf("return")
  const milestones = done.map((o, i): MissionMilestoneView => ({
    kind: o.kind === "execution" ? "started" : o.kind === "return" ? (i === lastReturn ? "completed" : "subgoal_done") : "check_in",
    at: o.at,
    ...(o.summary ? { summary: o.summary } : {}),
    sessionId: o.by ?? null,
  }))
  const episode = episodeNumberOf(record.episode?.ref)
  return {
    id: record.id,
    source: "miadi-run",
    title: `${missionTitleOf(record.prompt.name)} · v${record.prompt.version}`,
    goal: record.prompt.reference,
    successCriteria: [],
    status: MIADI_RUN_STATUS[record.state] ?? "draft",
    sourceStatus: record.state,
    rootSessionId: record.launch?.claude_session_id ?? null,
    agentIds: record.launcher?.seat ? [record.launcher.seat] : [],
    sessions,
    teams: teamsOf(sessions),
    milestones,
    createdAt: record.prepared_at ?? null,
    startedAt: record.launch?.at ?? null,
    endedAt: record.state === "returned" && lastReturn >= 0 ? done[lastReturn].at : null,
    episodes: episode ? [episode] : [],
    prompt: {
      reference: record.prompt.reference,
      name: record.prompt.name,
      version: record.prompt.version,
      ...(Array.isArray(record.prompt.labels_at_prepare) ? { labels: promptLabelsOf({ labels_at_prepare: record.prompt.labels_at_prepare }) } : {}),
    },
    trace: record.trace?.reference,
    authorizedBy: record.launch?.authorized_by ?? null,
    // a record from before miadi-run 0.5.0 has no `via`, but a tide launch kept tide's session row
    via: record.launch?.via ?? (record.launch?.tide_session_id ? "tide" : null),
  }
}

export function fromSwarmclaw(mission: SwarmclawMission): MissionView {
  const sessions: MissionSessionLink[] = []
  if (mission.rootSessionId) sessions.push({ id: mission.rootSessionId, how: "root" })
  for (const m of mission.milestones ?? []) {
    if (m.sessionId && !sessions.some((s) => s.id === m.sessionId)) sessions.push({ id: m.sessionId, how: "milestone" })
  }
  const criteria = Array.isArray(mission.successCriteria) ? mission.successCriteria : []
  return {
    id: mission.id,
    source: "swarmclaw",
    title: mission.title,
    goal: mission.goal,
    successCriteria: criteria,
    status: mission.status,
    sourceStatus: mission.status,
    rootSessionId: mission.rootSessionId || null,
    agentIds: mission.agentIds ?? [],
    sessions,
    teams: [],
    milestones: (mission.milestones ?? []).map((m) => ({ kind: m.kind, at: iso(m.at) ?? "", summary: m.summary, sessionId: m.sessionId ?? null })),
    createdAt: iso(mission.createdAt),
    startedAt: iso(mission.startedAt),
    endedAt: iso(mission.endedAt),
    episodes: episodeAddressesIn([mission.goal, ...criteria].join("\n")),
  }
}

// ---------- the connector (jgwill/Miadi#816) ----------

/**
 * A request the connector holds that opens a session when a person approves it: a `run_request`
 * or a `work_proposal` from its ledger, folded, with the connector's own projection of where it
 * stands (`projectRequest` in @miadi/connector/records). The host reads the ledger and passes
 * this shape, so this package does not depend on the connector.
 */
export interface ConnectorMissionInput {
  id: string
  kind: string
  created_at: string
  intention?: string
  /** `body.title` of a work proposal */
  title?: string
  refs?: string[]
  /** the person and the client that asked, as the record names them */
  actor?: { name?: string; client_name?: string }
  /** RequestProjection.stage: awaiting_decision, recording, declined, sent_back, dispatching, completed, failed */
  stage: string
  /** RequestProjection.label, the connector's words for where it stands */
  label: string
  decided_by?: string | null
  decided_at?: string | null
  /** where the decision was taken: approval-page, the in-chat card, a direct instruction */
  decided_via?: string | null
  /** the tmux session the brief was written for (`connector-<yymmdd>-<id8>`), once approved */
  tmux?: string | null
  /** the factory queue's state of its brief: queued, delivered, cancelled, stale, missing, not_queued */
  queue?: string | null
  approvalUrl?: string
}

const CONNECTOR_STATUS: Record<string, MissionStatus> = {
  awaiting_decision: "awaiting_decision",
  sent_back: "paused",
  recording: "running",
  dispatching: "running",
  completed: "completed",
  declined: "cancelled",
  failed: "failed",
}

const SESSION_REF = /^session:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/

/** The first sentence of a request's intention, short enough for a title. */
function connectorTitleOf(input: ConnectorMissionInput): string {
  const named = input.title?.trim()
  if (named) return named
  const intention = (input.intention ?? "").trim()
  const first = intention.split(/(?<=[.;])\s/)[0] || intention
  if (first.length <= 140) return first || input.id
  return `${first.slice(0, 139).replace(/\s+\S*$/, "")}…`
}

/**
 * A connector request in the view. `sessions` are the seat its brief opened (`received`, from the
 * binding line); the sessions its refs name are added as `cited`. Its status is the connector's
 * own stage in the shared mission view. Submission and an unsent draft have distinct states (#1274).
 */
export function fromConnector(input: ConnectorMissionInput, options: { sessions?: MissionSessionLink[] } = {}): MissionView {
  const sessions: MissionSessionLink[] = [...(options.sessions ?? [])]
  for (const ref of input.refs ?? []) {
    const m = SESSION_REF.exec(ref.trim())
    if (m && !sessions.some((s) => s.id === m[1])) sessions.push({ id: m[1], how: "cited" })
  }
  const asked = [input.actor?.name, input.actor?.client_name ? `from ${input.actor.client_name}` : null].filter(Boolean).join(" ")
  const started = input.stage === "dispatching" || input.stage === "completed" || input.stage === "failed" ? (input.decided_at ?? null) : null
  return {
    id: input.id,
    source: "connector",
    title: connectorTitleOf(input),
    goal: input.intention ?? "",
    successCriteria: [],
    status: CONNECTOR_STATUS[input.stage] ?? "draft",
    // The connector's own words; "delivered" is added only when its label does not already say so.
    sourceStatus: input.queue === "delivered" && input.stage === "dispatching" && !/delivered/i.test(input.label) ? `${input.label}, delivered to its session` : input.label,
    rootSessionId: sessions.find((s) => s.how === "received")?.id ?? null,
    agentIds: input.tmux ? [input.tmux] : [],
    sessions,
    teams: teamsOf(sessions),
    milestones: input.decided_at ? [{ kind: "decided", at: input.decided_at, summary: `${input.label}${input.decided_by ? ` by ${input.decided_by}` : ""}` }] : [],
    createdAt: input.created_at ?? null,
    startedAt: started,
    endedAt: input.stage === "completed" || input.stage === "declined" ? (input.decided_at ?? null) : null,
    episodes: episodeAddressesIn((input.refs ?? []).join("\n")),
    authorizedBy: input.decided_by && input.stage !== "declined" && input.stage !== "sent_back" && input.stage !== "awaiting_decision" ? input.decided_by : null,
    via: asked ? `asked by ${asked}` : null,
    ...(input.approvalUrl ? { approvalUrl: input.approvalUrl } : {}),
  }
}
