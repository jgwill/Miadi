/**
 * @miadi/capture-service — the deployable that puts the capture core behind
 * HTTP: start/pause/resume/stop over the driver seam, ranged playback,
 * Groq transcription sidecars, and one registration POST per take to the
 * chronicle registry at `{MIADI_CHRONICLE_MW_URL}/api/captures`.
 *
 * A take is durable on disk — bytes plus `.take.json` provenance — before the
 * registry hears one word about it. Registration failure queues and retries;
 * it never loses a take. Belonging is 0, 1, or 2 of
 * `{episode_path, composition}`, declared at start or stop or not at all: an
 * unassigned take is an inbox resident, whole, awaiting the human's choice.
 *
 * @example
 * ```ts
 * import {
 *   CaptureService,
 *   FileImportDriver,
 *   ConcatSegmentJoiner,
 *   resolveConfig,
 * } from "@miadi/capture-service"
 *
 * const service = new CaptureService({
 *   config: resolveConfig(),
 *   driver: new FileImportDriver(),
 *   joiner: new ConcatSegmentJoiner(),
 * })
 * service.createServer().listen(8770)
 * ```
 *
 * @packageDocumentation
 */

export {
  DEFAULT_PORT,
  FORBIDDEN_PORT,
  DEFAULT_MW_API_URL,
  DEFAULT_EXTENSION,
  DEFAULT_LANGUAGE,
  PORT_ENV,
  HOST_ENV,
  INBOX_ENV,
  CHRONICLE_ROOT_ENV,
  CHRONICLE_MW_URL_ENV,
  MW_API_URL_OVERRIDE_ENV,
  MW_API_URL_ENV,
  MW_URL_ENV_VARS,
  mwUrlFromEnv,
  DEVICE_ENV,
  DRIVER_ENV,
  PUBLIC_URL_ENV,
  LANGUAGE_ENV,
  DRIVER_NAMES,
  ForbiddenPortError,
  resolveConfig,
} from "./config.js"
export type { CaptureServiceConfig, ConfigOverrides, DriverName } from "./config.js"

export { CaptureService, ROUTE_PREFIX, statusOf } from "./service.js"
export type {
  CaptureServiceOptions,
  RegistrationOutcome,
  ServiceStatus,
  TakeListing,
} from "./service.js"

export {
  FileImportDriver,
  ConcatSegmentJoiner,
  MissingImportSourceError,
  supportsImport,
} from "./drivers/file-import.js"
export type { ImportCapableDriver } from "./drivers/file-import.js"

export {
  TERMUX_MICROPHONE_BINARY,
  TermuxMicrophoneDriver,
  termuxStartArgs,
  termuxStopArgs,
  termuxInfoArgs,
  waitForFileReady,
} from "./drivers/termux.js"
export type {
  CommandRunner,
  FileReadyOptions,
  TermuxDriverOptions,
  TermuxRecordOptions,
} from "./drivers/termux.js"

export {
  FFMPEG_BINARY,
  FFPROBE_BINARY,
  FfmpegSegmentJoiner,
  concatListContent,
  ffmpegJoinArgs,
  ffprobeDurationArgs,
  probeDurationSeconds,
} from "./drivers/ffmpeg.js"
export type { FfmpegJoinerOptions, ProbeDurationOptions } from "./drivers/ffmpeg.js"

export { decodeMonoF32, ffmpegDecodeArgs, probeTempo, tempoOfSamples } from "./drivers/decode.js"
export type { DecodeOptions, DecodedAudio } from "./drivers/decode.js"

export {
  PENDING_REGISTRATIONS_FILENAME,
  RegistrationQueue,
  belongingOf,
  buildRegistration,
  wireKindOf,
} from "./registration.js"
export type {
  Belonging,
  BuildRegistrationOptions,
  PendingRegistration,
  RegistryClient,
} from "./registration.js"

export {
  GROQ_KEY_ENV,
  GROQ_MODEL,
  GROQ_TRANSCRIPTIONS_URL,
  GROQ_TRANSLATIONS_URL,
  GroqTranscriber,
  TranscriptionUnavailableError,
  buildSidecar,
  parseEnvFile,
  readGroqKey,
  transcriptionSidecarPath,
} from "./transcription.js"
export type {
  GroqKeyOptions,
  GroqTranscriberOptions,
  Transcriber,
  TranscriptionResult,
  TranscriptionSidecar,
} from "./transcription.js"

export { HttpRefusal, mimeOf, readJsonBody, sendJson, serveFileRanged } from "./http.js"
