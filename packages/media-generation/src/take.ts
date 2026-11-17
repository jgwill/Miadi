/**
 * A generated take: the episode's record of one result, with the job that
 * made it. The bytes live outside git; the record names them by digest and,
 * when the host stored them, by path. A person's judgment of the take (circled,
 * hold, no good, pick) is its own record and is not kept here.
 */

import { tlidOf } from "@miadi/capture"
import type { GenerationJob, MaterializedResult } from "./job.js"
import { takeAddress } from "./reference.js"
import type { DigitalSourceType, MediaKind } from "./vocabulary.js"

export interface GeneratedTake {
  /** `YYMMDDHHMMSS`, local time, the capture naming rule. */
  tlid: string
  /** Which instant the TLID was taken from. */
  tlid_source: "provider_completed_at" | "received_at"
  /** `miadi-chronicle:<episode>/captures/<tlid>`. */
  address: string
  episode: string
  origin: "generated"
  digital_source_type: DigitalSourceType
  /** The job that made it (`job_id`). */
  generated_by: string
  job_reference: string
  /** The prompt the take answers, which is the shot. */
  shot: string
  prompt_version: number
  segment_id?: string
  /** Counts within the shot across its prompt versions, from 1. */
  take_no: number
  media_kind: MediaKind
  mime_type: string
  sha256: string
  byte_length: number
  duration_ms?: number
  /** Where the host stored the bytes, outside git. */
  media_path?: string
  /** A C2PA manifest found in the file, as read. Compared with the job, never trusted over it. */
  c2pa?: { present: boolean; claims?: unknown }
  received_at: string
}

/** The next take number in a shot: one more than the highest already kept, across every prompt version of the shot. */
export function nextTakeNo(takes: readonly Pick<GeneratedTake, "shot" | "take_no">[], shot: string): number {
  return takes.filter((t) => t.shot === shot).reduce((max, t) => Math.max(max, t.take_no), 0) + 1
}

export interface GeneratedTakeInput {
  job: GenerationJob
  /** The result with its bytes in hand (`materializeResult`). */
  result: MaterializedResult
  episode: string | number
  /** When the host received the result. */
  received_at: Date
  /** The takes already kept for this episode, to number this one and to refuse a second take of one job. */
  existing?: readonly GeneratedTake[]
  media_path?: string
  /** `trainedAlgorithmicMedia` unless the host knows the take was composited with captured media. */
  digital_source_type?: DigitalSourceType
  c2pa?: { present: boolean; claims?: unknown }
}

/**
 * The take record for a job's result. When `existing` already holds a take of
 * this job with the same bytes, that take is returned unchanged, so a repeated
 * notice keeps one take. The TLID is the provider's completion time when it
 * reports one, the time the host received the result otherwise, and the record
 * says which.
 */
export function generatedTake(input: GeneratedTakeInput): GeneratedTake {
  const { job, result } = input
  if (job.state !== "succeeded") throw new Error(`job ${job.job_id} is ${job.state}: only a succeeded job has a take`)
  const existing = input.existing ?? []
  const same = existing.find((t) => t.generated_by === job.job_id && t.sha256 === result.sha256)
  if (same) return same
  const completed = result.completed_at ? new Date(result.completed_at) : null
  const fromProvider = completed !== null && !Number.isNaN(completed.getTime())
  const instant = fromProvider ? completed! : input.received_at
  const tlid = tlidOf(instant)
  const episode = String(input.episode)
  return {
    tlid,
    tlid_source: fromProvider ? "provider_completed_at" : "received_at",
    address: takeAddress(episode, tlid),
    episode,
    origin: "generated",
    digital_source_type: input.digital_source_type ?? "trainedAlgorithmicMedia",
    generated_by: job.job_id,
    job_reference: job.reference,
    shot: job.prompt.prompt_id,
    prompt_version: job.prompt.version,
    ...(job.segment_id ? { segment_id: job.segment_id } : {}),
    take_no: nextTakeNo(existing, job.prompt.prompt_id),
    media_kind: result.media_kind,
    mime_type: result.mime_type,
    sha256: result.sha256,
    byte_length: result.byte_length,
    ...(result.duration_ms !== undefined ? { duration_ms: result.duration_ms } : {}),
    ...(input.media_path ? { media_path: input.media_path } : {}),
    ...(input.c2pa ? { c2pa: input.c2pa } : {}),
    received_at: input.received_at.toISOString(),
  }
}
