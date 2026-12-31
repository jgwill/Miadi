/**
 * The Langfuse write door: what a Miadi surface needs to keep a prompt
 * versioned and observable on the provider. Read a prompt's text at a label
 * or version, make a new version, move labels, and record a trace of one
 * call. Kept apart from `LangfuseProvider`, whose contract stays metadata
 * only: a host that holds a writer decides who may read a body or write one.
 *
 * Plain REST over `fetch` with the domain's keys (`<DOMAIN>_LANGFUSE_*`).
 * A trace is sent as one OTLP span to `/api/public/otel/v1/traces`, the write
 * path Langfuse v4 keeps real-time; the SDK's tracing layer is not loaded.
 * `writeTrace` sends one trace made of several observations and writes its
 * scores, and `readTrace` reads back what the provider kept of it, as metadata.
 * Ref: jgwill/Miadi#769 (the write door), jgwill/Miadi#884, jgwill/Miadi#1147.
 */
import { skillTraceTag, type SkillReference, type TracingDomain } from "@miadi/tracing"
import { langfuseDomainKeys, type LangfuseDomainKeys } from "./index.js"

export interface PromptText {
  name: string
  version: number
  labels: string[]
  text: string
  config?: Record<string, unknown>
  commitMessage?: string
  /** `text` or `chat`, and the prompt's tags, when the provider says them. */
  type?: string
  tags?: string[]
}

export interface PromptDraft {
  name: string
  text: string
  labels?: string[]
  tags?: string[]
  config?: Record<string, unknown>
  commitMessage?: string
}

export interface TraceRecord {
  name: string
  input?: unknown
  output?: unknown
  metadata?: Record<string, unknown>
  userId?: string
  sessionId?: string
  tags?: string[]
  /** The prompt the call used, so the provider links the trace to that version. */
  prompt?: { name: string; version: number }
  /** The skill version the call followed. */
  skill?: SkillReference
  startedAt?: Date
  endedAt?: Date
}

/** What an observation is, in the provider's types. */
export type TraceObservationType = "span" | "generation" | "tool" | "agent" | "event"

/** The tokens a model call used. */
export interface TraceObservationUsage {
  input?: number
  output?: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
}

/**
 * One observation of a trace written whole: a named step and what is known about it. Every field
 * but `name` is optional, so a record written before 0.6.0 writes the same observation with the
 * same id. Input and output are sent only when given: the caller reviews what leaves.
 */
export interface TraceObservationRecord {
  name: string
  metadata?: Record<string, unknown>
  startedAt?: Date
  endedAt?: Date
  /** A stable key, unique in the trace. Given, the observation's id is made from the trace id and this key, and `parent` can name it. */
  key?: string
  /** Default `span`. */
  type?: TraceObservationType
  /** The `key` of the observation this one hangs under. Default: the root. */
  parent?: string
  input?: unknown
  output?: unknown
  /** The model a `generation` called. */
  model?: string
  usage?: TraceObservationUsage
  /** The prompt version the observation used, so the provider links it. */
  prompt?: { name: string; version: number }
  /** The skill version the observation followed. */
  skill?: SkillReference
}

/** A score on a trace: a number, a category or a yes/no. */
export interface TraceScoreRecord {
  name: string
  value: number | string | boolean
  comment?: string
  metadata?: Record<string, unknown>
  /** The key the score is written under: sent again, it updates the same score. Default: made from the trace id, the name and its place in the list. */
  id?: string
}

/** A trace made of several observations, with its scores. */
export interface ObservedTraceRecord {
  name: string
  /** 32 hex characters. Given, the trace and its observations keep their ids, so sending it again writes the same trace. Absent, a new id is made. */
  traceId?: string
  metadata?: Record<string, unknown>
  userId?: string
  sessionId?: string
  tags?: string[]
  startedAt?: Date
  endedAt?: Date
  /** The root observation's type. Default `span`. */
  type?: TraceObservationType
  /** The trace's input and output, on the root. Sent only when given. */
  input?: unknown
  output?: unknown
  /** The prompt version the trace started from, linked on the root. */
  prompt?: { name: string; version: number }
  /** The skill version the whole trace followed, on the root. */
  skill?: SkillReference
  observations: TraceObservationRecord[]
  scores?: TraceScoreRecord[]
}

export interface WrittenTrace {
  traceId: string
  /** the root observation first, then one per observation given */
  observationIds: string[]
  scoreIds: string[]
}

/** What the provider kept of a trace, as metadata: no input and no output is read. */
export interface TraceReadBack {
  traceId: string
  observations: Array<{ id: string; name?: string; type?: string; parentObservationId?: string | null; startTime?: string; traceName?: string; sessionId?: string; tags?: string[]; metadata?: Record<string, unknown>; skill?: SkillReference }>
  /** The skill version the trace followed, as its root says it. Absent when the root names none. */
  skill?: SkillReference
  scores: Array<{ id: string; name?: string; value?: number | string | null; stringValue?: string; dataType?: string; comment?: string }>
  /** Ids listed more than once whose rows differ and cannot be ordered by `updatedAt`: which write is the latest is not known. */
  ambiguousObservationIds?: string[]
}

export class LangfuseWriteError extends Error {
  constructor(public status: number, message: string) {
    super(message)
    this.name = "LangfuseWriteError"
  }
}

export interface LangfuseWriterOptions {
  env?: NodeJS.ProcessEnv
  fetch?: typeof fetch
  /** Milliseconds before a call is abandoned. Default 10000. */
  timeoutMs?: number
}

type Rec = Record<string, unknown>
const rec = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {})

function hex(bytes: number): string {
  const out = new Uint8Array(bytes)
  globalThis.crypto.getRandomValues(out)
  return Array.from(out, (b) => b.toString(16).padStart(2, "0")).join("")
}

const nanos = (d: Date) => `${BigInt(d.getTime()) * 1_000_000n}`
const attr = (key: string, value: unknown) => ({ key, value: { stringValue: typeof value === "string" ? value : JSON.stringify(value) } })
/** An attribute that keeps a number or a yes/no as what it is; anything that is not a scalar goes as its JSON text. */
const typedAttr = (key: string, value: unknown) =>
  typeof value === "boolean"
    ? { key, value: { boolValue: value } }
    : typeof value === "number" && Number.isFinite(value)
      ? { key, value: Number.isInteger(value) ? { intValue: String(value) } : { doubleValue: value } }
      : attr(key, value)
/** One attribute per metadata key, the form the provider keeps filterable. A key with no value is left out. */
const metadataAttrs = (prefix: string, metadata: Record<string, unknown> | undefined) =>
  Object.entries(metadata ?? {}).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => typedAttr(`${prefix}.${k}`, v))
const tagsAttr = (tags: string[]) => ({ key: "langfuse.trace.tags", value: { arrayValue: { values: tags.map((t) => ({ stringValue: t })) } } })
/** The prompt version an observation used: the provider links the two by name and version. */
const promptAttrs = (prompt: { name: string; version: number } | undefined) =>
  prompt ? [attr("langfuse.observation.prompt.name", prompt.name), { key: "langfuse.observation.prompt.version", value: { intValue: String(prompt.version) } }] : []
/**
 * The skill version an observation followed. It is written twice: as the provider's own list of
 * available skills, which links a published skill to the observation, and as four `miadi_skill_*`
 * keys, which keep the digest and are what `readTrace` gives back (the provider's observation list
 * has no field for its own link). A workshop skill is no skill at the provider, so it has the keys only.
 */
const skillMetadata = (skill: SkillReference): Record<string, unknown> => ({ miadi_skill_name: skill.name, miadi_skill_version: skill.version, miadi_skill_digest: skill.digest, miadi_skill_home: skill.home })
const skillAttrs = (skill: SkillReference | undefined) =>
  skill
    ? [
        ...(skill.home === "workshop" ? [] : [attr("langfuse.observation.skills_available", JSON.stringify([{ name: skill.name, version: skill.version }]))]),
        ...metadataAttrs("langfuse.observation.metadata", skillMetadata(skill)),
      ]
    : []
/** The provider keeps a tag of at most 200 characters; a longer one is left out, and the metadata still names the skill. */
const withSkillTags = (tags: string[] | undefined, skills: Array<SkillReference | undefined>): string[] => [
  ...new Set([...(tags ?? []), ...skills.filter((s): s is SkillReference => s !== undefined).map(skillTraceTag).filter((t) => t.length <= 200)]),
]
function skillFrom(metadata: unknown): SkillReference | undefined {
  const m = rec(metadata)
  const version = Number(m.miadi_skill_version)
  if (typeof m.miadi_skill_name !== "string" || !m.miadi_skill_name || !Number.isInteger(version) || version < 1) return undefined
  return {
    name: m.miadi_skill_name,
    version,
    ...(typeof m.miadi_skill_digest === "string" && m.miadi_skill_digest ? { digest: m.miadi_skill_digest } : {}),
    ...(m.miadi_skill_home === "commons" || m.miadi_skill_home === "workshop" ? { home: m.miadi_skill_home } : {}),
  }
}
/** A model call's tokens, as the provider's usage details and as the OpenTelemetry GenAI counts. */
const usageAttrs = (usage: TraceObservationUsage | undefined) => {
  if (!usage) return []
  const counts = Object.fromEntries(Object.entries(usage).filter(([, v]) => typeof v === "number" && Number.isFinite(v)))
  return [
    attr("langfuse.observation.usage_details", counts),
    ...(typeof counts.input === "number" ? [typedAttr("gen_ai.usage.input_tokens", counts.input)] : []),
    ...(typeof counts.output === "number" ? [typedAttr("gen_ai.usage.output_tokens", counts.output)] : []),
  ]
}

/** The first `bytes` bytes of the sha256 of a text, in hex: an id that the same text gives again. */
async function idFrom(text: string, bytes: number): Promise<string> {
  const digest = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return Array.from(digest.slice(0, bytes), (b) => b.toString(16).padStart(2, "0")).join("")
}

const TRACE_ID = /^[0-9a-f]{32}$/

export class LangfuseWriter {
  private readonly env: NodeJS.ProcessEnv
  private readonly doFetch: typeof fetch
  private readonly timeoutMs: number

  constructor(options: LangfuseWriterOptions = {}) {
    this.env = options.env ?? process.env
    this.doFetch = options.fetch ?? fetch
    this.timeoutMs = options.timeoutMs ?? 10_000
  }

  writable(domain: TracingDomain): boolean {
    return langfuseDomainKeys(domain, this.env) !== null
  }

  private keys(domain: TracingDomain): LangfuseDomainKeys {
    const keys = langfuseDomainKeys(domain, this.env)
    if (!keys) throw new LangfuseWriteError(503, `the ${domain} domain has no Langfuse keys`)
    return keys
  }

  private async call(domain: TracingDomain, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<{ status: number; body: unknown }> {
    const k = this.keys(domain)
    const res = await this.doFetch(`${k.baseUrl}${path}`, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Basic ${Buffer.from(`${k.publicKey}:${k.secretKey}`).toString("base64")}`,
        ...(init.body !== undefined ? { "content-type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      signal: AbortSignal.timeout(this.timeoutMs),
      cache: "no-store",
    } as RequestInit)
    const text = await res.text()
    let body: unknown = null
    try { body = text ? JSON.parse(text) : null } catch { body = text }
    return { status: res.status, body }
  }

  /** A text prompt's body at a label (default `production`) or a version; null when the provider has none. */
  async promptText(domain: TracingDomain, name: string, options: { label?: string; version?: number } = {}): Promise<PromptText | null> {
    const query = options.version !== undefined ? `version=${options.version}` : `label=${encodeURIComponent(options.label ?? "production")}`
    const { status, body } = await this.call(domain, `/api/public/v2/prompts/${encodeURIComponent(name)}?${query}`)
    if (status === 404) return null
    if (status >= 400) throw new LangfuseWriteError(status, `reading prompt ${name} answered ${status}`)
    const p = rec(body)
    const version = typeof p.version === "number" ? p.version : undefined
    const text = typeof p.prompt === "string" ? p.prompt : Array.isArray(p.prompt) ? p.prompt.map((m) => `${rec(m).role ?? "message"}: ${rec(m).content ?? ""}`).join("\n\n") : undefined
    if (version === undefined || text === undefined) return null
    return {
      name,
      version,
      labels: Array.isArray(p.labels) ? p.labels.filter((l): l is string => typeof l === "string") : [],
      text,
      ...(p.config && typeof p.config === "object" ? { config: p.config as Record<string, unknown> } : {}),
      ...(typeof p.commitMessage === "string" ? { commitMessage: p.commitMessage } : {}),
      ...(typeof p.type === "string" ? { type: p.type } : {}),
      ...(Array.isArray(p.tags) ? { tags: p.tags.filter((t): t is string => typeof t === "string") } : {}),
    }
  }

  /** A new version of a text prompt; the provider numbers it. */
  async createPrompt(domain: TracingDomain, draft: PromptDraft): Promise<{ name: string; version: number }> {
    if (!draft.name.trim() || !draft.text.trim()) throw new LangfuseWriteError(400, "a prompt version needs a name and a text")
    const { status, body } = await this.call(domain, "/api/public/v2/prompts", {
      method: "POST",
      body: {
        name: draft.name,
        type: "text",
        prompt: draft.text,
        ...(draft.labels ? { labels: draft.labels } : {}),
        ...(draft.tags ? { tags: draft.tags } : {}),
        ...(draft.config ? { config: draft.config } : {}),
        ...(draft.commitMessage ? { commitMessage: draft.commitMessage } : {}),
      },
    })
    const version = rec(body).version
    if (status >= 400 || typeof version !== "number") throw new LangfuseWriteError(status >= 400 ? status : 502, `creating prompt ${draft.name} answered ${status}`)
    return { name: draft.name, version }
  }

  /** Set the labels of one version; a label held by another version moves here. */
  async labelPrompt(domain: TracingDomain, name: string, version: number, labels: string[]): Promise<void> {
    const { status } = await this.call(domain, `/api/public/v2/prompts/${encodeURIComponent(name)}/versions/${version}`, { method: "PATCH", body: { newLabels: labels } })
    if (status >= 400) throw new LangfuseWriteError(status, `labelling ${name} v${version} answered ${status}`)
  }

  /** Record one call as a trace with a single observation. Returns the trace id. */
  async recordTrace(domain: TracingDomain, record: TraceRecord): Promise<{ traceId: string }> {
    const traceId = hex(16)
    const started = record.startedAt ?? new Date()
    const ended = record.endedAt ?? new Date()
    const tags = withSkillTags(record.tags, [record.skill])
    const attributes = [
      attr("langfuse.trace.name", record.name),
      // Langfuse links prompt versions to generations (jgwill/Miadi#1350).
      attr("langfuse.observation.type", record.prompt ? "generation" : "span"),
      ...(record.input !== undefined ? [attr("langfuse.trace.input", record.input), attr("langfuse.observation.input", record.input)] : []),
      ...(record.output !== undefined ? [attr("langfuse.trace.output", record.output), attr("langfuse.observation.output", record.output)] : []),
      ...(record.metadata ? [attr("langfuse.trace.metadata", record.metadata)] : []),
      ...(record.userId ? [attr("user.id", record.userId)] : []),
      ...(record.sessionId ? [attr("session.id", record.sessionId)] : []),
      ...(tags.length ? [tagsAttr(tags)] : []),
      ...promptAttrs(record.prompt),
      ...skillAttrs(record.skill),
    ]
    const { status } = await this.call(domain, "/api/public/otel/v1/traces", {
      method: "POST",
      headers: { "x-langfuse-ingestion-version": "4" },
      body: {
        resourceSpans: [{
          resource: { attributes: [attr("service.name", "miadi")] },
          scopeSpans: [{
            scope: { name: "@miadi/tracing-langfuse" },
            spans: [{ traceId, spanId: hex(8), name: record.name, kind: 1, startTimeUnixNano: nanos(started), endTimeUnixNano: nanos(ended), attributes, status: {} }],
          }],
        }],
      },
    })
    if (status >= 400) throw new LangfuseWriteError(status, `recording trace ${record.name} answered ${status}`)
    return { traceId }
  }

  /**
   * Write one trace made of several observations, then its scores. The trace is one request: a
   * root observation named after the trace, and one observation per one given, each under the
   * root or under the observation its `parent` names. With a `traceId`, every id is made from it,
   * so the same record sent again writes the same trace and the same scores. Input, output, model,
   * usage and prompt are sent only where the record gives them.
   */
  async writeTrace(domain: TracingDomain, record: ObservedTraceRecord): Promise<WrittenTrace> {
    const traceId = record.traceId ?? hex(16)
    if (!TRACE_ID.test(traceId)) throw new LangfuseWriteError(400, "a trace id is 32 lowercase hex characters")
    if (!record.name.trim()) throw new LangfuseWriteError(400, "a trace needs a name")
    const started = record.startedAt ?? new Date()
    const ended = record.endedAt ?? started
    const tags = withSkillTags(record.tags, [record.skill, ...record.observations.map((o) => o.skill)])
    const shared = [
      attr("langfuse.trace.name", record.name),
      ...(record.userId ? [attr("user.id", record.userId)] : []),
      ...(record.sessionId ? [attr("session.id", record.sessionId)] : []),
      ...(tags.length ? [tagsAttr(tags)] : []),
    ]
    const rootId = await idFrom(`${traceId}:root`, 8)
    const spans: Rec[] = [{
      traceId,
      spanId: rootId,
      name: record.name,
      kind: 1,
      startTimeUnixNano: nanos(started),
      endTimeUnixNano: nanos(ended),
      attributes: [
        ...shared,
        attr("langfuse.observation.type", record.type ?? "span"),
        ...(record.input !== undefined ? [attr("langfuse.trace.input", record.input), attr("langfuse.observation.input", record.input)] : []),
        ...(record.output !== undefined ? [attr("langfuse.trace.output", record.output), attr("langfuse.observation.output", record.output)] : []),
        ...promptAttrs(record.prompt),
        ...skillAttrs(record.skill),
        ...metadataAttrs("langfuse.trace.metadata", record.metadata),
      ],
      status: {},
    }]
    // Every id first, so an observation may name a parent listed after it.
    const ids: string[] = []
    const byKey = new Map<string, string>()
    for (const [i, observation] of record.observations.entries()) {
      const spanId = await idFrom(observation.key !== undefined ? `${traceId}:key:${observation.key}` : `${traceId}:${i}:${observation.name}`, 8)
      if (observation.key !== undefined) {
        if (byKey.has(observation.key)) throw new LangfuseWriteError(400, `two observations share the key ${observation.key}`)
        byKey.set(observation.key, spanId)
      }
      ids.push(spanId)
    }
    const observationIds = [rootId, ...ids]
    // A chain of parents ends at the root: a loop would hang observations from nothing.
    const parentOf = new Map(record.observations.filter((o) => o.key !== undefined).map((o) => [o.key as string, o.parent]))
    for (const start of parentOf.keys()) {
      const seen = new Set<string>()
      for (let at: string | undefined = start; at !== undefined; at = parentOf.get(at)) {
        if (seen.has(at)) throw new LangfuseWriteError(400, `the observations ${[...seen].join(", ")} name each other as parents`)
        seen.add(at)
      }
    }
    for (const [i, observation] of record.observations.entries()) {
      const parentSpanId = observation.parent === undefined ? rootId : byKey.get(observation.parent)
      if (!parentSpanId) throw new LangfuseWriteError(400, `the observation ${observation.name} names a parent no observation has as key: ${observation.parent}`)
      if (parentSpanId === ids[i]) throw new LangfuseWriteError(400, `the observation ${observation.name} names itself as parent`)
      spans.push({
        traceId,
        spanId: ids[i],
        parentSpanId,
        name: observation.name,
        kind: 1,
        startTimeUnixNano: nanos(observation.startedAt ?? started),
        endTimeUnixNano: nanos(observation.endedAt ?? observation.startedAt ?? ended),
        attributes: [
          ...shared,
          attr("langfuse.observation.type", observation.type ?? "span"),
          ...(observation.input !== undefined ? [attr("langfuse.observation.input", observation.input)] : []),
          ...(observation.output !== undefined ? [attr("langfuse.observation.output", observation.output)] : []),
          ...(observation.model ? [attr("langfuse.observation.model.name", observation.model), attr("gen_ai.request.model", observation.model)] : []),
          ...usageAttrs(observation.usage),
          ...promptAttrs(observation.prompt),
          ...skillAttrs(observation.skill),
          ...metadataAttrs("langfuse.observation.metadata", observation.metadata),
        ],
        status: {},
      })
    }
    const sent = await this.call(domain, "/api/public/otel/v1/traces", {
      method: "POST",
      headers: { "x-langfuse-ingestion-version": "4" },
      body: { resourceSpans: [{ resource: { attributes: [attr("service.name", "miadi")] }, scopeSpans: [{ scope: { name: "@miadi/tracing-langfuse" }, spans }] }] },
    })
    if (sent.status >= 400) throw new LangfuseWriteError(sent.status, `writing trace ${record.name} answered ${sent.status}`)

    const scoreIds: string[] = []
    for (const [i, score] of (record.scores ?? []).entries()) {
      const id = score.id ?? `${traceId}-${score.name}-${i}`
      const { status } = await this.call(domain, "/api/public/scores", {
        method: "POST",
        body: {
          id,
          traceId,
          name: score.name,
          ...(typeof score.value === "boolean" ? { value: score.value ? 1 : 0, dataType: "BOOLEAN" } : typeof score.value === "number" ? { value: score.value, dataType: "NUMERIC" } : { value: score.value, dataType: "CATEGORICAL" }),
          ...(score.comment ? { comment: score.comment } : {}),
          ...(score.metadata ? { metadata: score.metadata } : {}),
        },
      })
      if (status >= 400) throw new LangfuseWriteError(status, `writing score ${score.name} on trace ${traceId} answered ${status}`)
      scoreIds.push(id)
    }
    return { traceId, observationIds, scoreIds }
  }

  /**
   * What the provider kept of a trace: its observations and its scores, as metadata. Null when
   * it holds no observation of that trace, which is also what it answers for a few seconds after
   * a write. An observation written twice under one id is one observation here: the row with the
   * later `updatedAt`. Rows that differ without two distinct timestamps are named in
   * `ambiguousObservationIds` rather than chosen by list order. Every page is read: a page that
   * fails after the first throws, so a partial trace is never returned as whole.
   */
  async readTrace(domain: TracingDomain, traceId: string): Promise<TraceReadBack | null> {
    const query = `traceId=${encodeURIComponent(traceId)}&limit=100`
    // The list pages 100 rows at a time on `meta.cursor`; `time` brings `updatedAt` (jgwill/Miadi#1290).
    const byId = new Map<string, Rec>()
    const ambiguous = new Set<string>()
    let cursor: string | undefined
    let page = 0
    do {
      page += 1
      const read = await this.call(domain, `/api/public/v2/observations?${query}&fields=core,basic,time,trace_context,metadata&expandMetadata=miadi_skill_name${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`)
      if (read.status === 404 && page === 1) return null
      if (read.status >= 400) throw new LangfuseWriteError(read.status, `reading trace ${traceId}: page ${page} answered ${read.status}, the read is incomplete`)
      const data = rec(read.body).data
      for (const o of Array.isArray(data) ? data.map(rec) : []) {
        if (o.traceId !== traceId) continue
        const id = String(o.id)
        const kept = byId.get(id)
        if (!kept) {
          byId.set(id, o)
          continue
        }
        // The provider lists one row per write until it merges them: the later updatedAt wins.
        // Without two distinct timestamps the latest write is not known: say so, do not guess.
        const a = typeof kept.updatedAt === "string" ? kept.updatedAt : ""
        const b = typeof o.updatedAt === "string" ? o.updatedAt : ""
        if (a && b && a !== b) {
          if (b > a) byId.set(id, o)
        } else if (JSON.stringify(kept) !== JSON.stringify(o)) ambiguous.add(id)
      }
      const next = rec(rec(read.body).meta).cursor
      cursor = typeof next === "string" && next ? next : undefined
      if (page > 1000) throw new LangfuseWriteError(508, `reading trace ${traceId}: more than 1000 pages, the read is incomplete`)
    } while (cursor)
    const observations = [...byId.values()]
    if (observations.length === 0) return null
    // Scores are read through the v3 list (Langfuse v4 answers 410 for the v2 one). An older
    // self-hosted server has no v3 and answers 404: its v2 list is asked then.
    let scored = await this.call(domain, `/api/public/v3/scores?${query}&fields=details,subject`)
    if (scored.status === 404) scored = await this.call(domain, `/api/public/v2/scores?${query}`)
    if (scored.status >= 400 && scored.status !== 404) throw new LangfuseWriteError(scored.status, `reading the scores of trace ${traceId} answered ${scored.status}`)
    const scoreData = rec(scored.body).data
    // v3 names what a score is on in `subject`; v2 has a flat `traceId`.
    const onTrace = (s: Rec): boolean => s.traceId === traceId || rec(s.subject).traceId === traceId || (rec(s.subject).kind === "trace" && rec(s.subject).id === traceId)
    const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined)
    const root = observations.find((o) => "parentObservationId" in o && !text(o.parentObservationId))
    const skill = root ? skillFrom(root.metadata) : undefined
    return {
      traceId,
      ...(skill ? { skill } : {}),
      ...(ambiguous.size ? { ambiguousObservationIds: [...ambiguous].sort() } : {}),
      observations: observations.map((o) => ({
        id: String(o.id),
        ...(text(o.name) ? { name: text(o.name) } : {}),
        ...(text(o.type) ? { type: text(o.type) } : {}),
        ...("parentObservationId" in o ? { parentObservationId: text(o.parentObservationId) ?? null } : {}),
        ...(text(o.startTime) ? { startTime: text(o.startTime) } : {}),
        ...(text(o.traceName) ? { traceName: text(o.traceName) } : {}),
        ...(text(o.sessionId) ? { sessionId: text(o.sessionId) } : {}),
        ...(Array.isArray(o.tags) ? { tags: o.tags.filter((t): t is string => typeof t === "string") } : {}),
        ...(o.metadata && typeof o.metadata === "object" ? { metadata: o.metadata as Record<string, unknown> } : {}),
        ...(skillFrom(o.metadata) ? { skill: skillFrom(o.metadata) } : {}),
      })),
      scores: (Array.isArray(scoreData) ? scoreData.map(rec) : [])
        .filter(onTrace)
        .map((s) => ({
          id: String(s.id),
          ...(text(s.name) ? { name: text(s.name) } : {}),
          ...(typeof s.value === "number" || typeof s.value === "string" ? { value: s.value } : {}),
          ...(text(s.stringValue) ? { stringValue: text(s.stringValue) } : {}),
          ...(text(s.dataType) ? { dataType: text(s.dataType) } : {}),
          ...(text(s.comment) ? { comment: text(s.comment) } : {}),
        })),
    }
  }
}
