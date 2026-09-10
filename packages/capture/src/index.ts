/**
 * The capture core abstracted from gmtermux — a take lifecycle over a
 * pluggable device driver, one TLID naming rule, and provenance that survives
 * the process that captured it.
 *
 * A take is durable before it belongs to anything: choosing a composition or
 * an episode changes the destination, not the durability. Association is owned
 * elsewhere (`@miadi/musical-composition` for the studio domain,
 * `@miadi/inquiry-weave` / `@miadi/musical-composition-to-episode` for episodes); this
 * package only makes sure there is something whole to associate.
 *
 * @example
 * ```ts
 * import { Recorder, TakeStore } from "@miadi/capture"
 *
 * const store = new TakeStore("/sdcard/Recordings")
 * const recorder = new Recorder({
 *   driver: termuxDriver,          // the platform's CaptureDriver
 *   joiner: ffmpegJoiner,          // lossless segment join
 *   recordingsDir: store.dir,
 *   device: "larix",
 * })
 *
 * await recorder.start({ composition: "ep097-ceremony" }) // context freezes here
 * await recorder.pause()
 * await recorder.resume()
 * const take = await recorder.stop()
 * await store.recordCompletedTake(take)  // provenance now survives a restart
 * ```
 *
 * @packageDocumentation
 */

export {
  TLID_RE,
  tlidOf,
  takeFilename,
  tlidFromFilename,
  dateOfTlid,
} from "./tlid.js"
// The episodic-memory vocabulary a take speaks, re-exported so consumers of a
// take need not know which package owns the words.
export type {
  ArtifactKind,
  ArtifactOrigin,
  ArtifactReference,
  CaptureProvenance,
} from "@miadi/episodic-memory-schema"
export type { CaptureDriver, SegmentJoiner } from "./driver.js"
export {
  TAKE_DIGEST,
  TakeDigestMismatchError,
  copyTakeVerified,
  measureFile,
  sha256Bytes,
  sha256File,
  verifyFileDigest,
} from "./hash.js"
export type { VerifiedBytes } from "./hash.js"
export { Recorder } from "./lifecycle.js"
export type {
  CompletedTake,
  RecorderOptions,
  RecorderState,
  RecorderStatus,
  StartResult,
  TakeContext,
} from "./lifecycle.js"
export {
  TakeStore,
  TAKE_RECORD_SCHEMA,
  TAKE_SIDECAR_SUFFIX,
  assertSafeTakeName,
  toArtifactReference,
} from "./store.js"
export type { TakeListEntry, TakeRecord } from "./store.js"
export {
  AlreadyCapturingError,
  NotCapturingError,
  NotPausedError,
  SegmentJoinRequiredError,
  TakeNotFoundError,
  UnsafeTakeNameError,
} from "./errors.js"
