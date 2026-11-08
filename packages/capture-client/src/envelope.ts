/**
 * The capture wire envelope — one definition of what crosses a capture
 * service's HTTP boundary, in both dialects that exist.
 *
 * **canonical** is the hub form: `/api/recordings/*`, the envelope a Next
 * route-handler deployment serves. **pixel** is the device form gmtermux's
 * Pixel Recorder serves today (`web/pixel/routes/recording.js`, verified
 * against the source 2026-08-08): bare `/start`, `/stop`, `/pause`,
 * `/resume`, `/status`, `/recordings`, `/audio/:filename`. (The hub routes
 * still say `recordings` on the wire — the service-side rename lands
 * separately; this envelope speaks the routes as served.)
 *
 * Canonical record shapes (`RecorderStatus`, `CompletedTake`, `TakeRecord`)
 * belong to `@miadi/capture` and are imported as types, never re-declared.
 * This file describes only the envelope around them — and the *normalized*
 * client-side summaries a caller receives, which are deliberately the same
 * regardless of dialect.
 */

import type { ArtifactOrigin, CaptureProvenance } from "@miadi/capture"

export type CaptureDialect = "canonical" | "pixel"

export interface CaptureRoutes {
  status: string
  start: string
  pause: string
  resume: string
  stop: string
  list: string
  audio: (filename: string) => string
}

/** The hub form. */
export const CANONICAL_ROUTES: CaptureRoutes = {
  status: "/api/recordings/status",
  start: "/api/recordings/start",
  pause: "/api/recordings/pause",
  resume: "/api/recordings/resume",
  stop: "/api/recordings/stop",
  list: "/api/recordings",
  audio: (filename: string) => `/api/recordings/audio/${encodeURIComponent(filename)}`,
}

/** The device form gmtermux serves today. */
export const PIXEL_ROUTES: CaptureRoutes = {
  status: "/status",
  start: "/start",
  pause: "/pause",
  resume: "/resume",
  stop: "/stop",
  list: "/recordings",
  audio: (filename: string) => `/audio/${encodeURIComponent(filename)}`,
}

export function routesFor(dialect: CaptureDialect): CaptureRoutes {
  return dialect === "pixel" ? PIXEL_ROUTES : CANONICAL_ROUTES
}

// ── Normalized shapes — what a caller receives, dialect-independent ─────────

export type RecorderWireState = "idle" | "recording" | "paused"

export interface RecorderWireStatus {
  state: RecorderWireState
  /** Basename of the take in flight, or null when idle. */
  filename: string | null
  /** ISO instant the take began, or null when unknown or idle. */
  startedAt: string | null
  /** Banked segments so far; 0 when the service does not report them. */
  segments: number
}

export interface ControlResult {
  ok: boolean
  /** The service's own error words, when it refused. */
  error?: string
}

export interface StartWireResult extends ControlResult {
  filename?: string
  startedAt?: string
}

export interface StopWireResult extends ControlResult {
  filename?: string
  durationSeconds?: number
  /** Present only when the service reports provenance (canonical stop). */
  capture?: CaptureProvenance
}

export interface TakeSummary {
  filename: string
  kind: "audio" | "video" | "midi" | "other"
  sizeBytes?: number
  modifiedAt?: string
  hasTranscription?: boolean
}

export interface TakeListResult {
  takes: TakeSummary[]
  /** Entries the service sent that failed normalization — counted, never kept. */
  ignoredCount: number
}

/**
 * One capture record as POSTed to a registry route. Snake_case is the wire
 * form. `id` honors the id law: when registering a capture that already has
 * an identity (assigning it to an episode or composition later), pass the
 * original id — never mint a second name for the same take.
 */
/**
 * One record on the registry's wire.
 *
 * This mirrors the medicine wheel's own schema at `app/api/captures/route.ts`,
 * which is `.passthrough()` — it accepts fields it does not declare, and the
 * live store proves which of those are load-bearing. Measured against the
 * wheel at the time of writing: **102 records, 36 `audio` and 66 `other`,
 * every one of the 66 carrying `source_artifact`, `artifact_role` and
 * `language`.**
 *
 * The earlier shape of this type demanded `device`, `started_at` and
 * `duration_seconds`, none of which the wheel requires and none of which a
 * transcript has. That made a derived artifact literally unrepresentable
 * here while gmtermux had been registering them for weeks — the type was
 * behind the contract, not ahead of it.
 *
 * Required is exactly what the wheel requires: `filename`, `kind`, `origin`,
 * `uri`. Everything else is provenance, observed and never demanded
 * (`capture-vocabulary.spec.md` §5).
 */
export interface CaptureRegistration {
  filename: string
  /**
   * The wheel's kind vocabulary is `audio | video | midi | other` — it has no
   * `transcript`. A transcript therefore travels as `other` and says what it
   * is in {@link CaptureRegistration.artifact_role}. That is not a workaround
   * invented here; it is what the 66 transcript records in the store already
   * do.
   */
  kind: TakeSummary["kind"]
  origin: ArtifactOrigin
  /** Where the bytes live. The registry stores this pointer, never bytes. */
  uri: string

  // ── provenance, all optional ────────────────────────────────────────────
  device?: string
  started_at?: string
  stopped_at?: string
  duration_seconds?: number
  /** Size in bytes — a count, never the bytes themselves. */
  bytes?: number
  sha256?: string
  mimetype?: string

  // ── belonging: 0, 1 or 2, at most declared and never demanded (§5) ───────
  /** Episode this capture belongs to, when known. */
  episode_path?: string
  episode_number?: number
  /** Composition slug this capture belongs to, when known. */
  composition?: string
  /** Path within the episode, when the bytes live inside a vessel. */
  episode_file?: string

  // ── lineage and role ────────────────────────────────────────────────────
  /**
   * For a derived artifact: the id of the artifact it was made from. A
   * transcript points at its audio. This is the edge that makes a transcript
   * findable from the take it transcribes.
   */
  source_artifact?: string
  /**
   * What this artifact *is*, beneath the wheel's coarser `kind`: `audio`,
   * `transcript`. Rides `.passthrough()` today and every transcript in the
   * store carries it.
   */
  artifact_role?: string
  /** Language tag of a transcript's text. */
  language?: string

  /** Who registered it, e.g. `@miadi/capture-service`, `gmtermux:3768`. */
  source?: string
  registered_at?: string
  /** The original id, when this capture already has one (§6: it is permanent). */
  id?: string
}

export interface RegisterWireResult extends ControlResult {
  /** The id the registry assigned or confirmed, when it says. */
  id?: string
}

// ── Normalizers — fail-closed readings of what a service answered ───────────

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined
}

function isoOf(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString()
  }
  return undefined
}

function basenameOf(value: unknown): string | undefined {
  const raw = asOptionalString(value)
  return raw ? raw.split("/").pop() : undefined
}

/** Read a status answer in either dialect. Unknown shapes read as idle. */
export function normalizeStatus(body: unknown): RecorderWireStatus {
  const record = asRecord(body)
  if (!record) return { state: "idle", filename: null, startedAt: null, segments: 0 }

  // Canonical: { state, filename, startedAt, segments }
  if (
    record.state === "idle" ||
    record.state === "recording" ||
    record.state === "paused"
  ) {
    return {
      state: record.state,
      filename: basenameOf(record.filename) ?? null,
      startedAt: isoOf(record.startedAt) ?? null,
      segments: typeof record.segments === "number" ? record.segments : 0,
    }
  }

  // Pixel: { isRecording, isPaused, currentFile, startTime, segments }
  const state: RecorderWireState = record.isPaused
    ? "paused"
    : record.isRecording
      ? "recording"
      : "idle"
  return {
    state,
    filename: state === "idle" ? null : (basenameOf(record.currentFile) ?? null),
    startedAt: state === "idle" ? null : (isoOf(record.startTime) ?? null),
    segments: typeof record.segments === "number" ? record.segments : 0,
  }
}

/** Pixel control answers carry `{ success, error? }`; canonical the same. */
function controlOf(record: Record<string, unknown>): ControlResult {
  const ok = record.success === true || record.ok === true
  return {
    ok,
    error: ok ? undefined : (asOptionalString(record.error) ?? "request refused"),
  }
}

export function normalizeStart(body: unknown): StartWireResult {
  const record = asRecord(body)
  if (!record) return { ok: false, error: "unreadable answer" }
  return {
    ...controlOf(record),
    filename: basenameOf(record.filename),
    startedAt: isoOf(record.startedAt) ?? isoOf(record.startTime),
  }
}

export function normalizeControl(body: unknown): ControlResult {
  const record = asRecord(body)
  if (!record) return { ok: false, error: "unreadable answer" }
  return controlOf(record)
}

export function normalizeStop(body: unknown): StopWireResult {
  const record = asRecord(body)
  if (!record) return { ok: false, error: "unreadable answer" }
  const capture = asRecord(record.capture)
  return {
    ...controlOf(record),
    filename: basenameOf(record.filename),
    durationSeconds:
      typeof record.duration === "number"
        ? record.duration
        : typeof record.durationSeconds === "number"
          ? record.durationSeconds
          : capture && typeof capture.durationSeconds === "number"
            ? capture.durationSeconds
            : undefined,
    capture: capture ? (capture as CaptureProvenance) : undefined,
  }
}

/** Read a register answer: `{ ok | success, id?, error? }`. */
export function normalizeRegister(body: unknown): RegisterWireResult {
  const record = asRecord(body)
  if (!record) return { ok: false, error: "unreadable answer" }
  const inner = asRecord(record.record) ?? asRecord(record.capture)
  return {
    ...controlOf(record),
    id:
      asOptionalString(record.id) ??
      (inner ? asOptionalString(inner.id) : undefined),
  }
}

function kindOf(record: Record<string, unknown>): TakeSummary["kind"] {
  if (record.kind === "audio" || record.kind === "video" || record.kind === "midi") {
    return record.kind
  }
  if (record.isMidi === true) return "midi"
  if (record.isVideo === true) return "video"
  if (record.kind === "other") return "other"
  return "audio"
}

function normalizeTake(value: unknown): TakeSummary | null {
  const record = asRecord(value)
  if (!record) return null
  const filename = basenameOf(record.filename)
  if (!filename) return null
  return {
    filename,
    kind: kindOf(record),
    sizeBytes:
      typeof record.sizeBytes === "number"
        ? record.sizeBytes
        : typeof record.size === "number"
          ? record.size
          : undefined,
    modifiedAt: isoOf(record.modifiedAt) ?? isoOf(record.created),
    hasTranscription:
      typeof record.hasTranscription === "boolean"
        ? record.hasTranscription
        : undefined,
  }
}

/**
 * Read a list answer in either dialect: a bare array (pixel) or
 * `{ takes: [...] }` / `{ recordings: [...] }` (canonical). Entries that do
 * not normalize are dropped and counted — failure never shaped like success.
 */
export function normalizeTakeList(body: unknown): TakeListResult {
  const record = asRecord(body)
  const raw: unknown = Array.isArray(body)
    ? body
    : record && Array.isArray(record.takes)
      ? record.takes
      : record && Array.isArray(record.recordings)
        ? record.recordings
        : null
  if (!Array.isArray(raw)) return { takes: [], ignoredCount: 0 }
  const takes: TakeSummary[] = []
  let ignoredCount = 0
  for (const entry of raw) {
    const take = normalizeTake(entry)
    if (take) takes.push(take)
    else ignoredCount += 1
  }
  return { takes, ignoredCount }
}

// ── Pixel dialect extras — concepts only the pixel service speaks ───────────

export interface PixelCompositionRef {
  slug: string
  title?: string
}

/**
 * Compositions a raw pixel list entry claims a take is woven into. This is a
 * pixel-dialect concept — the gmtermux service stores the association beside
 * the take — so it does not travel on the dialect-independent `TakeSummary`.
 * Callers who know they speak pixel read it here, explicitly, from the raw
 * list entries the service answered with.
 */
export function pixelCompositionsOf(entry: unknown): PixelCompositionRef[] {
  const record = asRecord(entry)
  if (!record || !Array.isArray(record.compositions)) return []
  const refs: PixelCompositionRef[] = []
  for (const item of record.compositions) {
    const ref = asRecord(item)
    const slug = ref ? asOptionalString(ref.slug) : undefined
    if (slug) refs.push({ slug, title: asOptionalString(ref?.title) })
  }
  return refs
}
