/**
 * `@miadi/media-generation` — the media generation layer between the Factory
 * and whichever provider generates the media.
 *
 * A workspace asks for a clip, follows the job, and keeps the result as a take
 * without learning which provider made it. This package holds the contract as
 * types and pure functions: prompt versions, jobs and their provider-neutral
 * states, observations applied without duplicate takes, the result, the
 * generated take record, a manual job for a clip made by hand, references that
 * never name the provider, and the provider interface with its declared
 * capabilities and its webhook-verification hook. No vendor SDK, no
 * credentials, no storage: the host keeps jobs and takes beside the episode and
 * the bytes outside git.
 */

export * from "./vocabulary.js"
export * from "./prompt.js"
export * from "./reference.js"
export * from "./job.js"
export * from "./take.js"
export * from "./provider.js"
export * from "./service.js"
