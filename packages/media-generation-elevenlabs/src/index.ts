/**
 * `@miadi/media-generation-elevenlabs` — ElevenLabs as a Miadi media
 * generation provider.
 *
 * Video and image go through ElevenLabs' Image & Video API (`/v1/flows`), which
 * serves other vendors' models; a job ends by webhook or by polling. Music goes
 * through the Music API (`/v1/music`), whose response is the audio itself.
 * Avatar video is declared unavailable: ElevenLabs gives it no API access.
 *
 * The key is read from `MIADI_ELEVENLABS_API_KEY` and sent only in the
 * `xi-api-key` header. Webhooks are verified with
 * `MIADI_ELEVENLABS_WEBHOOK_SECRET`. Neither is ever logged or put in a
 * record. Every request shape here was read in ElevenLabs' API reference
 * (`ELEVENLABS_DOCS`, read on `ELEVENLABS_READ_AT`).
 */

import { createHmac, timingSafeEqual } from "node:crypto"
import {
  headerValue,
  type GenerationResult,
  type JobFailure,
  type JobState,
  type MediaGenerationProvider,
  type MediaKind,
  type Observation,
  type ProviderCapabilities,
  type ProviderSubmission,
  type SubmitOutcome,
  type WebhookInput,
  type WebhookVerification,
} from "@miadi/media-generation"
import {
  ELEVENLABS_DOCS,
  ELEVENLABS_FLOWS_EVENT,
  ELEVENLABS_IMAGE_MODELS,
  ELEVENLABS_MUSIC_MODELS,
  ELEVENLABS_MUSIC_PARAMETERS,
  ELEVENLABS_READ_AT,
  ELEVENLABS_SERVERS,
  ELEVENLABS_SIGNATURE_HEADER,
  ELEVENLABS_SIGNATURE_TOLERANCE_MS,
  ELEVENLABS_VIDEO_MODELS,
  type FlowsModel,
} from "./docs.js"

export * from "./docs.js"

export const ELEVENLABS_API_KEY_ENV = "MIADI_ELEVENLABS_API_KEY"
export const ELEVENLABS_WEBHOOK_SECRET_ENV = "MIADI_ELEVENLABS_WEBHOOK_SECRET"
export const ELEVENLABS_PROVIDER_NAME = "elevenlabs"

/** Where a flows webhook is delivered: every webhook subscribed to generation events, or the ones named. */
export type ElevenLabsWebhookTarget = { type: "all" } | { type: "ids"; ids: string[] }

export interface ElevenLabsProviderOptions {
  env?: NodeJS.ProcessEnv
  /** A documented server (`ELEVENLABS_SERVERS`); production by default. */
  baseUrl?: string
  /** A test passes a fake. */
  fetch?: typeof fetch
  webhookTarget?: ElevenLabsWebhookTarget
}

const read = (env: NodeJS.ProcessEnv, name: string): string | undefined => {
  const value = env[name]
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

type Rec = Record<string, unknown>
const rec = (value: unknown): Rec => (typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Rec) : {})
const str = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined)

const STATE: Record<string, JobState> = { pending: "queued", generating: "running", completed: "succeeded", failed: "failed" }

/**
 * A generation response (`GET /v1/flows/{video|image}/{id}`, or a webhook's
 * `data`) as an observation. The signed `content_url` goes into the result
 * only, never into `provider_metadata`, since a job record is committed and
 * the URL grants access until it expires.
 */
export function observationFromGeneration(raw: unknown, kind: MediaKind, via: Observation["via"], observedAt: string): Observation {
  const body = rec(raw)
  const status = str(body.status)
  const id = str(body.id)
  const state = status ? STATE[status] : undefined
  if (!id || !state) throw new Error(`not an ElevenLabs generation: status ${JSON.stringify(status ?? null)}`)
  const metadata: Rec = { status }
  if (state === "succeeded") {
    const url = str(body.content_url)
    const mime = str(body.content_mime_type)
    if (!url || !mime) throw new Error("a completed ElevenLabs generation has no content_url or content_mime_type")
    metadata.content_mime_type = mime
    const result: GenerationResult = { media_kind: kind, mime_type: mime, content: { kind: "url", url } }
    return { provider_job_id: id, state, via, observed_at: observedAt, result, provider_metadata: metadata }
  }
  if (state === "failed") {
    const failure: JobFailure = { reason: str(body.failure_reason) ?? "failed", ...(str(body.error_message) ? { message: str(body.error_message) } : {}) }
    metadata.failure_reason = failure.reason
    return { provider_job_id: id, state, via, observed_at: observedAt, failure, provider_metadata: metadata }
  }
  return { provider_job_id: id, state, via, observed_at: observedAt, provider_metadata: metadata }
}

export type SignatureCheck = { ok: true } | { ok: false; reason: "missing-signature" | "missing-secret" | "bad-scheme" | "stale" | "mismatch" }

/**
 * Verify an `ElevenLabs-Signature` header (`t=<unix seconds>,v0=<hex>`): the
 * hex HMAC-SHA256 of `<t>.<raw body>` keyed by the webhook's secret, with a
 * timestamp no older than thirty minutes. This is the check the official SDK's
 * `constructEvent` makes (`ELEVENLABS_DOCS.signatureScheme`), done here with
 * `node:crypto` and a constant-time comparison.
 */
export function verifyElevenLabsSignature(rawBody: string, header: string | undefined, secret: string | undefined, now: Date = new Date()): SignatureCheck {
  if (!header) return { ok: false, reason: "missing-signature" }
  if (!secret) return { ok: false, reason: "missing-secret" }
  const parts = header.split(",").map((p) => p.trim())
  const timestamp = parts.find((p) => p.startsWith("t="))?.slice(2)
  const signature = parts.find((p) => p.startsWith("v0="))
  if (!timestamp || !signature || !/^\d+$/.test(timestamp)) return { ok: false, reason: "bad-scheme" }
  if (Number(timestamp) * 1000 < now.getTime() - ELEVENLABS_SIGNATURE_TOLERANCE_MS) return { ok: false, reason: "stale" }
  const expected = Buffer.from(`v0=${createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex")}`)
  const given = Buffer.from(signature)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: "mismatch" }
  return { ok: true }
}

/** The mime type of a music response: its `content-type` when it names audio, `audio/mpeg` for an mp3 format, else unnamed. */
function musicMime(contentType: string | null, outputFormat: unknown): string {
  const type = contentType?.split(";")[0]?.trim()
  if (type && type.startsWith("audio/")) return type
  if (outputFormat === undefined || outputFormat === "auto" || (typeof outputFormat === "string" && outputFormat.startsWith("mp3_"))) return "audio/mpeg"
  return "application/octet-stream"
}

async function failureOf(response: Response): Promise<Extract<SubmitOutcome, { accepted: false }>> {
  const text = await response.text().catch(() => "")
  let body: unknown = text
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    /* keep the text */
  }
  const detail = rec(body).detail
  const detailRec = rec(detail)
  const reason = str(detailRec.status) ?? `http_${response.status}`
  const message = str(detailRec.message) ?? (typeof detail === "string" ? detail : Array.isArray(detail) ? JSON.stringify(detail) : undefined)
  return {
    accepted: false,
    reason,
    ...(message ? { message } : {}),
    status: response.status,
    provider_metadata: { http_status: response.status, ...(detail !== undefined ? { detail } : {}) },
  }
}

export class ElevenLabsMediaProvider implements MediaGenerationProvider {
  readonly name = ELEVENLABS_PROVIDER_NAME
  private readonly env: NodeJS.ProcessEnv
  private readonly baseUrl: string
  private readonly fetchImpl: typeof fetch
  private readonly webhookTarget: ElevenLabsWebhookTarget

  constructor(options: ElevenLabsProviderOptions = {}) {
    this.env = options.env ?? process.env
    this.baseUrl = (options.baseUrl ?? ELEVENLABS_SERVERS.production).replace(/\/+$/, "")
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init))
    this.webhookTarget = options.webhookTarget ?? { type: "all" }
  }

  keyNames(): string[] {
    return [ELEVENLABS_API_KEY_ENV, ELEVENLABS_WEBHOOK_SECRET_ENV]
  }

  /** True when the API key is set. The webhook secret is needed only to receive webhooks. */
  configured(): boolean {
    return read(this.env, ELEVENLABS_API_KEY_ENV) !== undefined
  }

  capabilities(): ProviderCapabilities {
    const source = (url: string) => ({ url, read_at: ELEVENLABS_READ_AT })
    return {
      provider: this.name,
      kinds: [
        {
          kind: "video",
          models: Object.keys(ELEVENLABS_VIDEO_MODELS),
          completion: ["webhook", "polling"],
          sources: [source(ELEVENLABS_DOCS.videoCreate), source(ELEVENLABS_DOCS.videoGet), source(ELEVENLABS_DOCS.imageVideoWebhooks)],
          note: "Models from ByteDance, Google and Creatify, served by ElevenLabs. creatify-aurora animates a character image with speech audio and takes no prompt. Poll no more than once every 10 seconds.",
        },
        {
          kind: "image",
          models: Object.keys(ELEVENLABS_IMAGE_MODELS),
          completion: ["webhook", "polling"],
          sources: [source(ELEVENLABS_DOCS.imageCreate), source(ELEVENLABS_DOCS.imageGet), source(ELEVENLABS_DOCS.imageVideoWebhooks)],
          note: "Models from ByteDance, Google and OpenAI, served by ElevenLabs. Poll no more than once every 2 seconds.",
        },
        {
          kind: "music",
          models: [...ELEVENLABS_MUSIC_MODELS],
          completion: ["synchronous"],
          sources: [source(ELEVENLABS_DOCS.musicCompose)],
          note: "The response body is the audio. The Music API is for paid plans.",
        },
      ],
      unavailable: [
        {
          feature: "avatar-video",
          kind: "video",
          reason: 'ElevenLabs Avatars, key facts: "API access: Not available at launch; planned for future release"',
          source: source(ELEVENLABS_DOCS.avatars),
        },
      ],
    }
  }

  private key(): string {
    const key = read(this.env, ELEVENLABS_API_KEY_ENV)
    if (!key) throw new Error(`ElevenLabs is not configured: set ${ELEVENLABS_API_KEY_ENV}`)
    return key
  }

  async submit(submission: ProviderSubmission): Promise<SubmitOutcome> {
    if (submission.feature === "avatar-video") {
      return { accepted: false, reason: "unavailable", message: `avatar video has no ElevenLabs API access (${ELEVENLABS_DOCS.avatars}, read ${ELEVENLABS_READ_AT})` }
    }
    if (submission.media_kind === "music") return this.composeMusic(submission)
    const models = submission.media_kind === "video" ? ELEVENLABS_VIDEO_MODELS : ELEVENLABS_IMAGE_MODELS
    const model = models[submission.model]
    if (!model) return { accepted: false, reason: "unsupported-model", message: `no documented ${submission.media_kind} model ${JSON.stringify(submission.model)}` }
    const problem = undocumented(model, submission.parameters)
    if (problem) return problem
    const body: Rec = { model_id: submission.model, ...(model.prompt ? { prompt: submission.text } : {}), ...submission.parameters }
    if (submission.completion === "webhook") body.webhook = this.webhookTarget
    const response = await this.fetchImpl(`${this.baseUrl}/v1/flows/${submission.media_kind}`, {
      method: "POST",
      headers: { "xi-api-key": this.key(), "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!response.ok) return failureOf(response)
    const created = rec(await response.json())
    const id = str(created.id)
    const status = str(created.status)
    if (!id) return { accepted: false, reason: "unreadable-response", message: "the create response carried no id", status: response.status }
    return {
      accepted: true,
      provider_job_id: id,
      state: (status && STATE[status]) || "queued",
      provider_metadata: { status: status ?? null, prompt_sent: model.prompt, webhook: submission.completion === "webhook" ? this.webhookTarget : null },
    }
  }

  private async composeMusic(submission: ProviderSubmission): Promise<SubmitOutcome> {
    if (!(ELEVENLABS_MUSIC_MODELS as readonly string[]).includes(submission.model)) {
      return { accepted: false, reason: "unsupported-model", message: `no documented music model ${JSON.stringify(submission.model)}` }
    }
    const params = submission.parameters
    const allowed = [...ELEVENLABS_MUSIC_PARAMETERS.body, ...ELEVENLABS_MUSIC_PARAMETERS.query] as string[]
    const extra = Object.keys(params).filter((k) => !allowed.includes(k))
    if (extra.length) return { accepted: false, reason: "undocumented-parameter", message: `not documented for ${submission.model}: ${extra.join(", ")}` }
    const plan = params.composition_plan !== undefined && params.composition_plan !== null
    // musicCompose: `prompt` and `composition_plan` exclude each other; `music_length_ms` and `force_instrumental` go only with a prompt; `seed` cannot go with a prompt.
    const clash = plan ? ["music_length_ms", "force_instrumental"].filter((k) => k in params) : "seed" in params ? ["seed"] : []
    if (clash.length) {
      return { accepted: false, reason: "invalid-parameters", message: `${clash.join(", ")} cannot be sent ${plan ? "with composition_plan" : "with a prompt"}` }
    }
    const body: Rec = { model_id: submission.model, ...(plan ? {} : { prompt: submission.text }) }
    const query = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) {
      if ((ELEVENLABS_MUSIC_PARAMETERS.query as readonly string[]).includes(k)) query.set(k, String(v))
      else body[k] = v
    }
    const qs = query.toString()
    const response = await this.fetchImpl(`${this.baseUrl}/v1/music${qs ? `?${qs}` : ""}`, {
      method: "POST",
      headers: { "xi-api-key": this.key(), "content-type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!response.ok) return failureOf(response)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const observed_at = new Date().toISOString()
    const result: GenerationResult = {
      media_kind: "music",
      mime_type: musicMime(response.headers.get("content-type"), params.output_format),
      content: { kind: "bytes", bytes },
    }
    return {
      accepted: true,
      state: "succeeded",
      observation: { state: "succeeded", via: "synchronous", observed_at, result, provider_metadata: { prompt_sent: !plan, output_format: params.output_format ?? "auto" } },
    }
  }

  /** `GET /v1/flows/{video|image}/{id}`. Music has no status to poll: its response is the audio. */
  async status(job: { media_kind: MediaKind; provider_job_id: string }): Promise<Observation> {
    if (job.media_kind === "music") throw new Error("ElevenLabs music ends in its response; there is no status to poll")
    const response = await this.fetchImpl(`${this.baseUrl}/v1/flows/${job.media_kind}/${encodeURIComponent(job.provider_job_id)}`, {
      method: "GET",
      headers: { "xi-api-key": this.key() },
    })
    if (!response.ok) throw new Error(`ElevenLabs answered HTTP ${response.status} for generation ${job.provider_job_id}`)
    return observationFromGeneration(await response.json(), job.media_kind, "polling", new Date().toISOString())
  }

  async verifyWebhook(input: WebhookInput): Promise<WebhookVerification> {
    const secret = read(this.env, ELEVENLABS_WEBHOOK_SECRET_ENV)
    const check = verifyElevenLabsSignature(input.rawBody, headerValue(input.headers, ELEVENLABS_SIGNATURE_HEADER), secret, input.now)
    if (!check.ok) return { verified: false, reason: check.reason === "missing-secret" ? `missing-secret: set ${ELEVENLABS_WEBHOOK_SECRET_ENV}` : check.reason }
    try {
      return { verified: true, event: JSON.parse(input.rawBody) }
    } catch {
      return { verified: false, reason: "unparseable" }
    }
  }

  /**
   * A verified `flows_generation` event as an observation. The event names
   * the generation's id but not its kind: the result's kind is read from the
   * content's mime type, and the host's job keeps the kind it asked for. Any
   * other event type answers null.
   */
  observationFromWebhook(event: unknown, receivedAt?: Date): Observation | null {
    const e = rec(event)
    if (e.type !== ELEVENLABS_FLOWS_EVENT) return null
    const data = rec(e.data)
    const stamp = typeof e.event_timestamp === "number" ? new Date(e.event_timestamp * 1000).toISOString() : (receivedAt ?? new Date()).toISOString()
    const mime = str(data.content_mime_type) ?? ""
    const kind: MediaKind = mime.startsWith("image/") ? "image" : mime.startsWith("audio/") ? "music" : "video"
    const observation = observationFromGeneration(data, kind, "webhook", stamp)
    // The event is sent when the generation ends, so its timestamp is the provider's completion time.
    if (observation.result && typeof e.event_timestamp === "number") observation.result.completed_at = stamp
    return observation
  }
}

function undocumented(model: FlowsModel, parameters: Record<string, unknown>): Extract<SubmitOutcome, { accepted: false }> | null {
  const extra = Object.keys(parameters).filter((k) => !model.parameters.includes(k))
  if (extra.length) return { accepted: false, reason: "undocumented-parameter", message: `not documented for this model: ${extra.join(", ")}` }
  const missing = model.required.filter((k) => parameters[k] === undefined)
  if (missing.length) return { accepted: false, reason: "invalid-parameters", message: `required by this model: ${missing.join(", ")}` }
  return null
}
