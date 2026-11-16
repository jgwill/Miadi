/**
 * The service a host consumes. It holds no jobs: each call takes a job and
 * returns the next one, and the host stores it beside the episode. The
 * provider is handed in once, at startup.
 */

import { applyObservation, newJob, type GenerationJob, type GenerationRequest, type ObservationOutcome } from "./job.js"
import { checkRequest, declaresCompletion, type MediaGenerationProvider, type ProviderCapabilities, type RequestProblem, type WebhookInput } from "./provider.js"
import { isTerminalState, type CompletionMode } from "./vocabulary.js"

export type SubmitResult =
  /** The request reached the provider. The job is `failed` when the provider refused it, so the attempt stays on record. */
  | { ok: true; job: GenerationJob; outcome?: ObservationOutcome }
  /** The request never left the host. No job exists. */
  | { ok: false; problem: RequestProblem }

export type WebhookResult =
  | { verified: false; reason: string }
  /** Verified, but not the completion of a job (another event type). */
  | { verified: true; ignored: true }
  /** Verified, and no job the host holds has this provider id. */
  | { verified: true; unknown_job: string }
  | { verified: true; outcome: ObservationOutcome }

export interface MediaGenerationService {
  readonly provider: string
  configured(): boolean
  capabilities(): ProviderCapabilities
  check(request: GenerationRequest): RequestProblem | null
  submit(request: GenerationRequest, options?: { now?: Date; job_id?: string }): Promise<SubmitResult>
  /** Ask the provider where a job stands. A job that has already ended is returned unchanged, without a call. */
  poll(job: GenerationJob): Promise<ObservationOutcome>
  /**
   * Verify a webhook, read it as an observation and apply it to the job the
   * host finds by the provider's job id. An unverified webhook changes nothing.
   */
  receiveWebhook(input: WebhookInput, findJob: (providerJobId: string) => GenerationJob | null | undefined | Promise<GenerationJob | null | undefined>): Promise<WebhookResult>
}

export function createMediaGenerationService(provider: MediaGenerationProvider): MediaGenerationService {
  const capabilities = () => provider.capabilities()
  const check = (request: GenerationRequest): RequestProblem | null => {
    const problem = checkRequest(capabilities(), request)
    if (problem) return problem
    if (!provider.configured()) {
      return { reason: "not-configured", message: `${provider.name} is not configured: set ${provider.keyNames().join(", ")}` }
    }
    return null
  }

  return {
    provider: provider.name,
    configured: () => provider.configured(),
    capabilities,
    check,

    async submit(request, options = {}) {
      const problem = check(request)
      if (problem) return { ok: false, problem }
      const now = options.now ?? new Date()
      const job = newJob(request, provider.name, now, options.job_id)
      const kind = capabilities().kinds.find((k) => k.kind === request.media_kind)!
      const completion: CompletionMode = kind.completion.includes("synchronous") ? "synchronous" : (request.completion ?? (kind.completion.includes("polling") ? "polling" : "webhook"))
      const outcome = await provider.submit({
        job_id: job.job_id,
        media_kind: job.media_kind,
        model: job.model,
        text: request.prompt.text,
        parameters: job.parameters,
        ...(request.feature ? { feature: request.feature } : {}),
        completion,
      })
      if (!outcome.accepted) {
        const failed: GenerationJob = {
          ...job,
          state: "failed",
          ended_at: now.toISOString(),
          completion_via: "synchronous",
          failure: { reason: outcome.reason, ...(outcome.message ? { message: outcome.message } : {}) },
          ...(outcome.provider_metadata ? { provider_metadata: outcome.provider_metadata } : {}),
        }
        return { ok: true, job: failed }
      }
      const sent: GenerationJob = {
        ...job,
        ...(outcome.provider_job_id ? { provider_job_id: outcome.provider_job_id } : {}),
        ...(outcome.provider_metadata ? { provider_metadata: outcome.provider_metadata } : {}),
      }
      if (!outcome.observation) return { ok: true, job: { ...sent, state: outcome.state } }
      const applied = applyObservation(sent, outcome.observation)
      return { ok: true, job: applied.job, outcome: applied }
    },

    async poll(job) {
      if (isTerminalState(job.state)) return { job, applied: false, duplicate: false, take_due: false }
      if (!job.provider_job_id) throw new Error(`job ${job.job_id} has no provider job id to poll`)
      if (!provider.status || !declaresCompletion(capabilities(), job.media_kind, "polling")) {
        throw new Error(`${provider.name} does not report ${job.media_kind} completion by polling`)
      }
      const observation = await provider.status({ media_kind: job.media_kind, provider_job_id: job.provider_job_id })
      return applyObservation(job, observation)
    },

    async receiveWebhook(input, findJob) {
      if (!provider.verifyWebhook || !provider.observationFromWebhook) return { verified: false, reason: `${provider.name} declares no webhook` }
      const verification = await provider.verifyWebhook(input)
      if (!verification.verified) return verification
      const observation = provider.observationFromWebhook(verification.event, input.now)
      if (!observation) return { verified: true, ignored: true }
      if (!observation.provider_job_id) return { verified: true, ignored: true }
      const job = await findJob(observation.provider_job_id)
      if (!job) return { verified: true, unknown_job: observation.provider_job_id }
      return { verified: true, outcome: applyObservation(job, observation) }
    },
  }
}
