/**
 * Ground for /docs/capture.
 *
 * Transcribed from the family's own READMEs and manifests
 * (`packages/capture{,-client,-service,-ui}`, `packages/musical-composition`,
 * `packages/musical-composition-to-episode`) plus the registry versions read on the
 * stamped date. Nothing here is fetched at runtime.
 */

export const TRANSCRIBED_ON = "2026-08-16"

export const STATUS: { label: string; value: string }[] = [
  { label: "Core", value: "@miadi/capture 0.1.1 (npm)" },
  { label: "Service", value: "@miadi/capture-service 0.1.0 · port 8770" },
  { label: "UI", value: "@miadi/capture-ui 0.1.0 · headless-first" },
  { label: "Kinds", value: "audio · video · midi · other" },
]

export interface Layer {
  layer: string
  is: string
}

/** The stack, top consumer first — the shape the service README draws. */
export const LAYERS: Layer[] = [
  { layer: "UI panels · MCP tools · forgewright · scripts", is: "Consumers. They construct their own client." },
  { layer: "@miadi/capture-client", is: "The envelope + fetch, and register()." },
  { layer: "@miadi/capture-service", is: "HTTP over the core — the deployable." },
  { layer: "@miadi/capture", is: "Recorder + TakeStore + the CaptureDriver seam." },
  { layer: "drivers", is: "file-import (reference) · termux (built, device-untested)." },
]

export interface Owned {
  name: string
  is: string
}

export const OWNS: Owned[] = [
  {
    name: "Recorder",
    is: "start / pause / resume / stop with lossless segment join. Context freezes at start() — the Songbird rule — and every failure leaves more than nothing: a join that cannot happen retains its segments and the recorder stays paused.",
  },
  {
    name: "TLID",
    is: "YYMMDDHHMMSS, the take's local-instant name. Implemented three times in gmtermux; this is the one copy.",
  },
  {
    name: "TakeStore",
    is: "The flat take library plus a <take>.take.json provenance sidecar — closing the defect where provenance lived only in process memory and degraded to file mtime after a restart.",
  },
  {
    name: "CaptureDriver / SegmentJoiner",
    is: "The device seam. Termux, ALSA, or any host that owns a capture device implements these; the lifecycle never learns which.",
  },
]

export const REFUSES: Owned[] = [
  {
    name: "Association",
    is: "A take is durable before it belongs to anything. Binding to a musical-composition is the studio domain's act; binding to a chronicle episode belongs to inquiry-weave / musical-composition-to-episode.",
  },
  { name: "Transport", is: "The HTTP envelope lives in @miadi/capture-client." },
  {
    name: "Bytes at rest beyond the library directory",
    is: "Registries hold records and URIs, never media.",
  },
]

export interface Route {
  verb: string
  route: string
  answers: string
}

export const ROUTES: Route[] = [
  { verb: "start", route: "POST /api/captures/start", answers: "{success, filename, filepath, startedAt, context}" },
  { verb: "pause", route: "POST /api/captures/pause", answers: "{success, segments}" },
  { verb: "resume", route: "POST /api/captures/resume", answers: "{success, segment}" },
  {
    verb: "stop",
    route: "POST /api/captures/stop",
    answers: "{success, filename, tlid, segments, durationSeconds, capture, belonging, registration}",
  },
  { verb: "transcribe", route: "POST /api/captures/transcribe", answers: "{success, filename, cached, transcription}" },
  { verb: "status", route: "GET /api/captures/status", answers: "RecorderStatus + {driver, takesDir, device, pendingRegistrations}" },
  { verb: "list", route: "GET /api/captures", answers: "{takes: [{filename, kind, sizeBytes, modifiedAt, hasProvenance, hasTranscription}]}" },
  { verb: "audio", route: "GET /api/captures/audio/<filename>", answers: "the bytes; honors Range: (206/416) for a seeking player" },
  { verb: "describe", route: "GET /", answers: "service identity and the route table" },
]

export interface UiExport {
  name: string
  is: string
}

export const UI_EXPORTS: UiExport[] = [
  {
    name: "useCaptureLifecycle",
    is: "The lifecycle as a hook: idle → recording ⇄ paused → idle, elapsed time, error surface, belonging carried per the timing ruling.",
  },
  { name: "RecordButton", is: "One <button>: Record when idle, Stop when rolling." },
  { name: "RecorderPanel", is: "State, elapsed, take in flight, pause/resume/stop, error alert." },
  { name: "TakeList", is: "Filename, kind badge, origin, duration, belonging or INBOX marker, transcription marker." },
  { name: "InboxView", is: "TakeList filtered to takes with no declared belonging, each row offering assignment." },
  { name: "AssignToEpisodePicker", is: "Assigns one take to a host-provided episode via client.register(), always carrying the take's ORIGINAL id." },
]

export interface Role {
  role: string
  pkg: string
  is: string
}

/** Three roles once entangled in @miadi/composition. Ruled fully separate. */
export const ROLES: Role[] = [
  {
    role: "The device act of capturing",
    pkg: "@miadi/capture · @miadi/capture-client",
    is: "A take: one device, one unrepeatable instant.",
  },
  {
    role: "The studio artifact domain",
    pkg: "@miadi/musical-composition",
    is: "What a studio makes OF captures — key, capo, tempo, sections, chords, and the takes gathered around them.",
  },
  {
    role: "The migration weaver (transitional)",
    pkg: "@miadi/musical-composition-to-episode",
    is: "Reads a legacy gmtermux composition folder and weaves its provenance into a chronicle episode. A strangler-fig instrument, not a domain home.",
  },
]

export const CAPTURE_ISSUE_REFS: [string, string][] = [
  ["jgwill/Miadi#467", "the publish ranges"],
]
