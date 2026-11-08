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
 * Ref: jgwill/Miadi#769 (the write door), jgwill/Miadi#884.
 */
import type { TracingDomain } from "@miadi/tracing"
import { langfuseDomainKeys, type LangfuseDomainKeys } from "./index.js"

export interface PromptText {
  name: string
  version: number
  labels: string[]
  text: string
  config?: Record<string, unknown>
  commitMessage?: string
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
  startedAt?: Date
  endedAt?: Date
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

  /** Record one call as a trace with a single span. Returns the trace id. */
  async recordTrace(domain: TracingDomain, record: TraceRecord): Promise<{ traceId: string }> {
    const traceId = hex(16)
    const started = record.startedAt ?? new Date()
    const ended = record.endedAt ?? new Date()
    const attributes = [
      attr("langfuse.trace.name", record.name),
      attr("langfuse.observation.type", "span"),
      ...(record.input !== undefined ? [attr("langfuse.trace.input", record.input), attr("langfuse.observation.input", record.input)] : []),
      ...(record.output !== undefined ? [attr("langfuse.trace.output", record.output), attr("langfuse.observation.output", record.output)] : []),
      ...(record.metadata ? [attr("langfuse.trace.metadata", record.metadata)] : []),
      ...(record.userId ? [attr("user.id", record.userId)] : []),
      ...(record.sessionId ? [attr("session.id", record.sessionId)] : []),
      ...(record.tags?.length ? [{ key: "langfuse.trace.tags", value: { arrayValue: { values: record.tags.map((t) => ({ stringValue: t })) } } }] : []),
      ...(record.prompt ? [attr("langfuse.observation.prompt.name", record.prompt.name), { key: "langfuse.observation.prompt.version", value: { intValue: String(record.prompt.version) } }] : []),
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
}
