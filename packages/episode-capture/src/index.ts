/**
 * @miadi/episode-capture — the association ceremony for a capture.
 *
 * `@miadi/capture` makes a take durable and says, in its own header, that
 * association is owned elsewhere. This is elsewhere: binding a take to a
 * chronicle episode as a `captures/<tlid>/` bundle with a verified digest,
 * its transcription outputs, and a `capture.json` describing all of it.
 *
 * Ported from gmtermux `web/pixel/episodes/captures.js`, which wrote every
 * capture bundle the chronicle holds. What came across: the bundle shape,
 * hashing, atomic writes, the containment checks, and the receipt written
 * back. What did not: HTTP status codes thrown from a storage layer, a global
 * recordings directory, and `readFileSync` hashing that blocks the recorder's
 * event loop on a phone.
 *
 * It is a **library, not a service**, and requireable as well as importable,
 * so the phone, the HTTP service and a hermetic test all perform one
 * ceremony. It has no network and no registry client: it returns the artifact
 * references, and the caller decides who hears about them.
 */

export {
  BundlePathError,
  CAPTURES_FOLDER,
  assertContained,
  assertSafeFilename,
  bundlePathsFor,
  bundleStem,
  insideBundle,
  outputFilenameFor,
} from "./paths.js"
export type { BundlePaths } from "./paths.js"

export {
  BundleStoreError,
  MAX_DESCRIPTOR_BYTES,
  bundleArtifacts,
  readDescriptor,
  storeCaptureBundle,
} from "./store.js"
export type {
  EpisodeCaptureDescriptor,
  EpisodeCaptureRecord,
  EpisodeTarget,
  StoreBundleOptions,
  StoredBundle,
  TranscriptionOutputInput,
} from "./store.js"

export {
  priorRecordId,
  recordsFromAnswer,
  updateBundleRegistration,
} from "./receipt.js"
export type { RegistrationAnswer, RegistrationResult } from "./receipt.js"

export {
  listEpisodeBundles,
  readBundle,
  unbindBundle,
  verifyBundle,
} from "./read.js"
export type { BundleVerdict, FileVerdict, ReadBundle } from "./read.js"

export { MAX_TRANSCRIPT_BYTES, readEpisodeTakes } from "./takes.js"
export type {
  EpisodeTake,
  ReadEpisodeTakesOptions,
  TakeAudio,
  TakeFile,
  TakeTranscript,
  TranscriptAbsence,
} from "./takes.js"
