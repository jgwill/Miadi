/**
 * The chronicle SCREENWALK record — a recording of a person working live with agent
 * sessions, with their voices, held by an episode.
 *
 * Episode 550 ("The Screenwalk as a Media Type") drew the type before any code held it, in
 * `diagrams/screenwalk.erdf.json`: an Episode holds Screenwalks; a Screenwalk witnesses
 * sessions, ends with witness closings, is read as one Review and is teased by Shorts. Its
 * states are the episode's two machines, `screenwalk.smdf.json` (NotStarted to
 * InConversation) and the media cycle that continues after Reviewed.
 *
 * File: `captures/screenwalk-<id>/screenwalk.json` in the episode vessel, beside the seat
 * ledgers. `capture.json` stays the descriptor of a phone audio take (`@miadi/episode-capture`),
 * whose reader skips every other shape. The screenwalk `capture.json` files written by hand
 * before this record existed are read by `toScreenwalkRecord` and converted.
 *
 * The id is the stamp the person writes when they press record, `yymmddHHMM`
 * (`miadi-screenwalk:2610061207`). The first records used `yymmdd-NNN`. The stamp is the
 * minute the person named. `recording.started` is where the uploaded video's clock begins,
 * which can differ from it (a retake).
 *
 * Shape (`screenwalk.json`):
 *
 *   { "screenwalk": "2610061207", "reference": "miadi-screenwalk:2610061207",
 *     "state": "Reviewed", "episode": "2026-10-01-episode-550-…", "stamp": "2026-10-06T12:07",
 *     "recording": { "started": "…", "length": "about 24:30", "evidence": "…", "retake": "…" },
 *     "video": { "url": "https://youtu.be/…", "title": "…" },
 *     "review": { "id": "6a2b5b59-…", "version": 1 },
 *     "related": [], "sessions": [{ "session_id": "…", "name": "…", "ledger": "seat-….md" }],
 *     "closings": [], "transcriptions": [{ "file": "…", "source": "…", "coverage": "…" }],
 *     "outputs": [], "stills": [{ "file": "images/screenwalk-2610061207/frame.webp", "at": "12:31" }],
 *     "seeds": ["images/screenwalk-lifecycle-261007.png"], "finding": "…" }
 *
 * Pure — no fs, no fetch. Reading and writing the file is the consumer's. Ref: jgwill/Miadi#707.
 */

import { isReviewId, parseReviewRef } from "./episode-review.js"

/** The portable reference form: `miadi-screenwalk:<id>`. `miadi-screenwalk://<id>` is read too. */
export const SCREENWALK_REFERENCE_PREFIX = "miadi-screenwalk:"

/** The folder a screenwalk lives in, under the vessel's `captures/`: `screenwalk-<id>`. */
export const SCREENWALK_FOLDER_PREFIX = "screenwalk-"

/** The record's file inside its folder. */
export const SCREENWALK_FILE = "screenwalk.json"

/**
 * Every state a screenwalk can be in: Episode 550's `screenwalk.smdf.json`, then the media
 * cycle that continues it after Reviewed (`screenwalk-media-cycle.smdf.json`).
 */
export const SCREENWALK_STATES = [
  "NotStarted",
  "Recording",
  "Witnessing",
  "ClosingDrafted",
  "Played",
  "Revising",
  "Recorded",
  "Published",
  "Reviewed",
  "Chronicled",
  "InConversation",
  "Enriched",
  "Notebooked",
  "MediaGenerated",
  "Watched",
  "HeldInCircle",
  "ScriptedNext",
] as const

export type ScreenwalkState = (typeof SCREENWALK_STATES)[number]

export function isScreenwalkState(value: unknown): value is ScreenwalkState {
  return typeof value === "string" && (SCREENWALK_STATES as readonly string[]).includes(value)
}

/** A date and time stamp of six to ten digits, then optional `-word` parts: `2610061207`, `261005-001`. */
const SCREENWALK_ID = /^[0-9]{6,10}(?:-[0-9a-z]+)*$/

export function isScreenwalkId(value: unknown): value is string {
  return typeof value === "string" && SCREENWALK_ID.test(value)
}

export function screenwalkReference(id: string): string {
  return `${SCREENWALK_REFERENCE_PREFIX}${id}`
}

export function screenwalkFolder(id: string): string {
  return `${SCREENWALK_FOLDER_PREFIX}${id}`
}

/** The record's path inside an episode vessel, relative to the vessel. */
export function screenwalkPath(id: string): string {
  return `captures/${screenwalkFolder(id)}/${SCREENWALK_FILE}`
}

export interface ScreenwalkRef {
  id: string
  /** `miadi-screenwalk:<id>`. */
  reference: string
  /** `screenwalk-<id>`, the folder under `captures/`. */
  folder: string
}

/**
 * Read a screenwalk reference: `miadi-screenwalk:<id>`, `miadi-screenwalk://<id>`, a folder
 * name `screenwalk-<id>`, or a bare id. Null for anything else.
 */
export function parseScreenwalkRef(input: unknown): ScreenwalkRef | null {
  if (typeof input !== "string") return null
  let raw = input.trim().toLowerCase()
  if (raw.startsWith(SCREENWALK_REFERENCE_PREFIX)) raw = raw.slice(SCREENWALK_REFERENCE_PREFIX.length).replace(/^\/\//, "")
  else if (raw.startsWith(SCREENWALK_FOLDER_PREFIX)) raw = raw.slice(SCREENWALK_FOLDER_PREFIX.length)
  if (!isScreenwalkId(raw)) return null
  return { id: raw, reference: screenwalkReference(raw), folder: screenwalkFolder(raw) }
}

export interface ScreenwalkStamp {
  /** `YYYY-MM-DD`. */
  date: string
  /** `HH:MM`, present when the id carries an hour. An id with an hour and no minute gives `HH:00`. */
  time?: string
  precision: "day" | "hour" | "minute"
}

/**
 * The date and time an id names, read from its leading digits (`yymmdd`, `yymmddHH`,
 * `yymmddHHMM`). Local time, as the person wrote it. Null when the digits are not a date.
 */
export function parseScreenwalkStamp(id: string): ScreenwalkStamp | null {
  const digits = /^([0-9]{6,10})/.exec(id)?.[1]
  if (!digits || (digits.length !== 6 && digits.length !== 8 && digits.length !== 10)) return null
  const [yy, mm, dd, hh, mi] = [0, 2, 4, 6, 8].map((i) => digits.slice(i, i + 2))
  const month = Number(mm)
  const day = Number(dd)
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = `20${yy}-${mm}-${dd}`
  if (!hh) return { date, precision: "day" }
  if (Number(hh) > 23 || (mi && Number(mi) > 59)) return null
  return { date, time: `${hh}:${mi || "00"}`, precision: mi ? "minute" : "hour" }
}

export interface ScreenwalkRecording {
  /** Where the uploaded video's clock begins, ISO or as the evidence states it. */
  started?: string
  /** The video's length as measured, e.g. `about 24:30`. */
  length?: string
  /** How `started` was established. */
  evidence?: string
  /** Why the video differs from the recording the stamp named, when it does. */
  retake?: string
}

export interface ScreenwalkVideo {
  url: string
  title?: string
  published_at?: string
}

export interface ScreenwalkReview {
  /** The review UUID. */
  id: string
  /** The version this record last checked. */
  version?: number
}

/** A session on screen (the ERD's WitnessedSession). */
export interface ScreenwalkSession {
  session_id?: string
  /** The session's name, often its tmux name. */
  name?: string
  /** What the session was doing in the recording. */
  note?: string
  /** The seat ledger file in this folder: what the seat did, in wall-clock time. */
  ledger?: string
}

/** A witness closing played in the recording (the ERD's WitnessClosing). */
export interface ScreenwalkClosing {
  version: number
  file?: string
  /** The person's words after hearing this version. */
  correction?: string
}

export interface ScreenwalkTranscription {
  file: string
  source?: string
  coverage?: string
  complete?: boolean
}

export const SCREENWALK_OUTPUT_KINDS = ["dialogue", "chapters", "short", "audio", "other"] as const
export type ScreenwalkOutputKind = (typeof SCREENWALK_OUTPUT_KINDS)[number]

/** Something made from the screenwalk: a dialogue, chapters, a short (the ERD's Short), audio. */
export interface ScreenwalkOutput {
  kind: ScreenwalkOutputKind
  /** Where it lives: a file in this folder, a URL, or a `miadi-*` reference. */
  ref?: string
  /** For a short: where it starts and ends in the video, `mm:ss` or `h:mm:ss`. */
  starts_at?: string
  ends_at?: string
  note?: string
}

/**
 * A frame of the recording kept as an image in the episode, by convention under
 * `images/screenwalk-<id>/` (Guillaume's D3, 2026-10-07; jgwill/Miadi#743).
 */
export interface ScreenwalkStill {
  /** Vessel-relative path of the image. */
  file: string
  /** Where in the video it was taken, `mm:ss` or `h:mm:ss`. */
  at?: string
  note?: string
}

export interface ScreenwalkRecord {
  /** The id: the stamp, `yymmddHHMM`, or an early `yymmdd-NNN`. */
  screenwalk: string
  /** `miadi-screenwalk:<id>`. */
  reference: string
  state?: ScreenwalkState
  /** The episode directory that holds it. */
  episode?: string
  /** The minute the person named, `YYYY-MM-DDTHH:MM` local, read from the id when absent. */
  stamp?: string
  recording?: ScreenwalkRecording
  video?: ScreenwalkVideo
  review?: ScreenwalkReview
  /** References to what the screenwalk is about: reviews, episodes, issues. */
  related?: string[]
  sessions: ScreenwalkSession[]
  closings: ScreenwalkClosing[]
  transcriptions: ScreenwalkTranscription[]
  outputs: ScreenwalkOutput[]
  /** Frames of this walk kept as images in the episode. */
  stills?: ScreenwalkStill[]
  /** Vessel-relative paths of the images this walk starts from: a still of an earlier walk, a map, a photo. */
  seeds?: string[]
  /** What a listener found that the review would not say, e.g. that the person's voice is missing. */
  finding?: string
  /** An `@miadi/episode-capture` stem, when the phone also filed an audio take. */
  audio_take?: string
}

/** The record's keys in the order `screenwalk.json` writes them. */
export const SCREENWALK_RECORD_KEYS = [
  "screenwalk",
  "reference",
  "state",
  "episode",
  "stamp",
  "recording",
  "video",
  "review",
  "related",
  "sessions",
  "closings",
  "transcriptions",
  "outputs",
  "stills",
  "seeds",
  "finding",
  "audio_take",
] as const

/**
 * Keys of the hand-written screenwalk `capture.json` files that `toScreenwalkRecord` maps.
 * A converter that meets any other key should stop rather than drop it.
 */
export const LEGACY_SCREENWALK_KEYS = [
  "stem",
  "video",
  "title",
  "review",
  "reference",
  "started",
  "session",
  "sessions",
  "seat_ledgers",
  "related",
  "recording",
  "stamp_estimate",
  "transcriptions",
  "finding",
  "note",
] as const

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function obj(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

const SESSION_ID = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b\s*(?:\((.*)\))?\s*$/is

/** A session written as an object, or as the early string `"<uuid> (note)"`. */
function toSession(raw: unknown): ScreenwalkSession | null {
  if (typeof raw === "string") {
    const match = SESSION_ID.exec(raw.trim())
    if (match) return { session_id: match[1].toLowerCase(), ...(text(match[2]) ? { note: text(match[2]) } : {}) }
    return text(raw) ? { note: text(raw) } : null
  }
  const r = obj(raw)
  if (!r) return null
  const session: ScreenwalkSession = {}
  const id = text(r.session_id) ?? text(r.session)
  if (id) session.session_id = id
  const name = text(r.name) ?? text(r.seat)
  if (name) session.name = name
  const note = text(r.note)
  if (note) session.note = note
  const ledger = text(r.ledger) ?? text(r.file)
  if (ledger) session.ledger = ledger
  return Object.keys(session).length ? session : null
}

/** Attach each early `seat_ledgers` entry to its session: by session id, then by a note opening with the seat's name. */
function attachLedgers(sessions: ScreenwalkSession[], ledgers: unknown[]): ScreenwalkSession[] {
  for (const raw of ledgers) {
    const ledger = toSession(raw)
    if (!ledger?.ledger) continue
    const seat = ledger.name
    const match = sessions.find(
      (s) =>
        (ledger.session_id && s.session_id === ledger.session_id) ||
        (seat && !s.name && s.note !== undefined && new RegExp(`^${seat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[;,)]|$)`).test(s.note)),
    )
    if (match) {
      if (seat && !match.name) {
        match.name = seat
        if (match.note) {
          const rest = match.note.slice(seat.length).replace(/^[;,]\s*/, "").trim()
          if (rest) match.note = rest
          else delete match.note
        }
      }
      match.ledger = ledger.ledger
      if (ledger.session_id && !match.session_id) match.session_id = ledger.session_id
    } else {
      sessions.push(ledger)
    }
  }
  return sessions
}

function toTranscription(raw: unknown): ScreenwalkTranscription | null {
  const r = obj(raw)
  const file = text(r?.file)
  if (!r || !file) return null
  const out: ScreenwalkTranscription = { file }
  const source = text(r.source)
  if (source) out.source = source
  const coverage = text(r.coverage)
  if (coverage) out.coverage = coverage
  if (typeof r.complete === "boolean") out.complete = r.complete
  return out
}

function toClosing(raw: unknown): ScreenwalkClosing | null {
  const r = obj(raw)
  if (!r || typeof r.version !== "number" || !Number.isSafeInteger(r.version) || r.version < 1) return null
  const out: ScreenwalkClosing = { version: r.version }
  const file = text(r.file)
  if (file) out.file = file
  const correction = text(r.correction)
  if (correction) out.correction = correction
  return out
}

function toOutput(raw: unknown): ScreenwalkOutput | null {
  const r = obj(raw)
  if (!r) return null
  const kind = (SCREENWALK_OUTPUT_KINDS as readonly string[]).includes(r.kind as string) ? (r.kind as ScreenwalkOutputKind) : undefined
  if (!kind) return null
  const out: ScreenwalkOutput = { kind }
  for (const key of ["ref", "starts_at", "ends_at", "note"] as const) {
    const value = text(r[key])
    if (value) out[key] = value
  }
  return out
}

function toStill(raw: unknown): ScreenwalkStill | null {
  const r = obj(raw)
  const file = r ? text(r.file) : text(raw)
  if (!file) return null
  const out: ScreenwalkStill = { file }
  const at = r && text(r.at)
  if (at) out.at = at
  const note = r && text(r.note)
  if (note) out.note = note
  return out
}

function toReview(raw: unknown): ScreenwalkReview | undefined {
  const r = obj(raw)
  const ref = parseReviewRef(r ? (text(r.id) ?? text(r.url)) : raw)
  if (!ref) return undefined
  const version = r && typeof r.version === "number" && Number.isSafeInteger(r.version) && r.version > 0 ? r.version : ref.version
  return { id: ref.id, ...(version !== undefined ? { version } : {}) }
}

function toVideo(raw: unknown, title: unknown): ScreenwalkVideo | undefined {
  const r = obj(raw)
  const url = r ? text(r.url) : text(raw)
  if (!url) return undefined
  const video: ScreenwalkVideo = { url }
  const t = (r && text(r.title)) ?? text(title)
  if (t) video.title = t
  const published = r && text(r.published_at)
  if (published) video.published_at = published
  return video
}

function toRecording(raw: unknown, estimate: unknown): ScreenwalkRecording | undefined {
  const r = obj(raw)
  const e = obj(estimate)
  const recording: ScreenwalkRecording = {}
  const fromEstimate = e ? parseScreenwalkStamp(text(e.stamp) ?? "") : null
  const started = (r && (text(r.started) ?? text(r.started_estimate))) ?? (fromEstimate?.time ? `${fromEstimate.date}T${fromEstimate.time}` : undefined)
  if (started) recording.started = started
  const length = r && text(r.length)
  if (length) recording.length = length
  const evidence = (r && text(r.evidence)) ?? (e && text(e.evidence))
  if (evidence) recording.evidence = evidence
  const retake = r && text(r.retake)
  if (retake) recording.retake = retake
  return Object.keys(recording).length ? recording : undefined
}

/** The furthest state the record's own fields prove: a review, then a video. Undefined otherwise. */
export function deriveScreenwalkState(record: Pick<ScreenwalkRecord, "review" | "video">): ScreenwalkState | undefined {
  if (record.review) return "Reviewed"
  if (record.video) return "Published"
  return undefined
}

/**
 * Tolerant reader for a `screenwalk.json`, or for a screenwalk `capture.json` written by hand
 * before this record existed (`stem`, `video` as a string, `review` as `miadi-review:<uuid>`,
 * `session`/`sessions` strings, `seat_ledgers`, `stamp_estimate`). The id comes from
 * `screenwalk`, then `stem`, then `options.id` (the folder name), then `reference`. Null when
 * none names a screenwalk.
 */
export function toScreenwalkRecord(raw: unknown, options: { id?: string; episode?: string } = {}): ScreenwalkRecord | null {
  const r = obj(raw)
  if (!r) return null
  const ref =
    parseScreenwalkRef(r.screenwalk) ?? parseScreenwalkRef(r.stem) ?? parseScreenwalkRef(options.id) ?? parseScreenwalkRef(r.reference)
  if (!ref) return null

  const record: ScreenwalkRecord = {
    screenwalk: ref.id,
    reference: ref.reference,
    sessions: [],
    closings: [],
    transcriptions: [],
    outputs: [],
  }
  const episode = text(r.episode) ?? options.episode
  const stamp = text(r.stamp) ?? text(r.started)
  const named = parseScreenwalkStamp(ref.id)
  const recording = toRecording(r.recording, r.stamp_estimate)
  const video = toVideo(r.video, r.title)
  const review = toReview(r.review)
  const related = list(r.related).map(text).filter((v): v is string => v !== undefined)
  const sessions = attachLedgers(
    [...list(r.sessions), ...(r.session !== undefined ? [r.session] : [])].map(toSession).filter((s): s is ScreenwalkSession => s !== null),
    list(r.seat_ledgers),
  )
  const finding = text(r.finding)
  const audioTake = text(r.audio_take)

  const state = isScreenwalkState(r.state) ? r.state : deriveScreenwalkState({ review, video })
  if (state) record.state = state
  if (episode) record.episode = episode
  if (stamp) record.stamp = stamp
  else if (named?.time) record.stamp = `${named.date}T${named.time}`
  if (recording) record.recording = recording
  if (video) record.video = video
  if (review) record.review = review
  if (related.length) record.related = related
  record.sessions = sessions.map((s) => {
    const ordered: ScreenwalkSession = {}
    for (const key of ["session_id", "name", "note", "ledger"] as const) if (s[key] !== undefined) ordered[key] = s[key]
    return ordered
  })
  record.closings = list(r.closings).map(toClosing).filter((c): c is ScreenwalkClosing => c !== null)
  record.transcriptions = list(r.transcriptions).map(toTranscription).filter((t): t is ScreenwalkTranscription => t !== null)
  record.outputs = list(r.outputs).map(toOutput).filter((o): o is ScreenwalkOutput => o !== null)
  const stills = list(r.stills).map(toStill).filter((x): x is ScreenwalkStill => x !== null)
  if (stills.length) record.stills = stills
  const seeds = list(r.seeds).map(text).filter((v): v is string => v !== undefined)
  if (seeds.length) record.seeds = seeds
  if (finding) record.finding = finding
  if (audioTake) record.audio_take = audioTake

  // Rebuild in the order the file writes, so a written record diffs cleanly.
  const ordered: Record<string, unknown> = {}
  for (const key of SCREENWALK_RECORD_KEYS) if (record[key] !== undefined) ordered[key] = record[key]
  return ordered as unknown as ScreenwalkRecord
}

/** Strict guard for a record as `screenwalk.json` writes it. */
export function isScreenwalkRecord(value: unknown): value is ScreenwalkRecord {
  const r = obj(value)
  if (!r || !isScreenwalkId(r.screenwalk) || r.reference !== screenwalkReference(r.screenwalk)) return false
  if (r.state !== undefined && !isScreenwalkState(r.state)) return false
  for (const key of ["sessions", "closings", "transcriptions", "outputs"]) if (!Array.isArray(r[key])) return false
  const video = r.video === undefined ? null : obj(r.video)
  if (r.video !== undefined && !text(video?.url)) return false
  const review = r.review === undefined ? null : obj(r.review)
  if (r.review !== undefined && !isReviewId(review?.id)) return false
  if (!(r.outputs as unknown[]).every((o) => toOutput(o) !== null)) return false
  if (!(r.transcriptions as unknown[]).every((t) => toTranscription(t) !== null)) return false
  if (!(r.closings as unknown[]).every((c) => toClosing(c) !== null)) return false
  if (r.stills !== undefined && !(Array.isArray(r.stills) && r.stills.every((x) => obj(x) && toStill(x) !== null))) return false
  if (r.seeds !== undefined && !(Array.isArray(r.seeds) && r.seeds.every((x) => text(x) !== undefined))) return false
  return true
}
