/**
 * HTTP access to a capture service — the canonical `/api/recordings`
 * envelope, the pixel dialect gmtermux serves today, and a dependency-free
 * fetch client normalizing both into one set of shapes.
 *
 * @example
 * ```ts
 * import { CaptureApiClient } from "@miadi/capture-client"
 *
 * const recorder = new CaptureApiClient({
 *   baseUrl: "https://recorder.local:8768",
 *   dialect: "pixel",                       // a choice, never a default
 * })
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
  normalizeRegister,
  normalizeTakeList,
  pixelCompositionsOf,
} from "./envelope.js"
export type {
  CaptureDialect,
  CaptureRegistration,
  CaptureRoutes,
  ControlResult,
  PixelCompositionRef,
  RecorderWireState,
  RecorderWireStatus,
  RegisterWireResult,
  StartWireResult,
  StopWireResult,
  TakeListResult,
  TakeSummary,
} from "./envelope.js"
export {
  CaptureApiClient,
  CAPTURE_URL_ENV,
  DEFAULT_REGISTER_ROUTE,
  LEGACY_CAPTURE_URL_ENV,
} from "./client.js"
export type { CaptureClientOptions } from "./client.js"
