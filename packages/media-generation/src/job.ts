/**
 * A generation job: one request to a generator, its state, and how it ended.
 * The job keeps the provider's name and its own job id in fields; neither ever
 * enters a reference.
 */

import { promptRef, type PromptVersion, type PromptVersionRef } from "./prompt.js"
import { jobReference, newJobId } from "./reference.js"
import {
  UNKNOWN,
  isTerminalState,
  sha256Hex,
  type CompletionMode,
  type CompletionVia,
  type JobOrigin,
  type JobState,
  type MediaKind,
  type TerminalState,
} from "./vocabulary.js"

/** What a host asks for. The provider is chosen by the host, never by the request. */
export interface GenerationRequest {
  media_kind: MediaKind
  prompt: PromptVersion
  /** The model as the provider names it. */
  model: string
  /** Settings sent beside the prompt (duration, size, seed, references), in the provider's documented names. */
  parameters?: Record<string, unknown>
  /** A named capability the request depends on, such as `avatar-video`, checked against what the provider declares unavailable. */
  feature?: string
  /** How the host prefers to learn the job ended. The provider must declare it for the kind. */
  completion?: Exclude<CompletionMode, "synchronous">
  /** The person on whose behalf the job runs. */
  submitted_by: string
}

export interface JobFailure {
  /** A short category: the provider's own (`moderated`, `bad_prompt`) or `http_<status>`. */
  reason: string
  message?: string
}

export interface GenerationJob {
  job_id: string
  /** `miadi-media:job/<job_id>`. */
  reference: string
  origin: JobOrigin
  media_kind: MediaKind
  prompt: PromptVersionRef
  segment_id?: string
  shot?: string
  /** The adapter that ran it (`elevenlabs`), or the platform a manual clip was made on, or `unknown`. */
  provider: string
  /** As the provider reports it, or `unknown`. */
  model: string
  model_version: string
  parameters: Record<string, unknown>
  submitted_by: string
  submitted_at: string
  state: JobState
  ended_at?: string
  completion_via?: CompletionVia
  /** The provider's own id for the job, used to match a completion to it. */
  provider_job_id?: string
  /** The provider's own words: its states, its response, anything it reported that has no field here. */
  provider_metadata?: Record<string, unknown>
  failure?: JobFailure
  cost?: { amount: number; unit: string }
}

/** The generated media, before it is kept as a take. */
export type ResultContent = { kind: "bytes"; bytes: Uint8Array } | { kind: "url"; url: string; expires_at?: string }

export interface GenerationResult {
  media_kind: MediaKind
  mime_type: string
  content: ResultContent
  /** The sha256 of the bytes, once they are in hand. */
  sha256?: string
  byte_length?: number
  duration_ms?: number
  /** When the provider says the job completed, if it says. */
  completed_at?: string
}

/** One look at a job from the provider's side: a polled status, a webhook, or the submit response itself. */
export interface Observation {
  provider_job_id?: string
  state: JobState
  via: CompletionVia
  observed_at: string
  result?: GenerationResult
  failure?: JobFailure
  provider_metadata?: Record<string, unknown>
}

export interface ObservationOutcome {
  job: GenerationJob
  /** The job changed. */
  applied: boolean
  /** The job had already ended in this same state: a repeated notice. */
  duplicate: boolean
  /** The job had already ended in another state. The first terminal state stands. */
  conflict?: { recorded: TerminalState; received: TerminalState }
  /** The observation names another provider job. Nothing was applied. */
  mismatch?: true
  /** True exactly once per job: when it first ends in `succeeded`. Keep the result as a take then, and only then. */
  take_due: boolean
  /** The result carried by the observation, when `take_due`. */
  result?: GenerationResult
}

/** A queued job for a request, before it is sent. */
export function newJob(request: GenerationRequest, provider: string, now: Date = new Date(), jobId: string = newJobId()): GenerationJob {
  return {
    job_id: jobId,
    reference: jobReference(jobId),
    origin: "api",
    media_kind: request.media_kind,
    prompt: promptRef(request.prompt),
    ...(request.prompt.segment_id ? { segment_id: request.prompt.segment_id } : {}),
    ...(request.prompt.shot ? { shot: request.prompt.shot } : {}),
    provider,
    model: request.model,
    model_version: UNKNOWN,
    parameters: { ...(request.parameters ?? {}) },
    submitted_by: request.submitted_by,
    submitted_at: now.toISOString(),
    state: "queued",
  }
}

export interface ManualJobInput {
  media_kind: MediaKind
  prompt: PromptVersion
  submitted_by: string
  /** When the clip was asked for, if known. */
  submitted_at?: string
  /** When the clip came back, if known. */
  ended_at?: string
  /** The platform it was made on (`elevenlabs`), if known. Kept in a field, never in a reference. */
  platform?: string
  model?: string
  model_version?: string
  parameters?: Record<string, unknown>
  provider_metadata?: Record<string, unknown>
}

/** A job for a clip made by hand in a provider's own app. Every field nobody could read says `unknown`. */
export function manualJob(input: ManualJobInput, jobId: string = newJobId()): GenerationJob {
  return {
    job_id: jobId,
    reference: jobReference(jobId),
    origin: "manual",
    media_kind: input.media_kind,
    prompt: promptRef(input.prompt),
    ...(input.prompt.segment_id ? { segment_id: input.prompt.segment_id } : {}),
    ...(input.prompt.shot ? { shot: input.prompt.shot } : {}),
    provider: input.platform ?? UNKNOWN,
    model: input.model ?? UNKNOWN,
    model_version: input.model_version ?? UNKNOWN,
    parameters: { ...(input.parameters ?? {}) },
    submitted_by: input.submitted_by,
    submitted_at: input.submitted_at ?? UNKNOWN,
    state: "succeeded",
    ended_at: input.ended_at ?? UNKNOWN,
    completion_via: "manual",
    ...(input.provider_metadata ? { provider_metadata: { ...input.provider_metadata } } : {}),
  }
}

const ORDER: Record<JobState, number> = { queued: 0, running: 1, succeeded: 2, failed: 2, cancelled: 2, expired: 2 }

/**
 * Apply one observation to a job, returning a new job. Pure: the host stores
 * the result. A repeated terminal notice changes nothing and is reported as a
 * duplicate; a terminal notice that disagrees with the recorded end is
 * reported as a conflict and the first end stands. `take_due` is true only on
 * the observation that first ends the job in `succeeded`, so a host that keeps
 * a take when, and only when, `take_due` is true never keeps two for one job.
 */
export function applyObservation(job: GenerationJob, observation: Observation): ObservationOutcome {
  if (job.provider_job_id && observation.provider_job_id && job.provider_job_id !== observation.provider_job_id) {
    return { job, applied: false, duplicate: false, mismatch: true, take_due: false }
  }
  if (isTerminalState(job.state)) {
    if (!isTerminalState(observation.state)) return { job, applied: false, duplicate: false, take_due: false }
    if (observation.state === job.state) return { job, applied: false, duplicate: true, take_due: false }
    return { job, applied: false, duplicate: false, conflict: { recorded: job.state, received: observation.state }, take_due: false }
  }
  if (!isTerminalState(observation.state)) {
    if (ORDER[observation.state] <= ORDER[job.state]) return { job, applied: false, duplicate: false, take_due: false }
    return { job: withMetadata({ ...job, state: observation.state }, observation), applied: true, duplicate: false, take_due: false }
  }
  const ended: GenerationJob = withMetadata(
    {
      ...job,
      ...(observation.provider_job_id && !job.provider_job_id ? { provider_job_id: observation.provider_job_id } : {}),
      state: observation.state,
      ended_at: observation.result?.completed_at ?? observation.observed_at,
      completion_via: observation.via,
      ...(observation.failure ? { failure: { ...observation.failure } } : {}),
    },
    observation,
  )
  const take_due = observation.state === "succeeded" && observation.result !== undefined
  return { job: ended, applied: true, duplicate: false, take_due, ...(take_due ? { result: observation.result } : {}) }
}

function withMetadata(job: GenerationJob, observation: Observation): GenerationJob {
  if (!observation.provider_metadata) return job
  return { ...job, provider_metadata: { ...(job.provider_metadata ?? {}), ...observation.provider_metadata } }
}

export type MaterializedResult = GenerationResult & { content: { kind: "bytes"; bytes: Uint8Array }; sha256: string; byte_length: number }

/**
 * The result with its bytes in hand and their sha256. A URL result is
 * downloaded once; a provider's download URL may expire, so do this when the
 * result arrives. The URL never appears in an error, since a signed URL is a
 * credential for as long as it lives.
 */
export async function materializeResult(result: GenerationResult, fetchImpl: typeof fetch = fetch): Promise<MaterializedResult> {
  let bytes: Uint8Array
  if (result.content.kind === "bytes") {
    bytes = result.content.bytes
  } else {
    const response = await fetchImpl(result.content.url)
    if (!response.ok) throw new Error(`the result could not be downloaded: HTTP ${response.status}`)
    bytes = new Uint8Array(await response.arrayBuffer())
  }
  const sha256 = sha256Hex(bytes)
  if (result.sha256 && result.sha256 !== sha256) throw new Error("the downloaded bytes do not match the sha256 the result declared")
  return { ...result, content: { kind: "bytes", bytes }, sha256, byte_length: bytes.byteLength }
}
