/**
 * HTTP access to a recording service — the canonical `/api/recordings`
 * envelope, the pixel dialect gmtermux serves today, and a dependency-free
 * fetch client normalizing both into one set of shapes.
 *
 * @example
 * ```ts
 * import { RecordingApiClient } from "@miadi/recording-client"
 *
 * const recorder = new RecordingApiClient() // local pixel recorder by default
 * await recorder.start()
 * const status = await recorder.status()    // { state: "recording", ... }
 * const done = await recorder.stop()        // { ok, filename, durationSeconds }
 * const { takes } = await recorder.list()
 * ```
 *
 * @packageDocumentation
 */

export {
  CANONICAL_ROUTES,
  PIXEL_ROUTES,
  routesFor,
  normalizeStatus,
  normalizeStart,
  normalizeControl,
  normalizeStop,
  normalizeTakeList,
} from "./envelope.js"
export type {
  ControlResult,
  RecorderWireState,
  RecorderWireStatus,
  RecordingDialect,
  RecordingRoutes,
  StartWireResult,
  StopWireResult,
  TakeListResult,
  TakeSummary,
} from "./envelope.js"
export {
  RecordingApiClient,
  DEFAULT_RECORDER_URL,
  RECORDER_URL_ENV,
} from "./client.js"
export type { RecordingClientOptions } from "./client.js"
