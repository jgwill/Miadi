/**
 * The factory's media generation door (jgwill/Miadi#1036, jgwill/Miadi#1034): a job submitted
 * through the configured provider, a job read back, a provider's webhook verified and applied,
 * and a clip made by hand recorded. Each result is kept as a take of its episode.
 *
 * What is kept, and where, beside the episode as `@miadi/media-generation` asks:
 *
 *   <vessel>/media-generation/jobs/<job_id>.json   the job, its prompt version whole, the webhook
 *                                                  deliveries applied to it, the take it returned
 *   <vessel>/captures/<tlid>/capture.json          the take (`miadi.generated-take.v1`), held
 *                                                  under captures/ as every take of an episode is
 *   <vessel>/captures/<tlid>/<tlid>.<ext>          the media, named by a .gitignore beside it,
 *                                                  so the bytes never enter git
 *
 * The provider's signed download URL is never written anywhere: it grants access while it
 * lives. Nothing here commits or registers; landing the vessel is the episode door's verb,
 * as for a ceremony note (lib/chronicle-vessel.ts).
 *
 * Server only. No `@/` import, so `node --experimental-strip-types --test` runs its tests.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  UNKNOWN,
  createMediaGenerationService,
  generatedTake,
  isJobId,
  isMediaKind,
  manualJob,
  materializeResult,
  newJob,
  newJobId,
  promptVersion,
  sha256Hex,
  takeAddress,
  type GeneratedTake,
  type GenerationJob,
  type GenerationRequest,
  type GenerationResult,
  type MediaGenerationProvider,
  type MediaGenerationService,
  type MediaKind,
  type ObservationOutcome,
  type PromptVersion,
} from "@miadi/media-generation"
import { ELEVENLABS_SIGNATURE_HEADER, ELEVENLABS_WEBHOOK_SECRET_ENV, ElevenLabsMediaProvider } from "@miadi/media-generation-elevenlabs"
import { parseEpisodeFolder } from "@miadi/episode-vessel"
import { SCHEMA_VERSION, deriveServiceIdempotencyKey, type HookEventEnvelope } from "@miadi/hooks-core"
import { JsonlLedger, receiveEnvelope } from "@miadi/hooks-gateway"
import { randomUUID } from "node:crypto"

export const JOB_SCHEMA = "miadi.media-generation-job.v1"
export const TAKE_SCHEMA = "miadi.generated-take.v1"
/**
 * The largest webhook body read. A generation event is a few hundred bytes; the provider's other
 * events (a speech-to-text transcript, a call's transcript) are recorded too and run larger.
 */
export const MAX_WEBHOOK_BYTES = 1024 * 1024
/** The largest clip made by hand that may be uploaded. */
export const MAX_CLIP_BYTES = 200 * 1024 * 1024
/** How often a person may ask the provider where a job stands, per kind (ElevenLabs' own pace). */
const POLL_PACE_MS: Record<MediaKind, number> = { video: 10_000, image: 2_000, music: 0 }
const KEPT_DELIVERIES = 50

export interface MediaEpisode {
  /** The folder name. */
  name: string
  number: number
  /** The vessel's absolute directory. */
  dir: string
}

export interface Delivery {
  /** sha256 of the signature header: the same signed delivery twice is a replay. */
  signature_sha256: string
  received_at: string
  state: "accepted" | "duplicate" | "conflict"
}

export interface JobRecord {
  schema: typeof JOB_SCHEMA
  episode: { path: string; number: number }
  job: GenerationJob
  prompt: PromptVersion
  /** The take's address once it is kept. */
  take: string | null
  deliveries: Delivery[]
  last_polled_at?: string
}

export interface TakeRecord {
  schema: typeof TAKE_SCHEMA
  episode: { path: string; number: number }
  take: GeneratedTake
  prompt: PromptVersion
  generator: Record<string, unknown>
  media: { filename: string; relativePath: string; mime_type: string; bytes: number; sha256: string; in_git: false }
  storedAt: string
}

export interface MediaDoorDeps {
  /** The chronicle root. */
  root: string
  /** Defaults to process.env. The provider reads its key and its webhook secret here. */
  env?: NodeJS.ProcessEnv
  /** Defaults to ElevenLabs, read from `env`. */
  provider?: MediaGenerationProvider
  /** Downloads a result. */
  fetch?: typeof fetch
  now?: () => Date
  /** Where job locks are held, outside git. */
  lockDir?: string
  /**
   * The factory's event folder (MIADI_EVENTS_DIR, lib/factory-events.ts). When given, every
   * verified provider event that is not the end of one of this factory's jobs is recorded in its
   * ledger as `<provider>.<event type>`, so a later capability can take it. Never defaulted, so a
   * test never writes the host's ledger.
   */
  eventsDir?: string
  /** Told the path of each record written in the episode, so the door commits it. The media itself never is. */
  wrote?: (file: string) => void
}

/** The service a provider's recorded events are attributed to in the ledger. */
const PROVIDER_EVENTS_CAPTURED_BY = "miadi-media-generation"

/**
 * A verified provider event no job of this factory takes, recorded in the event ledger before
 * anything reacts to it. The fact is the signed body: its digest is the idempotency key, so a
 * redelivery is recorded once. The body is kept whole (it is bounded by MAX_WEBHOOK_BYTES).
 */
async function recordProviderEvent(
  provider: string,
  rawBody: string,
  eventsDir: string,
  now: Date,
  why: string,
): Promise<{ event: string; canonical_event: string; ledger: "accepted" | "duplicate"; idempotency_key: string } | { error: string }> {
  let parsed: Record<string, unknown>
  try {
    const value = JSON.parse(rawBody)
    parsed = value && typeof value === "object" && !Array.isArray(value) ? value : { value }
  } catch {
    return { error: "the signed body is not JSON" }
  }
  const native = typeof parsed.type === "string" && /^[a-z0-9_.-]{1,80}$/i.test(parsed.type) ? parsed.type : "unknown"
  const digest = sha256Hex(new TextEncoder().encode(rawBody))
  const envelope: HookEventEnvelope = {
    id: randomUUID(),
    schema_version: SCHEMA_VERSION,
    source: { kind: "service", service: provider },
    native_event: native,
    canonical_event: `${provider}.${native}`,
    trace_id: `${provider}-event:${digest.slice(0, 32)}`,
    captured_at: now.toISOString(),
    captured_by: PROVIDER_EVENTS_CAPTURED_BY,
    payload: { provider, type: native, why, body_sha256: digest, bytes: Buffer.byteLength(rawBody), body: parsed },
    idempotency_key: deriveServiceIdempotencyKey({ service: provider, event: native, subject: digest }),
  }
  const received = await receiveEnvelope(envelope, {
    ledger: new JsonlLedger(path.join(eventsDir, "ledger")),
    publishers: [],
    now: () => now.toISOString(),
  })
  if ("problems" in received) return { error: received.problems.join("; ") }
  return { event: native, canonical_event: envelope.canonical_event, ledger: received.receipt.status, idempotency_key: envelope.idempotency_key }
}

export interface DoorAnswer {
  status: number
  body: Record<string, unknown>
}

const answer = (status: number, body: Record<string, unknown>): DoorAnswer => ({ status, body })
const refuse = (status: number, error: string, message: string, extra: Record<string, unknown> = {}): DoorAnswer => answer(status, { error, message, ...extra })

type Rec = Record<string, unknown>
const isRec = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value)
const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

function providerOf(deps: MediaDoorDeps): MediaGenerationProvider {
  return deps.provider ?? new ElevenLabsMediaProvider({ env: deps.env ?? process.env })
}
const nowOf = (deps: MediaDoorDeps) => (deps.now ?? (() => new Date()))()
const lockDirOf = (deps: MediaDoorDeps) => deps.lockDir ?? path.join(os.tmpdir(), "miadi-media-generation-locks")

// ---------------------------------------------------------------------------
// Files

export function jobFile(episodeDir: string, jobId: string): string {
  return path.join(episodeDir, "media-generation", "jobs", `${jobId}.json`)
}

function writeAtomic(file: string, content: string | Uint8Array): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o2775 })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, content, { mode: 0o664 })
  fs.renameSync(tmp, file)
}

/** Writes a record and tells the door its path, so the door can commit it (jgwill/Miadi#1229). */
function writeRecord(deps: MediaDoorDeps, file: string, content: string): void {
  writeAtomic(file, content)
  deps.wrote?.(file)
}

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

function readJson(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"))
  } catch {
    return null
  }
}

function readJobRecord(file: string): JobRecord | null {
  const raw = readJson(file)
  return isRec(raw) && raw.schema === JOB_SCHEMA && isRec(raw.job) ? (raw as unknown as JobRecord) : null
}

/** Every episode folder under the root, by its name alone. */
function episodeFolders(root: string): MediaEpisode[] {
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  return entries.flatMap((entry) => {
    if (!entry.isDirectory()) return []
    const folder = parseEpisodeFolder(entry.name)
    return folder ? [{ name: entry.name, number: folder.number, dir: path.join(root, entry.name) }] : []
  })
}

interface Located {
  episode: MediaEpisode
  file: string
  record: JobRecord
}

/** The job a job id names, in whichever episode holds it. */
export function findJob(root: string, jobId: string): Located | null {
  if (!isJobId(jobId)) return null
  for (const episode of episodeFolders(root)) {
    const file = jobFile(episode.dir, jobId)
    if (!fs.existsSync(file)) continue
    const record = readJobRecord(file)
    if (record) return { episode, file, record }
  }
  return null
}

function episodeJobs(episode: MediaEpisode): Located[] {
  const dir = path.join(episode.dir, "media-generation", "jobs")
  let names: string[]
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith(".json"))
  } catch {
    return []
  }
  return names.flatMap((name) => {
    const file = path.join(dir, name)
    const record = readJobRecord(file)
    return record ? [{ episode, file, record }] : []
  })
}

/** Every job an episode keeps under media-generation/jobs/, for a page that lists them. */
export function readJobRecords(episodeDir: string): JobRecord[] {
  return episodeJobs({ name: path.basename(episodeDir), number: 0, dir: episodeDir }).map((l) => l.record)
}

/** The job a provider's own id names, among the jobs that provider ran. */
export function findJobByProviderId(root: string, provider: string, providerJobId: string): Located | null {
  for (const episode of episodeFolders(root)) {
    const found = episodeJobs(episode).find((l) => l.record.job.provider === provider && l.record.job.provider_job_id === providerJobId)
    if (found) return found
  }
  return null
}

/** The generated takes an episode already keeps, read from captures/<tlid>/capture.json. */
export function readGeneratedTakes(episodeDir: string): TakeRecord[] {
  const captures = path.join(episodeDir, "captures")
  let names: string[]
  try {
    names = fs.readdirSync(captures).filter((name) => /^\d{12}$/.test(name))
  } catch {
    return []
  }
  return names.flatMap((name) => {
    const raw = readJson(path.join(captures, name, "capture.json"))
    return isRec(raw) && raw.schema === TAKE_SCHEMA && isRec(raw.take) ? [raw as unknown as TakeRecord] : []
  })
}

// ---------------------------------------------------------------------------
// Locks: one job is changed by one request at a time, whatever process serves it.

async function acquireLock(dir: string, key: string): Promise<() => void> {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${key}.lock`)
  const deadline = Date.now() + 30_000
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: "wx" })
      return () => fs.rmSync(file, { force: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
      try {
        // A lock older than two minutes was left by a process that died holding it.
        if (Date.now() - fs.statSync(file).mtimeMs > 120_000) {
          fs.rmSync(file, { force: true })
          continue
        }
      } catch {
        continue
      }
      if (Date.now() > deadline) throw new Error(`job ${key} is busy; try again`)
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
  }
}

// ---------------------------------------------------------------------------
// The prompt version

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/
const SHOT = /^[A-Z]{1,2}$/

interface ParsedPrompt {
  prompt: PromptVersion
}

/**
 * The prompt version a request carries: `prompt: { version, revision_of, does, why, says, text,
 * reason }` for `segment` and `shot`. `text` is the exact text sent. Without it, the text is
 * does, why and says, in that order, each as its own paragraph, and the answer shows it. A clip
 * made by hand whose words nobody copied says `unknown`.
 */
function parsePrompt(body: Rec, by: string, now: Date, manual: boolean): ParsedPrompt | DoorAnswer {
  const segment = text(typeof body.segment === "number" ? String(body.segment) : body.segment)
  if (!segment || !SEGMENT.test(segment)) return refuse(400, "bad_request", "Name the script segment in `segment`, such as 3 or 3A.")
  const shot = text(body.shot) ?? "A"
  if (!SHOT.test(shot)) return refuse(400, "bad_request", "`shot` is a capital letter, A by default.")
  const p = isRec(body.prompt) ? body.prompt : {}
  const version = p.version === undefined ? 1 : p.version
  if (!Number.isInteger(version) || (version as number) < 1) return refuse(400, "bad_request", "`prompt.version` is an integer from 1.")
  const revision_of = p.revision_of === undefined || p.revision_of === null ? null : p.revision_of
  if (revision_of !== null && (!Number.isInteger(revision_of) || (revision_of as number) >= (version as number))) {
    return refuse(400, "bad_request", "`prompt.revision_of` names an earlier version.")
  }
  const does = text(p.does)
  const why = text(p.why)
  const says = text(p.says) ?? text(p.says_as_prompted)
  const composed = [does, why, says].filter(Boolean).join("\n\n")
  const sent = typeof p.text === "string" && p.text.length > 0 ? p.text : composed || (manual ? UNKNOWN : "")
  if (!sent) return refuse(400, "bad_request", "A prompt version needs `prompt.text`, or `prompt.does`, `prompt.why` and `prompt.says`.")
  try {
    const prompt = promptVersion({
      prompt_id: `${segment}/${shot}`,
      version: version as number,
      revision_of: revision_of as number | null,
      segment_id: segment,
      shot,
      ...(does ? { does } : {}),
      ...(why ? { why } : {}),
      ...(says ? { says_as_prompted: says } : {}),
      text: sent,
      written_by: text(p.written_by) ?? by,
      written_at: text(p.written_at) ?? now.toISOString(),
      ...(text(p.reason) ? { reason: text(p.reason) } : {}),
    })
    return { prompt }
  } catch (error) {
    return refuse(400, "bad_request", (error as Error).message)
  }
}

/**
 * A version is frozen once a job has sent it: the same version again is the same words (a
 * retake), kept as first written; other words under the same number are refused.
 */
function frozenPrompt(episode: MediaEpisode, prompt: PromptVersion): PromptVersion | DoorAnswer {
  for (const { record } of episodeJobs(episode)) {
    const kept = record.prompt
    if (kept?.prompt_id !== prompt.prompt_id || kept.version !== prompt.version) continue
    if (kept.text_sha256 === prompt.text_sha256) return kept
    return refuse(409, "prompt_version_frozen", `Prompt ${prompt.prompt_id} version ${prompt.version} was already sent with other words. Send the change as version ${prompt.version + 1}, revising ${prompt.version}.`, {
      kept: { prompt_id: kept.prompt_id, version: kept.version, text_sha256: kept.text_sha256, written_by: kept.written_by, written_at: kept.written_at },
    })
  }
  return prompt
}

// ---------------------------------------------------------------------------
// Takes

const EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/ogg": "ogg",
  "audio/opus": "opus",
  "audio/flac": "flac",
}

function tlidPlus(tlid: string, seconds: number): string {
  const [yy, mo, dd, hh, mi, ss] = [0, 2, 4, 6, 8, 10].map((i) => Number(tlid.slice(i, i + 2)))
  const d = new Date(2000 + yy!, mo! - 1, dd!, hh!, mi!, ss! + seconds)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`
}

/**
 * Keep a succeeded job's result as a take: download it once, write the media, the .gitignore
 * that keeps it out of git, then capture.json, in that order, so a descriptor never names a file
 * not on disk. The same job's same bytes kept before are that take, written again by nobody.
 */
async function keepTake(episode: MediaEpisode, job: GenerationJob, prompt: PromptVersion, result: GenerationResult, deps: MediaDoorDeps, origin: string): Promise<GeneratedTake> {
  const materialized = await materializeResult(result, deps.fetch ?? fetch)
  const received_at = nowOf(deps)
  const kept = readGeneratedTakes(episode.dir)
  const existing = kept.map((r) => r.take)
  const take = generatedTake({ job, result: materialized, episode: episode.number, received_at, existing })
  if (existing.includes(take)) return take

  // A TLID another capture already holds is moved on by a second, and the record says so.
  const captures = path.join(episode.dir, "captures")
  let tlid = take.tlid
  let moved = 0
  while (fs.existsSync(path.join(captures, tlid))) {
    if (++moved > 60) throw new Error(`no free take folder in the minute after ${take.tlid}`)
    tlid = tlidPlus(take.tlid, moved)
  }
  const ext = EXTENSIONS[materialized.mime_type.split(";")[0]!.trim().toLowerCase()] ?? "bin"
  const filename = `${tlid}.${ext}`
  const relativePath = `captures/${tlid}/${filename}`
  const final: GeneratedTake = { ...take, tlid, address: takeAddress(episode.number, tlid), media_path: relativePath }
  const dir = path.join(captures, tlid)
  fs.mkdirSync(dir, { recursive: true, mode: 0o2775 })
  writeAtomic(path.join(dir, filename), materialized.content.bytes)
  writeRecord(deps, path.join(dir, ".gitignore"), `# The media of a generated take travels by custody, never by git.\n/${filename}\n`)
  const record: TakeRecord & { tlid_moved_by_s?: number } = {
    schema: TAKE_SCHEMA,
    episode: { path: episode.name, number: episode.number },
    take: final,
    prompt,
    generator: {
      origin: job.origin,
      provider: job.provider,
      model: job.model,
      model_version: job.model_version,
      parameters: job.parameters,
      ...(job.provider_job_id ? { provider_job_id: job.provider_job_id } : {}),
      completion_via: job.completion_via ?? UNKNOWN,
      submitted_by: job.submitted_by,
      submitted_at: job.submitted_at,
      ended_at: job.ended_at ?? UNKNOWN,
    },
    media: { filename, relativePath, mime_type: materialized.mime_type, bytes: materialized.byte_length, sha256: materialized.sha256, in_git: false },
    storedAt: received_at.toISOString(),
    ...(moved ? { tlid_moved_by_s: moved } : {}),
  }
  writeRecord(deps, path.join(dir, "capture.json"), json({ ...record, source: origin }))
  return final
}

function jobView(located: { episode: MediaEpisode; record: JobRecord }): Record<string, unknown> {
  const { episode, record } = located
  return {
    reference: record.job.reference,
    state: record.job.state,
    episode: { path: episode.name, number: episode.number, address: `miadi-chronicle:${episode.number}` },
    job: record.job,
    prompt: record.prompt,
    take: record.take,
    record_path: `media-generation/jobs/${record.job.job_id}.json`,
  }
}

// ---------------------------------------------------------------------------
// POST /api/media-generation/jobs

export interface SubmitInput {
  episode: MediaEpisode
  body: Rec
  /** Who acts: the signed-in person, or `by` with the writer token. */
  by: string
}

/**
 * Submit a prompt version through the configured provider and record the job. A request the
 * provider cannot meet never leaves the host and records nothing. The job is written before the
 * provider is called, so an attempt whose answer never arrived is still on record.
 */
export async function submitJob(input: SubmitInput, deps: MediaDoorDeps): Promise<DoorAnswer> {
  const { episode, body, by } = input
  const now = nowOf(deps)
  if (!isMediaKind(body.kind)) return refuse(400, "bad_request", "`kind` is video, image or music.")
  const model = text(body.model)
  if (!model) return refuse(400, "bad_request", "Name the provider's model in `model`.")
  if (body.parameters !== undefined && !isRec(body.parameters)) return refuse(400, "bad_request", "`parameters` is an object.")
  const parsed = parsePrompt(body, by, now, false)
  if ("status" in parsed) return parsed
  const prompt = frozenPrompt(episode, parsed.prompt)
  if ("status" in prompt) return prompt

  const env = deps.env ?? process.env
  const provider = providerOf(deps)
  const media = createMediaGenerationService(provider)
  const secretSet = Boolean(text(env[ELEVENLABS_WEBHOOK_SECRET_ENV]))
  const asked = text(body.completion)
  if (asked !== undefined && asked !== "webhook" && asked !== "polling") return refuse(400, "bad_request", "`completion` is webhook or polling.")
  const kind = media.capabilities().kinds.find((k) => k.kind === body.kind)
  const synchronous = kind?.completion.includes("synchronous") ?? false
  const completion = synchronous ? undefined : ((asked as "webhook" | "polling" | undefined) ?? (secretSet ? "webhook" : "polling"))
  if (completion === "webhook" && !secretSet) {
    return refuse(422, "webhook_not_configured", `Completion by webhook needs ${ELEVENLABS_WEBHOOK_SECRET_ENV} on this host, or no webhook could be verified. Ask for completion "polling", or set the secret.`)
  }
  const request: GenerationRequest = {
    media_kind: body.kind,
    prompt,
    model,
    parameters: isRec(body.parameters) ? body.parameters : {},
    ...(text(body.feature) ? { feature: text(body.feature) } : {}),
    ...(completion ? { completion } : {}),
    submitted_by: by,
  }
  const problem = media.check(request)
  if (problem) {
    return refuse(problem.reason === "not-configured" ? 503 : 422, problem.reason, problem.message, problem.source ? { source: problem.source } : {})
  }

  const jobId = newJobId()
  const file = jobFile(episode.dir, jobId)
  const record: JobRecord = {
    schema: JOB_SCHEMA,
    episode: { path: episode.name, number: episode.number },
    job: { ...newJob(request, provider.name, now, jobId), provider_metadata: { submit: "sending" } },
    prompt,
    take: null,
    deliveries: [],
  }
  const release = await acquireLock(lockDirOf(deps), jobId)
  try {
    writeRecord(deps, file, json(record))
    let submitted
    try {
      submitted = await media.submit(request, { now, job_id: jobId })
    } catch (error) {
      record.job = { ...record.job, provider_metadata: { submit: UNKNOWN, error: (error as Error).message } }
      writeRecord(deps, file, json(record))
      return refuse(502, "provider_unreachable", `Whether ${provider.name} made the generation is unknown: ${(error as Error).message}. The job is kept as sent.`, jobView({ episode, record }))
    }
    if (!submitted.ok) {
      // check() passed a moment ago; the provider's own refusal before any call.
      fs.rmSync(file, { force: true })
      return refuse(422, submitted.problem.reason, submitted.problem.message)
    }
    record.job = submitted.job
    const outcome = submitted.outcome
    if (outcome?.take_due && outcome.result) {
      try {
        record.take = (await keepTake(episode, record.job, prompt, outcome.result, deps, "the provider's response")).address
      } catch (error) {
        record.job = { ...record.job, provider_metadata: { ...(record.job.provider_metadata ?? {}), take_not_kept: (error as Error).message } }
      }
    }
    writeRecord(deps, file, json(record))
    return answer(201, jobView({ episode, record }))
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// The manual job: a clip made by hand in a provider's own app

export interface ManualInput {
  episode: MediaEpisode
  body: Rec
  by: string
  clip: { bytes: Uint8Array; mime_type: string; filename?: string }
}

const KIND_OF_MIME: Record<string, MediaKind> = { video: "video", image: "image", audio: "music" }

/**
 * Record a clip made by hand as a job of origin `manual` and keep it as a take. Every field
 * nobody can read says `unknown`. The same bytes already kept in the episode are refused, so one
 * clip is one take.
 */
export async function recordManualJob(input: ManualInput, deps: MediaDoorDeps): Promise<DoorAnswer> {
  const { episode, body, by, clip } = input
  const now = nowOf(deps)
  if (!isMediaKind(body.kind)) return refuse(400, "bad_request", "`kind` is video, image or music.")
  const mime = clip.mime_type.split(";")[0]!.trim().toLowerCase()
  if (KIND_OF_MIME[mime.split("/")[0]!] !== body.kind) return refuse(422, "refused", `A ${body.kind} clip is not ${mime || "of an unknown type"}.`)
  if (clip.bytes.byteLength === 0) return refuse(400, "bad_request", "The clip is empty.")
  if (body.parameters !== undefined && !isRec(body.parameters)) return refuse(400, "bad_request", "`parameters` is an object.")
  const parsed = parsePrompt(body, by, now, true)
  if ("status" in parsed) return parsed
  const prompt = frozenPrompt(episode, parsed.prompt)
  if ("status" in prompt) return prompt

  const sha256 = sha256Hex(clip.bytes)
  const same = readGeneratedTakes(episode.dir).find((r) => r.take.sha256 === sha256)
  if (same) return refuse(409, "already_kept", `This clip is already ${same.take.address}.`, { take: same.take.address })

  const job = manualJob({
    media_kind: body.kind,
    prompt,
    submitted_by: by,
    ...(text(body.submitted_at) ? { submitted_at: text(body.submitted_at) } : {}),
    ...(text(body.ended_at) ? { ended_at: text(body.ended_at) } : {}),
    ...(text(body.platform) ? { platform: text(body.platform) } : {}),
    ...(text(body.model) ? { model: text(body.model) } : {}),
    ...(text(body.model_version) ? { model_version: text(body.model_version) } : {}),
    ...(isRec(body.parameters) ? { parameters: body.parameters } : {}),
    provider_metadata: { recorded_by: by, recorded_at: now.toISOString(), ...(clip.filename ? { filename: clip.filename } : {}), ...(text(body.note) ? { note: text(body.note) } : {}) },
  })
  const ended = text(body.ended_at)
  const result: GenerationResult = {
    media_kind: body.kind,
    mime_type: mime,
    content: { kind: "bytes", bytes: clip.bytes },
    ...(ended && !Number.isNaN(new Date(ended).getTime()) ? { completed_at: new Date(ended).toISOString() } : {}),
  }
  const file = jobFile(episode.dir, job.job_id)
  const record: JobRecord = { schema: JOB_SCHEMA, episode: { path: episode.name, number: episode.number }, job, prompt, take: null, deliveries: [] }
  const release = await acquireLock(lockDirOf(deps), job.job_id)
  try {
    record.take = (await keepTake(episode, job, prompt, result, deps, `uploaded by ${by}`)).address
    writeRecord(deps, file, json(record))
    return answer(201, jobView({ episode, record }))
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// GET /api/media-generation/jobs/<id>

/**
 * The job and its state. With `poll` (a writer only), the provider is asked once where a job
 * still on its way stands, at the pace the provider asks for, and a result is kept as a take:
 * the recovery when a webhook never arrived.
 */
export async function readJob(jobId: string, deps: MediaDoorDeps, options: { poll?: boolean } = {}): Promise<DoorAnswer> {
  const located = findJob(deps.root, jobId)
  if (!located) return refuse(404, "job_not_found", "No job answers to that id.")
  const { job } = located.record
  const ended = ["succeeded", "failed", "cancelled", "expired"].includes(job.state)
  if (!options.poll || ended || !job.provider_job_id) return answer(200, { ...jobView(located), polled: false })

  const media = createMediaGenerationService(providerOf(deps))
  if (job.provider !== media.provider) return answer(200, { ...jobView(located), polled: false, reason: `the job ran on ${job.provider}` })
  const release = await acquireLock(lockDirOf(deps), job.job_id)
  try {
    const record = readJobRecord(located.file) ?? located.record
    const now = nowOf(deps)
    const last = record.last_polled_at ? new Date(record.last_polled_at).getTime() : 0
    if (now.getTime() - last < POLL_PACE_MS[record.job.media_kind]) {
      return answer(200, { ...jobView({ episode: located.episode, record }), polled: false, reason: "asked too soon after the last poll" })
    }
    let outcome: ObservationOutcome
    try {
      outcome = await media.poll(record.job)
    } catch (error) {
      return refuse(502, "poll_failed", (error as Error).message, jobView({ episode: located.episode, record }))
    }
    record.last_polled_at = now.toISOString()
    if (outcome.take_due && outcome.result) {
      record.take = (await keepTake(located.episode, outcome.job, record.prompt, outcome.result, deps, "polled from the provider")).address
    }
    if (outcome.applied) record.job = outcome.job
    writeRecord(deps, located.file, json(record))
    return answer(200, { ...jobView({ episode: located.episode, record }), polled: true })
  } finally {
    release()
  }
}

// ---------------------------------------------------------------------------
// POST /api/media-generation/elevenlabs/webhook

export interface WebhookRequest {
  /** The body exactly as received. */
  rawBody: string
  headers: Record<string, string | string[] | undefined>
}

function headerOf(headers: WebhookRequest["headers"], name: string): string | undefined {
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name) return Array.isArray(value) ? value[0] : value
  }
  return undefined
}

/**
 * A provider's webhook: verified on the raw body, applied to the job its provider id names, and
 * a first success kept as a take. Answers, as the factory's other receivers do:
 *
 *   503 no webhook secret on this host · 401 unsigned, wrongly signed or stale · 400 unreadable
 *   200 accepted | duplicate (a delivery already applied, or a replay of one) | conflict
 *   200 recorded: any other verified event (another type, or a generation no job holds), kept in
 *       the event ledger when `eventsDir` is given · ignored when it is not
 *   500 the take could not be kept: nothing was recorded, so a redelivery keeps it
 */
/** Whether this host can verify a webhook at all. */
export function webhookSecretSet(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(text(env[ELEVENLABS_WEBHOOK_SECRET_ENV]))
}

export async function receiveWebhook(request: WebhookRequest, deps: MediaDoorDeps): Promise<DoorAnswer> {
  const env = deps.env ?? process.env
  if (!webhookSecretSet(env)) {
    return refuse(503, "not_configured", `${ELEVENLABS_WEBHOOK_SECRET_ENV} is not set on this host, so no webhook can be verified and none is accepted.`)
  }
  const provider = providerOf(deps)
  const media: MediaGenerationService = createMediaGenerationService(provider)
  const now = nowOf(deps)
  const signature = headerOf(request.headers, ELEVENLABS_SIGNATURE_HEADER) ?? ""
  const held: { release?: () => void; located?: Located } = {}
  try {
    const result = await media.receiveWebhook({ rawBody: request.rawBody, headers: request.headers, now }, async (providerJobId) => {
      const found = findJobByProviderId(deps.root, media.provider, providerJobId)
      if (!found) return null
      held.release = await acquireLock(lockDirOf(deps), found.record.job.job_id)
      // Read again under the lock: another delivery may have ended the job meanwhile.
      const record = readJobRecord(found.file) ?? found.record
      held.located = { ...found, record }
      return record.job
    })
    if (!result.verified) {
      if (result.reason === "unparseable") return refuse(400, "invalid_json", "The signed body is not JSON.")
      return refuse(401, "unverified", `The ${ELEVENLABS_SIGNATURE_HEADER} header does not verify this body: ${result.reason}.`)
    }
    if ("ignored" in result || "unknown_job" in result) {
      const reason = "ignored" in result ? "not the end of a generation" : "no job of this factory has that generation id"
      if (!deps.eventsDir) return answer(200, { state: "ignored", reason })
      const recorded = await recordProviderEvent(media.provider, request.rawBody, deps.eventsDir, now, reason)
      if ("error" in recorded) return refuse(500, "event_not_recorded", `The event was verified but could not be recorded: ${recorded.error}. A redelivery records it.`)
      return answer(200, { state: "recorded", reason, ...recorded })
    }
    const located = held.located!
    const record = located.record
    const digest = sha256Hex(signature)
    if (record.deliveries.some((d) => d.signature_sha256 === digest)) {
      return answer(200, { state: "duplicate", replay: true, reference: record.job.reference, take: record.take })
    }
    const outcome: ObservationOutcome = result.outcome
    const state: Delivery["state"] = outcome.conflict ? "conflict" : outcome.applied ? "accepted" : "duplicate"
    if (outcome.take_due && outcome.result) {
      try {
        record.take = (await keepTake(located.episode, outcome.job, record.prompt, outcome.result, deps, "delivered by the provider's webhook")).address
      } catch (error) {
        return refuse(500, "take_not_kept", `The job ended in success but its result could not be kept: ${(error as Error).message}. Nothing was recorded; a redelivery keeps it.`)
      }
    }
    if (outcome.applied) record.job = outcome.job
    record.deliveries = [...record.deliveries, { signature_sha256: digest, received_at: now.toISOString(), state }].slice(-KEPT_DELIVERIES)
    writeRecord(deps, located.file, json(record))
    return answer(200, {
      state,
      reference: record.job.reference,
      job_state: record.job.state,
      take: record.take,
      ...(outcome.conflict ? { conflict: outcome.conflict } : {}),
    })
  } finally {
    held.release?.()
  }
}
