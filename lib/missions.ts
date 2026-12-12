/**
 * Every mission on this host, from the three places that keep them, as one view (jgwill/Miadi#868).
 *
 * miadi-run's records (`~/.miadi/missions`, `@miadi/llmops/missions`) gain their sessions from
 * the binding line through `@miadi/hooks-interpreter` (received, signed, fork-of, named-after)
 * and their teams from those sessions. SwarmClaw's missions are read from its API on the same
 * host with `X-Access-Key`. The connector's requests that open a session when approved (`run_request`,
 * `work_proposal`) are read from its ledger with the connector's own projection of where each stands,
 * and the seat its brief opened is found on the binding line by its tmux name. All map into
 * `MissionView`, which uses SwarmClaw's field names.
 * Read only: controls stay where each mission lives. Server only: the key never leaves here.
 */

import { requireTracingRef, tracingUiUrl } from "@miadi/inquiry-weave"
import { sessionJoins, type SessionJoin } from "@miadi/hooks-interpreter"
import {
  fromConnector,
  fromMiadiRun,
  fromSwarmclaw,
  missionLinkInputsOf,
  readMissionRecords,
  recordSessions,
  type MissionRecord,
  type MissionSessionLink,
  type MissionView,
  type SwarmclawMission,
} from "@miadi/llmops/missions"
import { readdirSync } from "node:fs"
import { readQueueState, type ConnectorRecord } from "@miadi/connector/records"
import { readLedger, recordTitle, researchRequestProjection } from "@/lib/research"
import { sessionDataRoot } from "@/app/chronicle/lib/episodeSessions"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

export type { MissionView } from "@miadi/llmops/missions"

/** Where the SwarmClaw container answers on this host. */
export function swarmclawUrl(env: NodeJS.ProcessEnv = process.env): string {
  return (env.MIADI_SWARM_URL?.trim() || "http://127.0.0.1:3456").replace(/\/$/, "")
}

/** SwarmClaw's own Missions page, where its controls are. */
export function swarmclawPage(env: NodeJS.ProcessEnv = process.env): string {
  return `${(env.MIADI_SWARM_PUBLIC_URL?.trim() || "https://swarm.sanctuaireagentique.com").replace(/\/$/, "")}/missions`
}

/** SwarmClaw's missions in the view. An unreachable SwarmClaw or a refused key gives none and a note, never a throw. */
export async function readSwarmclawMissions(
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch
): Promise<{ missions: MissionView[]; note?: string }> {
  const key = env.MIADI_SWARM_ACCESS_KEY?.trim()
  if (!key) return { missions: [], note: "SwarmClaw: MIADI_SWARM_ACCESS_KEY is not set" }
  try {
    const res = await fetchImpl(`${swarmclawUrl(env)}/api/missions`, {
      headers: { "X-Access-Key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return { missions: [], note: `SwarmClaw answered HTTP ${res.status}` }
    const body = (await res.json()) as unknown
    const list = Array.isArray(body) ? body : ((body as { missions?: unknown[] })?.missions ?? [])
    return { missions: (list as SwarmclawMission[]).filter((m) => m && typeof m.id === "string").map(fromSwarmclaw) }
  } catch (error) {
    return { missions: [], note: `SwarmClaw unreachable: ${error instanceof Error ? error.message : String(error)}` }
  }
}

const HOW_ORDER: Record<string, number> = { received: 0, signed: 1, "fork-of": 2, "named-after": 3, cited: 4 }

/** The connector requests that open a session when a person approves them. */
const CONNECTOR_MISSION_KINDS = new Set(["run_request", "work_proposal"])

/** Where a person decides a connector request and reads its receipt. */
export function connectorApprovalUrl(id: string, env: NodeJS.ProcessEnv = process.env): string {
  return `${(env.MIADI_CONNECTOR_PUBLIC_URL?.trim() || "https://mcp.sanctuaireagentique.com").replace(/\/$/, "")}/approve/${encodeURIComponent(id)}`
}

/** The tmux session an approved request's brief opens: the receipt's `to`, `new:connector-261103-9cdfccc5` → `connector-261103-9cdfccc5`. */
export function connectorSeatOf(record: ConnectorRecord): string | null {
  const to = (record.completion_receipt as Record<string, unknown> | undefined)?.to
  if (typeof to !== "string" || !to.trim()) return null
  return to.trim().replace(/^(?:new|existing):/, "") || null
}

/**
 * The connector's missions, newest first. Its seat is the binding line's session that ran in the
 * brief's tmux session; a request not yet approved has none. Unreadable ledger: none and a note.
 */
export function readConnectorMissions(joins: SessionJoin[], env: NodeJS.ProcessEnv = process.env, records?: ConnectorRecord[]): { missions: MissionView[]; note?: string } {
  let ledger: ConnectorRecord[]
  try {
    ledger = records ?? readLedger(env.MIADI_CONNECTOR_STATE_DIR?.trim() || undefined)
  } catch (error) {
    return { missions: [], note: `connector ledger: ${error instanceof Error ? error.message : String(error)}` }
  }
  const missions: MissionView[] = []
  for (const r of ledger) {
    if (!CONNECTOR_MISSION_KINDS.has(r.kind)) continue
    const projection = researchRequestProjection(r)
    if (!projection) continue
    const tmux = connectorSeatOf(r)
    const sessions: MissionSessionLink[] = tmux
      ? joins
          .filter((j) => [j.live?.tmux_session, j.recorded?.tmux?.split(":")[0], j.name].includes(tmux))
          .map((j) => ({ id: j.session_id, how: "received" as const, tmux, team: j.team?.id ?? null }))
      : []
    missions.push(
      fromConnector(
        {
          id: r.id,
          kind: r.kind,
          created_at: r.created_at,
          intention: r.intention,
          title: recordTitle(r),
          refs: r.refs,
          actor: { name: r.actor?.name, client_name: (r.actor as { client_name?: string } | undefined)?.client_name },
          stage: projection.stage,
          label: projection.label,
          decided_by: projection.decision?.by ?? null,
          decided_at: projection.decision?.at ?? null,
          decided_via: projection.decision?.via ?? null,
          tmux,
          queue: readQueueState(r).state,
          approvalUrl: connectorApprovalUrl(r.id, env),
        },
        { sessions }
      )
    )
  }
  missions.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
  return { missions }
}

/** A record's sessions: what the binding line links, then any seat or signer the line does not hold. */
function sessionsOf(record: MissionRecord, joins: SessionJoin[]): MissionSessionLink[] {
  const linked: MissionSessionLink[] = []
  for (const j of joins) {
    const link = j.missions?.find((l) => l.id === record.id)
    if (!link) continue
    linked.push({
      id: j.session_id,
      how: link.how,
      ...(link.of ? { of: link.of } : {}),
      tmux: j.live?.tmux_session ?? j.recorded?.tmux?.split(":")[0] ?? j.name ?? null,
      team: j.team?.id ?? null,
    })
  }
  for (const s of recordSessions(record)) if (!linked.some((l) => l.id === s.id)) linked.push(s)
  return linked.sort((a, b) => (HOW_ORDER[a.how] ?? 9) - (HOW_ORDER[b.how] ?? 9))
}

/** The sessions of these missions that run now: a join carries `live` only for a registered, running process. */
export function liveSessionsOf(missions: readonly MissionView[], joins: readonly SessionJoin[]): string[] {
  const live = new Set(joins.filter((j) => j.live).map((j) => j.session_id))
  return [...new Set(missions.flatMap((m) => m.sessions.map((s) => s.id)))].filter((id) => live.has(id))
}

export interface MissionsReading {
  missions: MissionView[]
  /** each episode number the missions name, to the folder its room opens at; a number two folders share names none */
  episode_folders: Record<string, string>
  /** the missions' sessions running now under this account (the live registry, its process checked), jgwill/Miadi#868 */
  live_sessions: string[]
  notes: string[]
  read_at: string
}

/** The room opens at a folder, never a bare number: resolve each number once, failing closed on a collision. */
export function episodeFolders(numbers: Iterable<string>, root: string = chronicleRoot()): Record<string, string> {
  const wanted = new Set(numbers)
  const found = new Map<string, string[]>()
  let names: string[] = []
  try {
    names = readdirSync(root)
  } catch {
    return {}
  }
  for (const name of names) {
    const m = /^\d{4}-\d{2}-\d{2}-episode-0*(\d{1,4})-/.exec(name)
    if (m && wanted.has(m[1])) found.set(m[1], [...(found.get(m[1]) ?? []), name])
  }
  return Object.fromEntries([...found].filter(([, folders]) => folders.length === 1).map(([n, folders]) => [n, folders[0]]))
}

/** Every mission on this host: miadi-run's records, newest first, then the connector's, then SwarmClaw's. */
export async function readMissions(
  env: NodeJS.ProcessEnv = process.env, fetchImpl: typeof fetch = fetch, drafts: MissionView[] = [],
): Promise<MissionsReading> {
  const notes: string[] = []
  let records: MissionRecord[] = []
  try {
    records = readMissionRecords()
  } catch (error) {
    notes.push(`miadi-run records: ${error instanceof Error ? error.message : String(error)}`)
  }
  let joins: SessionJoin[] = []
  try {
    joins = sessionJoins({ root: sessionDataRoot(env), missions: missionLinkInputsOf(records) })
  } catch (error) {
    notes.push(`binding line: ${error instanceof Error ? error.message : String(error)}`)
  }
  const connector = readConnectorMissions(joins, env)
  if (connector.note) notes.push(connector.note)
  const swarm = await readSwarmclawMissions(env, fetchImpl)
  if (swarm.note) notes.push(swarm.note)
  const missions = [...records.map((r) => fromMiadiRun(r, { sessions: sessionsOf(r, joins) })), ...connector.missions, ...drafts, ...swarm.missions]
  return {
    missions,
    episode_folders: episodeFolders(missions.flatMap((m) => m.episodes)),
    live_sessions: liveSessionsOf(missions, joins),
    notes,
    read_at: new Date().toISOString(),
  }
}

/**
 * The missions that belong to one episode. A miadi-run mission belongs when the episode holds its
 * pinned prompt version (`tracing:` in episode.yaml), whatever ref its record spells (044, 44).
 * A SwarmClaw mission belongs when its goal names the episode by address.
 */
export function missionsOfEpisode(
  missions: MissionView[],
  episode: { number?: number | string | null },
  tracing: ReadonlyArray<{ resource?: string; id?: string; version?: number }>
): MissionView[] {
  const held = new Set(tracing.filter((t) => t.resource === "prompt" && t.id && typeof t.version === "number").map((t) => `${t.id}@${t.version}`))
  const number = episode.number != null ? String(Number(episode.number)) : null
  return missions.filter((m) =>
    m.source === "miadi-run" ? !!m.prompt && held.has(`${m.prompt.name}@${m.prompt.version}`) : !!number && m.episodes.includes(number)
  )
}

const PROVIDER_TTL_MS = 5 * 60_000
const providerPages = new Map<string, { url: string | null; at: number }>()

/**
 * The provider's page of each tracing address the missions name (a pinned prompt, a trace), keyed by
 * the reference as written. A viewer who may write gets them; a reference the wheel does not hold a
 * page for is left out. Answers are kept five minutes, so the missions page reads the wheel once.
 */
export async function providerUrlsOf(missions: MissionView[], wheelUrl: string, fetchImpl: typeof fetch = fetch): Promise<Record<string, string>> {
  const references = new Set<string>()
  for (const m of missions) {
    if (m.prompt?.reference) references.add(m.prompt.reference)
    if (m.trace) references.add(m.trace)
  }
  const out: Record<string, string> = {}
  await Promise.all(
    [...references].map(async (reference) => {
      const hit = providerPages.get(reference)
      let url: string | null
      if (hit && Date.now() - hit.at < PROVIDER_TTL_MS) {
        url = hit.url
      } else {
        try {
          url = (await tracingUiUrl(wheelUrl, requireTracingRef({ reference }), { fetchImpl })) ?? null
        } catch {
          url = null
        }
        providerPages.set(reference, { url, at: Date.now() })
      }
      if (url) out[reference] = url
    })
  )
  return out
}
