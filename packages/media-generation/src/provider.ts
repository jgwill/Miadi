/**
 * The provider contract. A provider declares what it can make and how it
 * reports completion, and states with a source what it cannot do. The host
 * hands one provider to `createMediaGenerationService` at startup.
 */

import type { JobState, MediaKind, CompletionMode } from "./vocabulary.js"
import type { JobFailure, Observation } from "./job.js"

/** Where a claim about a provider was read, and when. */
export interface DocSource {
  url: string
  read_at: string
}

export interface KindCapability {
  kind: MediaKind
  /** The models the provider can be asked for, as it names them. */
  models: readonly string[]
  /** How completion reaches the host for this kind. */
  completion: readonly CompletionMode[]
  sources: readonly DocSource[]
  note?: string
}

/** Something a person might expect from this provider that it cannot do, with where that was read. */
export interface UnavailableFeature {
  feature: string
  kind?: MediaKind
  reason: string
  source: DocSource
}

export interface ProviderCapabilities {
  provider: string
  kinds: readonly KindCapability[]
  unavailable: readonly UnavailableFeature[]
}

/** What the service sends a provider: the request without the record-keeping. */
export interface ProviderSubmission {
  job_id: string
  media_kind: MediaKind
  model: string
  /** The prompt version's exact text. */
  text: string
  parameters: Record<string, unknown>
  feature?: string
  /** How completion should reach the host. */
  completion: CompletionMode
}

export type SubmitOutcome =
  | {
      accepted: true
      provider_job_id?: string
      state: JobState
      /** Set when the response itself carried the end of the job (a synchronous provider). */
      observation?: Observation
      provider_metadata?: Record<string, unknown>
    }
  | ({ accepted: false; status?: number; provider_metadata?: Record<string, unknown> } & JobFailure)

export interface WebhookInput {
  /** The request body exactly as received. Verification runs over these bytes. */
  rawBody: string
  headers: Record<string, string | string[] | undefined>
  now?: Date
}

export type WebhookVerification = { verified: true; event: unknown } | { verified: false; reason: string }

export interface MediaGenerationProvider {
  /** Kept in the job's `provider` field, never in a reference. */
  readonly name: string
  /** The environment names this provider reads, so a host can say what is missing without showing values. */
  keyNames(): string[]
  configured(): boolean
  capabilities(): ProviderCapabilities
  submit(submission: ProviderSubmission): Promise<SubmitOutcome>
  /** Required when a kind declares `polling`. */
  status?(job: { media_kind: MediaKind; provider_job_id: string }): Promise<Observation>
  /** The webhook-signature verification hook. Required when a kind declares `webhook`. */
  verifyWebhook?(input: WebhookInput): Promise<WebhookVerification>
  /** A verified event read as an observation, or null for an event that is not a job's completion. */
  observationFromWebhook?(event: unknown, receivedAt?: Date): Observation | null
}

export type RequestProblemReason = "unavailable" | "unsupported-kind" | "unsupported-model" | "unsupported-completion" | "not-configured"

export interface RequestProblem {
  reason: RequestProblemReason
  message: string
  source?: DocSource
}

/** Whether the provider declares a completion mode for a kind. */
export function declaresCompletion(capabilities: ProviderCapabilities, kind: MediaKind, mode: CompletionMode): boolean {
  return capabilities.kinds.some((k) => k.kind === kind && k.completion.includes(mode))
}

/**
 * Check a request against what a provider declares, before anything is sent.
 * A feature the provider declares unavailable is refused with its source.
 */
export function checkRequest(
  capabilities: ProviderCapabilities,
  request: { media_kind: MediaKind; model: string; feature?: string; completion?: Exclude<CompletionMode, "synchronous"> },
): RequestProblem | null {
  if (request.feature) {
    const gone = capabilities.unavailable.find((u) => u.feature === request.feature && (u.kind === undefined || u.kind === request.media_kind))
    if (gone) return { reason: "unavailable", message: `${capabilities.provider}: ${gone.feature}: ${gone.reason}`, source: gone.source }
  }
  const kind = capabilities.kinds.find((k) => k.kind === request.media_kind)
  if (!kind) return { reason: "unsupported-kind", message: `${capabilities.provider} makes no ${request.media_kind}` }
  if (!kind.models.includes(request.model)) {
    return { reason: "unsupported-model", message: `${capabilities.provider} declares no ${request.media_kind} model ${JSON.stringify(request.model)}` }
  }
  if (request.completion && !kind.completion.includes(request.completion) && !kind.completion.includes("synchronous")) {
    return { reason: "unsupported-completion", message: `${capabilities.provider} does not report ${request.media_kind} completion by ${request.completion}` }
  }
  return null
}

/** One header's value, case ignored; the first when repeated. */
export function headerValue(headers: WebhookInput["headers"], name: string): string | undefined {
  const wanted = name.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() !== wanted) continue
    return Array.isArray(value) ? value[0] : value
  }
  return undefined
}
