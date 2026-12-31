/**
 * `@miadi/tracing-langfuse` — Langfuse as a Miadi tracing provider.
 *
 * One Langfuse project per domain, read through `<DOMAIN>_LANGFUSE_PUBLIC_KEY`,
 * `<DOMAIN>_LANGFUSE_SECRET_KEY` and `<DOMAIN>_LANGFUSE_BASE_URL` (`CEREMONY_`,
 * `CREATIVE_`, `ENG_`). Answers the `@miadi/tracing` provider contract with
 * metadata only: a name, a version, a label, a session, a timestamp, a count,
 * the provider's page. Never a key, never a prompt body, never a trace's input
 * or output.
 *
 * The SDK is `@langfuse/client` v6 (Langfuse v4 server); its public API client is reached as
 * `client.api.<resource>`. Responses are read field by field through guards,
 * so an SDK shape that moves answers `undefined` for a field rather than a
 * throw. Ref: jgwill/Miadi#769 (A3), jgwill/miadi-orchestration-kit#80 (D7).
 */

import { LangfuseClient } from "@langfuse/client"
import {
  readDomainEnv,
  skillsOfTags,
  type NamedSummary,
  type PromptSummary,
  type ProviderProject,
  type SessionSummary,
  type TraceSummary,
  type TracingDomain,
  type TracingProvider,
  type TracingRef,
} from "@miadi/tracing"

export const LANGFUSE_DEFAULT_BASE_URL = "https://cloud.langfuse.com"

/** The suffixes this provider reads for a domain. */
export const LANGFUSE_KEY_SUFFIXES = ["LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "LANGFUSE_BASE_URL"] as const

export interface LangfuseDomainKeys {
  publicKey: string
  secretKey: string
  baseUrl: string
}

/** A domain's keys from the environment, or null when a key is missing. Values are never logged. */
export function langfuseDomainKeys(domain: TracingDomain, env: NodeJS.ProcessEnv = process.env): LangfuseDomainKeys | null {
  const read = readDomainEnv(domain, LANGFUSE_KEY_SUFFIXES, env)
  if (!read.LANGFUSE_PUBLIC_KEY || !read.LANGFUSE_SECRET_KEY) return null
  return {
    publicKey: read.LANGFUSE_PUBLIC_KEY,
    secretKey: read.LANGFUSE_SECRET_KEY,
    baseUrl: (read.LANGFUSE_BASE_URL ?? LANGFUSE_DEFAULT_BASE_URL).replace(/\/+$/, ""),
  }
}

/** The provider's page for a resource, given the project. Null for a resource kind that has no page. */
export function langfuseUiUrl(baseUrl: string, projectId: string, ref: TracingRef): string | null {
  const base = `${baseUrl.replace(/\/+$/, "")}/project/${encodeURIComponent(projectId)}`
  switch (ref.resource) {
    case "trace":
      return `${base}/traces/${encodeURIComponent(ref.id)}`
    case "prompt":
      return `${base}/prompts/${encodeURIComponent(ref.id)}${ref.version !== undefined ? `?version=${ref.version}` : ""}`
    case "session":
      return `${base}/sessions/${encodeURIComponent(ref.id)}`
    case "dataset":
      return `${base}/datasets/${encodeURIComponent(ref.id)}`
    case "score-config":
      return `${base}/settings/scores`
    case "decision":
      // A decision instance has no page of its own: the service opens it at its trace's page.
      return null
  }
}

type Rec = Record<string, unknown>
const rec = (value: unknown): Rec => (typeof value === "object" && value !== null ? (value as Rec) : {})
const str = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined)
const num = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) ? value : undefined)
const stamp = (value: unknown): string | undefined => (value instanceof Date ? value.toISOString() : str(value))
const strs = (value: unknown): string[] | undefined => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : undefined)
const rows = (value: unknown): Rec[] => {
  const data = rec(value).data
  return Array.isArray(data) ? data.map(rec) : []
}

/**
 * A trace, read from its observations: Langfuse v4 reads span and trace data
 * through `GET /api/public/v2/observations` (`client.api.observations.getMany`);
 * `trace.get` and `trace.list` are the v3 endpoints the dashboard flags as
 * deprecated (removed from Langfuse Cloud on 2026-11-16). The trace's name,
 * session and user come from its observations; its timestamp is the earliest
 * start; the count is the observations read for the summary (at most 100), not
 * the trace's total.
 */
function traceFromObservations(traceId: string, items: Rec[]): TraceSummary | null {
  const own = items.filter((o) => str(o.traceId) === traceId)
  if (own.length === 0) return null
  const root = own.find((o) => o.isRootObservation === true || o.parentObservationId === null) ?? own[0]!
  const name = own.map((o) => str(o.traceName)).find(Boolean) ?? str(root.name)
  const sessionId = own.map((o) => str(o.sessionId)).find(Boolean)
  const userId = own.map((o) => str(o.userId)).find(Boolean)
  const starts = own.map((o) => stamp(o.startTime)).filter((v): v is string => Boolean(v)).sort()
  const skills = skillsOfTags(own.flatMap((o) => strs(o.tags) ?? []))
  return {
    id: traceId,
    ...(name ? { name } : {}),
    ...(sessionId ? { sessionId } : {}),
    ...(userId ? { userId } : {}),
    ...(starts[0] ? { timestamp: starts[0] } : {}),
    observations: own.length,
    ...(skills.length ? { skills } : {}),
  }
}

// `traceName` lives in the trace_context group; without it a trace is named after its root span (review F3).
const OBSERVATION_FIELDS = "core,basic,trace_context"

function promptSummary(raw: unknown): PromptSummary | null {
  const p = rec(raw)
  const name = str(p.name)
  if (!name) return null
  const versions = Array.isArray(p.versions) ? p.versions.filter((v): v is number => typeof v === "number") : []
  const version = num(p.version) ?? (versions.length ? Math.max(...versions) : undefined)
  if (version === undefined) return null
  return {
    name,
    version,
    ...(str(p.type) ? { type: str(p.type) } : {}),
    labels: strs(p.labels) ?? [],
    ...(strs(p.tags)?.length ? { tags: strs(p.tags) } : {}),
    ...(stamp(p.updatedAt ?? p.lastUpdatedAt) ? { updatedAt: stamp(p.updatedAt ?? p.lastUpdatedAt) } : {}),
  }
}

function namedSummary(raw: unknown): NamedSummary | null {
  const d = rec(raw)
  const id = str(d.id) ?? str(d.name)
  if (!id) return null
  return {
    id,
    ...(str(d.name) ? { name: str(d.name) } : {}),
    ...(str(d.description) ? { description: str(d.description) } : {}),
    ...(stamp(d.updatedAt) ? { updatedAt: stamp(d.updatedAt) } : {}),
  }
}

/** A prompt as a listing gives it: every version it has, and no body. */
export interface PromptListing {
  name: string
  versions: number[]
  labels: string[]
  tags: string[]
  type?: string
  updatedAt?: string
}

export interface LangfuseProviderOptions {
  env?: NodeJS.ProcessEnv
  /** Build the SDK client for a domain's keys; the default is `new LangfuseClient(keys)`. A test passes a fake. */
  clientFactory?: (keys: LangfuseDomainKeys) => LangfuseClient
}

export class LangfuseProvider implements TracingProvider {
  readonly name = "langfuse"
  private readonly env: NodeJS.ProcessEnv
  private readonly factory: (keys: LangfuseDomainKeys) => LangfuseClient
  private readonly clients = new Map<TracingDomain, LangfuseClient>()

  constructor(options: LangfuseProviderOptions = {}) {
    this.env = options.env ?? process.env
    this.factory = options.clientFactory ?? ((keys) => new LangfuseClient({ publicKey: keys.publicKey, secretKey: keys.secretKey, baseUrl: keys.baseUrl }))
  }

  keyNames(domain: TracingDomain): string[] {
    return LANGFUSE_KEY_SUFFIXES.map((suffix) => `${domain.toUpperCase()}_${suffix}`)
  }

  configured(domain: TracingDomain): boolean {
    return langfuseDomainKeys(domain, this.env) !== null
  }

  /** The domain's base URL, for pages; the default when the domain has none. */
  baseUrl(domain: TracingDomain): string {
    return langfuseDomainKeys(domain, this.env)?.baseUrl ?? LANGFUSE_DEFAULT_BASE_URL
  }

  private client(domain: TracingDomain): LangfuseClient {
    const keys = langfuseDomainKeys(domain, this.env)
    if (!keys) throw new Error(`the ${domain} domain has no Langfuse keys: set ${this.keyNames(domain).slice(0, 2).join(" and ")}`)
    let client = this.clients.get(domain)
    if (!client) {
      client = this.factory(keys)
      this.clients.set(domain, client)
    }
    return client
  }

  async project(domain: TracingDomain): Promise<ProviderProject | null> {
    const first = rows(await this.client(domain).api.projects.get())[0]
    const id = first ? str(first.id) : undefined
    return id ? { id, ...(str(first!.name) ? { name: str(first!.name) } : {}) } : null
  }

  async getTrace(domain: TracingDomain, id: string): Promise<TraceSummary | null> {
    try {
      const items = rows(await this.client(domain).api.observations.getMany({ traceId: id, limit: 100, fields: OBSERVATION_FIELDS }))
      return traceFromObservations(id, items)
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async listTraces(domain: TracingDomain, options: { limit?: number; name?: string; sessionId?: string; tags?: string[] } = {}): Promise<TraceSummary[]> {
    // One root observation per trace, filtered on the trace's own columns (`traceName`, `tags`), newest first.
    const conditions: Rec[] = [{ type: "boolean", column: "isRootObservation", operator: "=", value: true }]
    if (options.name) conditions.push({ type: "string", column: "traceName", operator: "=", value: options.name })
    if (options.tags?.length) conditions.push({ type: "arrayOptions", column: "tags", operator: "any of", value: options.tags })
    const request: Rec = { fields: OBSERVATION_FIELDS, limit: Math.min(1000, Math.max(1, options.limit ?? 20)), filter: JSON.stringify(conditions) }
    if (options.sessionId) request.sessionId = options.sessionId
    const roots = rows(await this.client(domain).api.observations.getMany(request))
    const out: TraceSummary[] = []
    for (const root of roots) {
      const traceId = str(root.traceId)
      if (!traceId || out.some((t) => t.id === traceId)) continue
      const summary = traceFromObservations(traceId, [root])
      if (summary) out.push({ ...summary, observations: undefined } as TraceSummary)
    }
    return out.slice(0, options.limit ?? 20).map(({ observations: _o, ...rest }) => rest)
  }

  async getPrompt(domain: TracingDomain, name: string, options: { version?: number; label?: string } = {}): Promise<PromptSummary | null> {
    const request: Rec = {}
    if (options.version !== undefined) request.version = options.version
    if (options.label) request.label = options.label
    // A bare get answers the production label; a prompt that has none (a draft) answers 404,
    // and its latest version is what the room should show, so `latest` is tried next.
    const attempts: Rec[] = options.version === undefined && !options.label ? [request, { label: "latest" }] : [request]
    for (const attempt of attempts) {
      try {
        const prompt = promptSummary(await this.client(domain).api.prompts.get(name, attempt))
        if (prompt) return prompt
      } catch (error) {
        if (!isNotFound(error)) throw error
      }
    }
    return null
  }

  async listPrompts(domain: TracingDomain, options: { limit?: number } = {}): Promise<PromptSummary[]> {
    const request: Rec = {}
    if (options.limit) request.limit = options.limit
    return rows(await this.client(domain).api.prompts.list(request)).map(promptSummary).filter((p): p is PromptSummary => p !== null)
  }

  /**
   * How many prompts of the domain's project have a name starting with `prefix`, counted by the
   * provider (a `starts with` filter on the name, one row asked for). Metadata only; a failure
   * throws, so an unreachable project is never read as an empty one. Not part of the
   * `TracingProvider` contract: a host that must know in which project a name scope lives asks the
   * provider class directly (jgwill/Miadi#1336).
   */
  async countPromptsUnder(domain: TracingDomain, prefix: string): Promise<number> {
    if (!prefix) throw new Error("a prefix is needed to count prompts under it")
    const filter = JSON.stringify([{ type: "string", column: "name", operator: "starts with", value: prefix }])
    const answer = rec(await this.client(domain).api.prompts.list({ filter, limit: 1 }))
    const total = num(rec(answer.meta).totalItems)
    if (total !== undefined) return total
    // Without the provider's count the scope's presence is not known: say so rather than read zero.
    throw new Error(`the ${domain} project did not say how many prompts start with ${prefix}`)
  }

  /**
   * The prompts of the domain's project whose name starts with `prefix`: name, every version number,
   * labels, tags and type, never a body. Every page is read, and a failure throws, so a list is never
   * partial. Beside `countPromptsUnder`, and like it not part of the `TracingProvider` contract.
   */
  async promptsUnder(domain: TracingDomain, prefix: string): Promise<PromptListing[]> {
    if (!prefix) throw new Error("a prefix is needed to list prompts under it")
    const filter = JSON.stringify([{ type: "string", column: "name", operator: "starts with", value: prefix }])
    const out: PromptListing[] = []
    for (let page = 1; ; page++) {
      const answer = rec(await this.client(domain).api.prompts.list({ filter, limit: 100, page }))
      const found = rows(answer)
      for (const p of found) {
        const name = str(p.name)
        // The filter is the provider's; a name outside the prefix is never passed on.
        if (!name?.startsWith(prefix)) continue
        out.push({
          name,
          versions: (Array.isArray(p.versions) ? p.versions.filter((v): v is number => typeof v === "number") : []).sort((a, b) => a - b),
          labels: strs(p.labels) ?? [],
          tags: strs(p.tags) ?? [],
          ...(str(p.type) ? { type: str(p.type) } : {}),
          ...(stamp(p.lastUpdatedAt) ? { updatedAt: stamp(p.lastUpdatedAt) } : {}),
        })
      }
      const pages = num(rec(answer.meta).totalPages)
      if (pages === undefined) throw new Error(`the ${domain} project did not say how many pages of prompts start with ${prefix}`)
      if (page >= pages || found.length === 0) return out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    }
  }

  /**
   * A session, read from its observations: Langfuse v4 has no session read (`api.sessions.get` is
   * removed in SDK v6 and answers 404 on v4). Its timestamp is the earliest start; `traces` counts
   * the distinct traces among the observations read (at most 100), a lower bound for a larger session.
   */
  async getSession(domain: TracingDomain, id: string): Promise<SessionSummary | null> {
    try {
      const items = rows(await this.client(domain).api.observations.getMany({ sessionId: id, limit: 100, fields: OBSERVATION_FIELDS }))
      const own = items.filter((o) => str(o.sessionId) === id)
      if (own.length === 0) return null
      const starts = own.map((o) => stamp(o.startTime)).filter((v): v is string => Boolean(v)).sort()
      const traces = new Set(own.map((o) => str(o.traceId)).filter((v): v is string => Boolean(v)))
      return { id, ...(starts[0] ? { createdAt: starts[0] } : {}), traces: traces.size }
    } catch (error) {
      if (isNotFound(error)) return null
      throw error
    }
  }

  async listDatasets(domain: TracingDomain): Promise<NamedSummary[]> {
    return rows(await this.client(domain).api.datasets.list()).map(namedSummary).filter((d): d is NamedSummary => d !== null)
  }

  async listScoreConfigs(domain: TracingDomain): Promise<NamedSummary[]> {
    return rows(await this.client(domain).api.scoreConfigs.get()).map(namedSummary).filter((c): c is NamedSummary => c !== null)
  }

  uiUrl(domain: TracingDomain, ref: TracingRef, project: ProviderProject): string | null {
    return langfuseUiUrl(this.baseUrl(domain), project.id, ref)
  }
}

function isNotFound(error: unknown): boolean {
  const e = rec(error)
  const status = num(e.statusCode) ?? num(e.status)
  if (status === 404) return true
  const message = str(e.message) ?? ""
  return /not ?found/i.test(message) || /\b404\b/.test(message)
}

export { LangfuseWriteError, LangfuseWriter } from "./writer.js"
export type { SkillReference } from "@miadi/tracing"
export type { LangfuseWriterOptions, ObservedTraceRecord, PromptDraft, PromptText, TraceObservationRecord, TraceObservationType, TraceObservationUsage, TraceReadBack, TraceRecord, TraceScoreRecord, WrittenTrace } from "./writer.js"
