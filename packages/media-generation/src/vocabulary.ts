/**
 * The words of media generation, as values. Each list is the whole set a
 * record may hold; a provider maps its own states onto these and keeps its own
 * words in `provider_metadata`.
 */

import { createHash } from "node:crypto"

/** What a job produces. A provider declares which of these it can make. */
export const MEDIA_KINDS = ["video", "image", "music"] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]

/**
 * A job's provider-neutral state. `queued` and `running` are on the way;
 * the four others are terminal and stay distinguishable: only `succeeded`
 * carries a result.
 */
export const JOB_STATES = ["queued", "running", "succeeded", "failed", "cancelled", "expired"] as const
export type JobState = (typeof JOB_STATES)[number]

export const TERMINAL_STATES = ["succeeded", "failed", "cancelled", "expired"] as const
export type TerminalState = (typeof TERMINAL_STATES)[number]

/** How a job came to be: through a provider's API, or made by hand in a provider's own app. */
export const JOB_ORIGINS = ["api", "manual"] as const
export type JobOrigin = (typeof JOB_ORIGINS)[number]

/** How a provider can tell the host that a job ended. */
export const COMPLETION_MODES = ["webhook", "polling", "synchronous"] as const
export type CompletionMode = (typeof COMPLETION_MODES)[number]

/** How one observation reached the host: one of the modes, or a person recording a clip made by hand. */
export const COMPLETION_VIA = ["webhook", "polling", "synchronous", "manual"] as const
export type CompletionVia = (typeof COMPLETION_VIA)[number]

/** IPTC Digital Source Type values a take records (IPTC NewsCodes, digitalsourcetype). */
export const DIGITAL_SOURCE_TYPES = ["trainedAlgorithmicMedia", "compositeWithTrainedAlgorithmicMedia", "digitalCapture"] as const
export type DigitalSourceType = (typeof DIGITAL_SOURCE_TYPES)[number]

/** What a record says for a field it could not read. A record never guesses. */
export const UNKNOWN = "unknown"

const member =
  <T extends string>(values: readonly T[]) =>
  (value: unknown): value is T =>
    typeof value === "string" && (values as readonly string[]).includes(value)

export const isMediaKind = member(MEDIA_KINDS)
export const isJobState = member(JOB_STATES)
export const isTerminalState = member(TERMINAL_STATES)
export const isCompletionMode = member(COMPLETION_MODES)
export const isDigitalSourceType = member(DIGITAL_SOURCE_TYPES)

/** The lowercase hex sha256 of a text (as UTF-8) or of bytes. */
export function sha256Hex(data: string | Uint8Array): string {
  return createHash("sha256").update(data).digest("hex")
}
