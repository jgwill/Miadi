/**
 * `@miadi/llmops/session-trace` — an agent's session, as one trace record the factory can write.
 *
 * The input is the session's `assembly.session-trace.v1` record (who, where, which engine, the
 * origin prompt's sha256, from the ASGO flow's `asgo-trace`) and the seat's reviewed statements:
 * the phases of the work, the events that reached the seat, the model calls summed per phase, and
 * scores, each with an input and an output a person or the seat reviewed. The output is an
 * `ObservedTraceRecord` for `@miadi/tracing-langfuse`'s `writeTrace`.
 *
 * Nothing in this module sends. Every text that would leave passes `reviewedText`, which refuses a
 * host path, a key and a media file name, and the origin prompt is cited by its sha256, never
 * copied. Node only (`node:crypto`), so it is a subpath and not part of the package's main entry.
 *
 * Ref: jgwill/Miadi#1291 (S4 of the llmops-session-trace draft, by Nyro, A4).
 */

import { createHash } from "node:crypto"
import { LangfuseWriter, type LangfuseWriterOptions, type ObservedTraceRecord, type TraceObservationRecord, type TraceObservationType, type TraceObservationUsage, type TraceScoreRecord } from "@miadi/tracing-langfuse"
import type { Domain } from "./vocabulary.js"

/** The schema this adapter reads. */
export const SESSION_TRACE_SCHEMA = "assembly.session-trace.v1"

/** The fields of an `assembly.session-trace.v1` record the trace reads. Other fields are ignored. */
export interface AssemblySessionTrace {
  schema: string
  /** The session's name, as the registry and tmux know it. */
  session: string
  host?: string
  /** The account the tmux session runs under, for its `miadi-tmux://` address. */
  account?: string
  team?: string
  agent?: string
  /** The engine: claude, codex, hermes. */
  tool?: string
  launch?: { started_at?: string }
  first_message?: { sha256?: string; bytes?: number }
  handles?: { claude_session_id?: string | null }
  transcript?: { first_at?: string; last_at?: string }
  alive?: boolean
}

type MetadataValue = string | number | boolean | null | undefined

export interface ReviewedPhase {
  key: string
  name: string
  start: string
  end: string
  type?: TraceObservationType
  /** The `key` of the phase this one sits under. */
  parent?: string
  input: string
  output: string
  metadata?: Record<string, MetadataValue>
}

export interface ReviewedEvent {
  key: string
  name: string
  at: string
  /** The `key` of the phase it reached. */
  parent?: string
  input: string
  output?: string
  metadata?: Record<string, MetadataValue>
}

/** Model calls, summed: one per phase and model, or one per call. */
export interface ReviewedGeneration {
  key: string
  parent?: string
  model: string
  start: string
  end: string
  usage: TraceObservationUsage
  calls?: number
  name?: string
}

export interface ReviewedScore {
  name: string
  value: number | string | boolean
  comment: string
}

/** The seat's reviewed statements about its session. The shape of the ASGO flow's statements file. */
export interface ReviewedSession {
  /** When given, it must equal the trace id `sessionTraceKey` makes. */
  traceId?: string
  name?: string
  input: string
  output: string
  start?: string
  end?: string
  tags?: string[]
  metadata?: Record<string, MetadataValue>
  /** The origin prompt's version in the domain's prompt management (`prompts/<session>`), linked on the root. */
  prompt?: { name: string; version: number }
  phases: ReviewedPhase[]
  events?: ReviewedEvent[]
  generations?: ReviewedGeneration[]
  scores?: ReviewedScore[]
}

/** How a session is keyed in the provider. */
export interface SessionTraceKey {
  traceId: string
  sessionId: string
}

/**
 * The trace key of a session. Held, not settled: Gérico's invariant is the bare session name, and
 * the Salix 590 seat notes that a tmux name is a label, not a unique id. This is the one place the
 * answer lives: the trace id is the first 32 hex characters of the sha256 of the name, and the
 * provider's session id is the name.
 */
export function sessionTraceKey(sessionName: string): SessionTraceKey {
  const name = sessionName.trim()
  if (!name) throw new Error("a session needs a name to be keyed")
  return { traceId: createHash("sha256").update(name).digest("hex").slice(0, 32), sessionId: name }
}

/** A text that may not leave the seat. `where` names the field, `why` the rule. */
export class UnreviewedText extends Error {
  constructor(
    public readonly where: string,
    public readonly why: string,
  ) {
    super(`refused text in ${where}: ${why}`)
    this.name = "UnreviewedText"
  }
}

const HOST_PATH = /(^|[\s"'`(=,;:])(~\/|\/(home|srv|tmp|etc|var|usr|opt|data|root|mnt|Users|private|workspace|a|g)\/)/
const KEY_PREFIX = /(sk-lf-|pk-lf-|sk-ant-|sk-proj-|ghp_|gho_|github_pat_|xox[abp]-|AKIA[0-9A-Z]{12})/
const MEDIA_FILE = /\b[\w.-]+\.(mp3|wav|m4a|aac|flac|ogg|opus|mp4|mov|mkv|webm|avi|png|jpe?g|gif|heic|webp|mid|midi)\b/i
const MAX_TEXT = 1500

/** A text that may leave the seat, or an `UnreviewedText`: not empty, at most 1500 characters, no host path, no key, no media file name. */
export function reviewedText(text: unknown, where: string): string {
  if (typeof text !== "string" || !text.trim()) throw new UnreviewedText(where, "it is empty or not text")
  if (text.length > MAX_TEXT) throw new UnreviewedText(where, `it is longer than ${MAX_TEXT} characters: a reviewed summary, not a transcript`)
  if (HOST_PATH.test(text)) throw new UnreviewedText(where, "it holds a host path")
  if (KEY_PREFIX.test(text)) throw new UnreviewedText(where, "it holds a key prefix")
  if (MEDIA_FILE.test(text)) throw new UnreviewedText(where, "it names a media file")
  return text
}

function reviewedMetadata(metadata: Record<string, MetadataValue> | undefined, where: string): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(metadata ?? {})) {
    if (v === null || v === undefined) continue
    out[k] = typeof v === "string" ? reviewedText(v, `${where}.metadata.${k}`) : v
  }
  return out
}

function at(iso: string | undefined, where: string): Date {
  const time = iso ? Date.parse(iso) : NaN
  if (!Number.isFinite(time)) throw new UnreviewedText(where, `it is not a time: ${iso ?? "absent"}`)
  return new Date(time)
}

const HEX64 = /^[0-9a-f]{64}$/

/**
 * The trace record of a session: the root is the session (`agent`), the reviewed phases hang under
 * it or under the phase they name, events and summed model calls under their phase. Every text
 * passes `reviewedText`; the origin prompt is cited by sha256. Throws `UnreviewedText` on the first
 * text that may not leave, before anything is built.
 */
export function sessionTraceRecord(
  session: AssemblySessionTrace,
  reviewed: ReviewedSession,
  options: { key?: (sessionName: string) => SessionTraceKey } = {},
): ObservedTraceRecord {
  if (session.schema !== SESSION_TRACE_SCHEMA) throw new UnreviewedText("schema", `expected ${SESSION_TRACE_SCHEMA}, got ${session.schema}`)
  const { traceId, sessionId } = (options.key ?? sessionTraceKey)(session.session)
  if (reviewed.traceId !== undefined && reviewed.traceId !== traceId) {
    throw new UnreviewedText("traceId", `the statements name ${reviewed.traceId}, the session's key is ${traceId}`)
  }
  const phaseKeys = new Set(reviewed.phases.map((p) => p.key))
  const under = (parent: string | undefined, where: string): string | undefined => {
    if (parent === undefined) return undefined
    if (!phaseKeys.has(parent)) throw new UnreviewedText(where, `it names a phase no statement has: ${parent}`)
    return `phase:${parent}`
  }

  const origin = session.first_message?.sha256
  const metadata: Record<string, string | number | boolean> = {
    schema: session.schema,
    ...(session.team ? { team: session.team } : {}),
    ...(session.agent ? { agent: session.agent } : {}),
    ...(session.tool ? { engine: session.tool } : {}),
    ...(session.host ? { host: session.host } : {}),
    ...(session.account && session.host ? { tmux: `miadi-tmux://${session.account}@${session.host}:${session.session}` } : {}),
    ...(session.handles?.claude_session_id ? { claudeSessionId: session.handles.claude_session_id } : {}),
    ...(origin && HEX64.test(origin) ? { originSha256: origin } : {}),
    ...reviewedMetadata(reviewed.metadata, "root"),
  }

  const observations: TraceObservationRecord[] = [
    ...reviewed.phases.map((p): TraceObservationRecord => ({
      key: `phase:${p.key}`,
      ...(p.parent !== undefined ? { parent: under(p.parent, `${p.key}.parent`) } : {}),
      name: reviewedText(p.name, `${p.key}.name`),
      type: p.type ?? "span",
      input: reviewedText(p.input, `${p.key}.input`),
      output: reviewedText(p.output, `${p.key}.output`),
      metadata: reviewedMetadata(p.metadata, p.key),
      startedAt: at(p.start, `${p.key}.start`),
      endedAt: at(p.end, `${p.key}.end`),
    })),
    ...(reviewed.events ?? []).map((e): TraceObservationRecord => ({
      key: `event:${e.key}`,
      ...(e.parent !== undefined ? { parent: under(e.parent, `${e.key}.parent`) } : {}),
      name: reviewedText(e.name, `${e.key}.name`),
      type: "event",
      input: reviewedText(e.input, `${e.key}.input`),
      ...(e.output !== undefined ? { output: reviewedText(e.output, `${e.key}.output`) } : {}),
      metadata: reviewedMetadata(e.metadata, e.key),
      startedAt: at(e.at, `${e.key}.at`),
      endedAt: at(e.at, `${e.key}.at`),
    })),
    ...(reviewed.generations ?? []).map((g): TraceObservationRecord => ({
      key: `generation:${g.key}`,
      ...(g.parent !== undefined ? { parent: under(g.parent, `${g.key}.parent`) } : {}),
      name: reviewedText(g.name ?? `${g.model}${g.calls ? ` · ${g.calls} calls` : ""}`, `${g.key}.name`),
      type: "generation",
      model: reviewedText(g.model, `${g.key}.model`),
      usage: g.usage,
      ...(g.calls !== undefined ? { metadata: { modelCalls: g.calls } } : {}),
      startedAt: at(g.start, `${g.key}.start`),
      endedAt: at(g.end, `${g.key}.end`),
    })),
  ]

  const scores: TraceScoreRecord[] = (reviewed.scores ?? []).map((s) => ({
    name: reviewedText(s.name, `score.name`),
    value: s.value,
    comment: reviewedText(s.comment, `score ${s.name}.comment`),
  }))

  const started = at(reviewed.start ?? session.launch?.started_at, "start")
  return {
    traceId,
    sessionId,
    name: reviewedText(reviewed.name ?? `${session.session} | session`, "name"),
    type: "agent",
    input: reviewedText(reviewed.input, "root.input"),
    output: reviewedText(reviewed.output, "root.output"),
    ...(reviewed.prompt ? { prompt: { name: reviewedText(reviewed.prompt.name, "prompt.name"), version: reviewed.prompt.version } } : {}),
    tags: (reviewed.tags ?? [session.session, SESSION_TRACE_SCHEMA]).map((t, i) => reviewedText(t, `tags[${i}]`)),
    metadata,
    startedAt: started,
    endedAt: reviewed.end || session.transcript?.last_at ? at(reviewed.end ?? session.transcript?.last_at, "end") : started,
    observations,
    scores,
  }
}

/** What a send wrote, or would write. */
export interface SessionTraceSummary {
  traceId: string
  sessionId: string
  address: string
  observations: number
  types: Record<string, number>
  scores: number
}

export function summarizeSessionTrace(domain: Domain, record: ObservedTraceRecord): SessionTraceSummary {
  const types: Record<string, number> = {}
  for (const o of record.observations) types[o.type ?? "span"] = (types[o.type ?? "span"] ?? 0) + 1
  return {
    traceId: record.traceId!,
    sessionId: record.sessionId!,
    address: `miadi-tracing:${domain}/trace/${record.traceId}`,
    observations: record.observations.length + 1,
    types,
    scores: record.scores?.length ?? 0,
  }
}

/** Write a session's trace with the domain's keys. The caller decides to send: nothing in this package calls it by itself. */
export async function sendSessionTrace(domain: Domain, record: ObservedTraceRecord, options: LangfuseWriterOptions = {}): Promise<SessionTraceSummary> {
  const writer = new LangfuseWriter(options)
  if (!writer.writable(domain)) throw new Error(`the ${domain} domain has no keys: llmops domains says where it looked`)
  await writer.writeTrace(domain, record)
  return summarizeSessionTrace(domain, record)
}
