/**
 * The other takes a composition gathers: a movement score from the Movement
 * Studio, and a paired capture (voice, Songbird MIDI and movement recorded
 * together) as one bundle.
 */

import path from "node:path"

import { isPlainFilename } from "./names.js"

/** A Movement Studio take, as `composition.json` lists it. */
export interface MovementEntry {
  tlid: string
  filename: string
  /** The score's summary file, beside it. */
  summary: string
  packets: number | null
  duration: number | null
  rate: number | null
  source: "movement-studio"
  addedAt: string
}

/** What a host knows of a movement take: its file, and its summary when it has read one. */
export interface MovementTakeInput {
  filename?: unknown
  tlid?: unknown
  summary?: unknown
  packets?: unknown
  duration?: unknown
  rate?: unknown
}

/**
 * The summary file of a movement score: `x_movement.jsonl` → `x_movement.summary.json`.
 * The same rule as `summaryPathFor` in `@miadi/movement-conductor`.
 */
export const movementSummaryName = (filename: string) =>
  `${filename.endsWith(".jsonl") ? filename.slice(0, -".jsonl".length) : filename}.summary.json`

/**
 * A movement take's tlid: the one it states, else its file name without the
 * `_movement.jsonl` the studio names takes with, or without `.jsonl`. The
 * gmtermux composition route and the Movement Studio each derived it their own
 * way, and the same take got two tlids.
 */
export function movementTlid(filename: string, stated?: unknown): string {
  const raw = typeof stated === "string" && stated.trim() ? stated : filename.replace(/_movement\.jsonl$/, "").replace(/\.jsonl$/, "")
  return raw.replace(/[^0-9A-Za-z._-]/g, "")
}

const count = (value: unknown) => (value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : null)

/**
 * The entry for a movement take, or null when it names no `.jsonl` score.
 * `summary` may be the summary's file name, or the summary itself as
 * `@miadi/movement-conductor` writes it (`packets`,
 * `observed_signal_duration_seconds`, `rate_hz_between_first_last`).
 */
export function normalizeMovementTake(take: MovementTakeInput, now = new Date()): MovementEntry | null {
  const filename = path.basename(String(take?.filename ?? ""))
  if (!filename || !filename.endsWith(".jsonl") || filename.startsWith(".")) return null
  const tlid = movementTlid(filename, take.tlid)
  if (!tlid) return null
  const summary = take.summary && typeof take.summary === "object" ? (take.summary as Record<string, unknown>) : undefined
  const summaryName = isPlainFilename(take.summary) ? take.summary : movementSummaryName(filename)
  return {
    tlid,
    filename,
    summary: summaryName,
    packets: count(take.packets ?? summary?.packets),
    duration: count(take.duration ?? summary?.observed_signal_duration_seconds),
    rate: count(take.rate ?? summary?.rate_hz_between_first_last),
    source: "movement-studio",
    addedAt: now.toISOString(),
  }
}

// ── paired capture bundles ─────────────────────────────────────────────────

export const BUNDLE_ID = /^[0-9A-Za-z][0-9A-Za-z._-]{0,127}$/

export type BundleState = "recording" | "complete" | "partial" | "failed"
export type BundlePhase = "starting" | "recording" | "stopping" | "processing" | BundleState

const TERMINAL: ReadonlySet<string> = new Set(["complete", "partial", "failed"])
const PHASES: ReadonlySet<string> = new Set(["starting", "recording", "stopping", "processing", "complete", "partial", "failed"])

/** The four files a paired take is made of. */
export const BUNDLE_MEMBERS = ["voice", "songbirdMidi", "movement", "movementSummary"] as const
export type BundleMember = (typeof BUNDLE_MEMBERS)[number]

export interface BundleChannel {
  started: boolean
  complete: boolean
  error?: string
}

export interface BundleError {
  channel: string
  stage: string
  message: string
}

/**
 * One paired capture, as `composition.json` keeps it. The browser's controller
 * may pass through richer phases; the stored `state` is one of four, and
 * `phase` keeps where it was.
 */
export interface CaptureBundle {
  id: string
  mode: string
  state: BundleState
  phase: BundlePhase
  startedAt: string
  stoppedAt: string
  channels: { sound: BundleChannel; movement: BundleChannel }
  members: Partial<Record<BundleMember, string>>
  errors: BundleError[]
  updatedAt: string
}

/** A bundle as a controller reports it, cleaned: unknown members, paths and long text are dropped. Throws on an invalid id. */
export function normalizeCaptureBundle(input: unknown, now = new Date()): CaptureBundle {
  const record = input && typeof input === "object" ? (input as Record<string, unknown>) : undefined
  if (!record || !BUNDLE_ID.test(String(record.id ?? ""))) throw new Error("Capture bundle id is invalid")
  const phase = (PHASES.has(String(record.state)) ? record.state : "recording") as BundlePhase
  const channelsIn = record.channels && typeof record.channels === "object" ? (record.channels as Record<string, unknown>) : {}
  const channel = (name: "sound" | "movement"): BundleChannel => {
    const value = channelsIn[name] && typeof channelsIn[name] === "object" ? (channelsIn[name] as Record<string, unknown>) : {}
    return {
      started: value.started === true,
      complete: value.complete === true,
      ...(value.error ? { error: String(value.error).slice(0, 1000) } : {}),
    }
  }
  const membersIn = record.members && typeof record.members === "object" ? (record.members as Record<string, unknown>) : {}
  const members: Partial<Record<BundleMember, string>> = {}
  for (const key of BUNDLE_MEMBERS) {
    const value = membersIn[key]
    if (typeof value !== "string" || !value.trim()) continue
    const filename = value.trim()
    if (path.basename(filename) !== filename || filename.startsWith(".")) continue
    members[key] = filename.slice(0, 512)
  }
  const errors = (Array.isArray(record.errors) ? record.errors : [])
    .slice(0, 12)
    .map((error) => {
      const e = error && typeof error === "object" ? (error as Record<string, unknown>) : {}
      return {
        channel: String(e.channel ?? "").slice(0, 32),
        stage: String(e.stage ?? "").slice(0, 32),
        message: String((error && typeof error === "object" ? e.message : error) ?? "").slice(0, 1000),
      }
    })
    .filter((error) => error.message)
  return {
    id: String(record.id),
    mode: String(record.mode || "songbird-movement").slice(0, 80),
    state: (TERMINAL.has(phase) ? phase : "recording") as BundleState,
    phase,
    startedAt: String(record.startedAt || now.toISOString()).slice(0, 64),
    stoppedAt: record.stoppedAt ? String(record.stoppedAt).slice(0, 64) : "",
    channels: { sound: channel("sound"), movement: channel("movement") },
    members,
    errors,
    updatedAt: now.toISOString(),
  }
}

/**
 * A bundle said to be complete is held to it: all four members named and on
 * disk, and both channels complete. Otherwise it is stored as `partial`, with
 * the reason.
 */
export function verifyCompleteBundle(bundle: CaptureBundle, memberExists: (filename: string) => boolean): CaptureBundle {
  if (bundle.state !== "complete") return bundle
  const missing = BUNDLE_MEMBERS.filter((key) => !bundle.members[key] || !memberExists(bundle.members[key]!))
  const channelsComplete = bundle.channels.sound.complete && bundle.channels.movement.complete
  if (missing.length === 0 && channelsComplete) return bundle
  return {
    ...bundle,
    state: "partial",
    phase: "partial",
    errors: [
      ...bundle.errors,
      {
        channel: "bundle",
        stage: "verify",
        message: missing.length ? `Missing finalized member(s): ${missing.join(", ")}` : "Both capture channels must be complete",
      },
    ],
  }
}
