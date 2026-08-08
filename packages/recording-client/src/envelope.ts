/**
 * The recording wire envelope — one definition of what crosses a recording
 * service's HTTP boundary, in both dialects that exist.
 *
 * **canonical** is the hub form: `/api/recordings/*`, the envelope a Next
 * route-handler deployment serves. **pixel** is the device form gmtermux's
 * Pixel Recorder serves today (`web/pixel/routes/recording.js`, verified
 * against the source 2026-08-08): bare `/start`, `/stop`, `/pause`,
 * `/resume`, `/status`, `/recordings`, `/audio/:filename`.
 *
 * Canonical record shapes (`RecorderStatus`, `CompletedTake`, `TakeRecord`)
 * belong to `@miadi/recording` and are imported as types, never re-declared.
 * This file describes only the envelope around them — and the *normalized*
 * client-side summaries a caller receives, which are deliberately the same
 * regardless of dialect.
 */

import type { CaptureProvenance } from "@miadi/recording"

export type RecordingDialect = "canonical" | "pixel"

export interface RecordingRoutes {
  status: string
  start: string
  pause: string
  resume: string
  stop: string
  list: string
  audio: (filename: string) => string
}

/** The hub form. */
export const CANONICAL_ROUTES: RecordingRoutes = {
  status: "/api/recordings/status",
  start: "/api/recordings/start",
  pause: "/api/recordings/pause",
  resume: "/api/recordings/resume",
  stop: "/api/recordings/stop",
  list: "/api/recordings",
  audio: (filename: string) => `/api/recordings/audio/${encodeURIComponent(filename)}`,
}

/** The device form gmtermux serves today. */
export const PIXEL_ROUTES: RecordingRoutes = {
  status: "/status",
  start: "/start",
  pause: "/pause",
  resume: "/resume",
  stop: "/stop",
  list: "/recordings",
  audio: (filename: string) => `/audio/${encodeURIComponent(filename)}`,
}

export function routesFor(dialect: RecordingDialect): RecordingRoutes {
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
  /** Compositions this take is already woven into, when the service says. */
  compositions: { slug: string; title?: string }[]
}

export interface TakeListResult {
  takes: TakeSummary[]
  /** Entries the service sent that failed normalization — counted, never kept. */
  ignoredCount: number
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
  const compositions: TakeSummary["compositions"] = []
  if (Array.isArray(record.compositions)) {
    for (const entry of record.compositions) {
      const item = asRecord(entry)
      const slug = item ? asOptionalString(item.slug) : undefined
      if (slug) compositions.push({ slug, title: asOptionalString(item?.title) })
    }
  }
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
    compositions,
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
