/**
 * The capture service — `@miadi/capture`'s Recorder + TakeStore + driver seam
 * behind HTTP, per capture-service.spec.md. Routes speak the vocabulary law:
 * this service is born under `/api/captures/*` and never carries the old
 * `/api/recordings` name.
 *
 * | Verb | Route | Core call |
 * |---|---|---|
 * | start      | `POST /api/captures/start`            | `Recorder.start(context)` — frozen here, the Songbird rule |
 * | pause      | `POST /api/captures/pause`            | `Recorder.pause()` |
 * | resume     | `POST /api/captures/resume`           | `Recorder.resume()` |
 * | stop       | `POST /api/captures/stop`             | `Recorder.stop()` → TakeStore → one registration POST |
 * | transcribe | `POST /api/captures/transcribe`       | the Groq contract, sidecar-cached |
 * | status     | `GET /api/captures/status`            | `Recorder.status()` |
 * | list       | `GET /api/captures`                   | `TakeStore.list()` |
 * | audio      | `GET /api/captures/audio/<filename>`  | ranged GET for playback |
 *
 * Belonging: 0, 1, or 2 of `{episode_path, composition}` — declared in the
 * start body (frozen into context) or the stop body (which wins field-by-
 * field), or neither: the take registers as an inbox resident. Nothing here
 * demands a belonging, ever.
 */

import { createServer, type Server } from "node:http"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import { promises as fs } from "node:fs"
import {
  Recorder,
  TakeStore,
  AlreadyCapturingError,
  NotCapturingError,
  NotPausedError,
  SegmentJoinRequiredError,
  TakeNotFoundError,
  UnsafeTakeNameError,
} from "@miadi/capture"
import type {
  CaptureDriver,
  CaptureProvenance,
  RecorderStatus,
  SegmentJoiner,
  CompletedTake,
  TakeContext,
  TakeListEntry,
} from "@miadi/capture"
import { CaptureApiClient } from "@miadi/capture-client"
import type { RegisterWireResult } from "@miadi/capture-client"
import { readJsonSafe, writeJsonAtomic } from "@miadi/node-service-kit"
import type { CaptureServiceConfig } from "./config.js"
import { supportsImport } from "./drivers/file-import.js"
import { probeDurationSeconds } from "./drivers/ffmpeg.js"
import { storeCaptureBundle, updateBundleRegistration } from "@miadi/episode-capture"
import { parseSidecar } from "@miadi/transcription"
import { CHRONICLE_ROOT_ENV } from "./config.js"
import { HttpRefusal, mimeOf, readJsonBody, sendJson, serveFileRanged } from "./http.js"
import {
  RegistrationQueue,
  belongingOf,
  buildArtifactRegistration,
  buildRegistration,
  PENDING_REGISTRATIONS_FILENAME,
} from "./registration.js"
import type { Belonging, RegistryClient } from "./registration.js"
import {
  TranscriptionUnavailableError,
  buildSidecar,
  transcriptionSidecarPath,
} from "./transcription.js"
import type { Transcriber, TranscriptionSidecar } from "./transcription.js"

export const ROUTE_PREFIX = "/api/captures"

export interface CaptureServiceOptions {
  config: CaptureServiceConfig
  driver: CaptureDriver
  joiner?: SegmentJoiner
  /** Absent → the transcribe verb refuses with a plain message. */
  transcriber?: Transcriber
  /** Default: a canonical CaptureApiClient pointed at `config.mwApiUrl`. */
  registryClient?: RegistryClient
  /**
   * Measure a take's duration when it is bound to an episode. Default:
   * `probeDurationSeconds` (ffprobe). Undefined leaves the bundle without one.
   */
  probeDuration?: (filePath: string) => Promise<number | undefined>
  now?: () => Date
}

/** What the stop answer says about the one registration POST. */
export interface RegistrationOutcome {
  registered: boolean
  id?: string
  queued?: boolean
  error?: string
  /** Registrations still waiting in the durable queue after this attempt. */
  pending: number
}

export interface ServiceStatus extends RecorderStatus {
  driver: string
  takesDir: string
  device: string
  pendingRegistrations: number
}

export interface TakeListing extends TakeListEntry {
  hasTranscription: boolean
}

interface StopAnswer {
  success: true
  filename: string
  tlid: string | null
  segments: number
  durationSeconds: number
  capture: CaptureProvenance
  belonging: Belonging
  registration: RegistrationOutcome
}

export class CaptureService {
  readonly config: CaptureServiceConfig
  readonly store: TakeStore
  readonly queue: RegistrationQueue
  private readonly driver: CaptureDriver
  private readonly joiner?: SegmentJoiner
  private readonly transcriber?: Transcriber
  private readonly registryClient: RegistryClient
  private readonly probeDuration: (filePath: string) => Promise<number | undefined>
  private readonly now: () => Date
  private recorder: Recorder | null = null

  constructor(options: CaptureServiceOptions) {
    this.config = options.config
    this.driver = options.driver
    this.joiner = options.joiner
    this.transcriber = options.transcriber
    this.now = options.now ?? (() => new Date())
    this.probeDuration = options.probeDuration ?? ((filePath) => probeDurationSeconds(filePath))
    this.store = new TakeStore(this.config.takesDir)
    this.queue = new RegistrationQueue(
      path.join(this.config.takesDir, PENDING_REGISTRATIONS_FILENAME),
      this.now,
    )
    this.registryClient =
      options.registryClient ??
      new CaptureApiClient({
        baseUrl: this.config.mwApiUrl,
        dialect: "canonical",
      })
  }

  // ── Verbs ─────────────────────────────────────────────────────────────────

  status(): ServiceStatus {
    const recorder = this.recorder?.status() ?? {
      state: "idle" as const,
      filename: null,
      startedAt: null,
      segments: 0,
    }
    return {
      ...recorder,
      driver: this.driver.name,
      takesDir: this.config.takesDir,
      device: this.config.device,
      pendingRegistrations: this.queue.count(),
    }
  }

  /**
   * Begin a take. Everything in the body except `import_path` freezes into
   * the take's context before any await reaches the device — the Songbird
   * rule, kept by the core. `import_path` is honored only by an
   * import-capable driver, and names the file the take ingests.
   */
  async start(body: Record<string, unknown>): Promise<{
    success: true
    filename: string
    filepath: string
    startedAt: string
    context: Readonly<TakeContext>
  }> {
    if (this.recorder && this.recorder.status().state !== "idle") {
      throw new AlreadyCapturingError(this.recorder.status().filename)
    }

    const { import_path: importPath, ...context } = body
    let extension = this.config.extension

    if (importPath !== undefined) {
      if (typeof importPath !== "string" || importPath.length === 0) {
        throw new HttpRefusal(400, "import_path must be a non-empty string")
      }
      if (!supportsImport(this.driver)) {
        throw new HttpRefusal(
          400,
          `import_path is only honored by an import-capable driver (running: ${this.driver.name})`,
        )
      }
      try {
        await fs.access(importPath)
      } catch {
        throw new HttpRefusal(400, `import source not found: ${importPath}`)
      }
      this.driver.setSource(importPath)
      const sourceExt = path.extname(importPath).replace(/^\./, "")
      if (sourceExt) extension = sourceExt
    } else if (supportsImport(this.driver) && !this.driver.hasSource()) {
      throw new HttpRefusal(
        400,
        "the file-import driver needs import_path in the start body",
      )
    }

    // A fresh Recorder per take lets an imported file keep its own extension;
    // the in-flight one is the single source of state until stop().
    const recorder = new Recorder({
      driver: this.driver,
      joiner: this.joiner,
      recordingsDir: this.config.takesDir,
      device: this.config.device,
      extension,
      now: this.now,
    })
    const started = await recorder.start(context as TakeContext)
    this.recorder = recorder
    return { success: true, ...started }
  }

  async pause(): Promise<{ success: true; segments: number }> {
    if (!this.recorder) throw new NotCapturingError()
    const result = await this.recorder.pause()
    return { success: true, ...result }
  }

  async resume(): Promise<{ success: true; segment: number }> {
    if (!this.recorder) throw new NotPausedError()
    const result = await this.recorder.resume()
    return { success: true, ...result }
  }

  /**
   * Finish the take. Order is the law of this verb: the take and its
   * provenance sidecar are durable on disk BEFORE the registry hears one
   * word. Registration failure queues and answers honestly; it never
   * un-happens a take.
   */
  async stop(body: Record<string, unknown>): Promise<StopAnswer> {
    if (!this.recorder) throw new NotCapturingError()
    const take = await this.recorder.stop()
    this.recorder = null

    // 1. Durable first — the take is a complete resident from this line on.
    await this.store.recordCompletedTake(take, this.now())

    // 2. Belonging: stop body wins field-by-field over the frozen context;
    //    neither present → inbox state, a whole resident awaiting choice.
    const belonging = belongingOf(body, take.context as Record<string, unknown>)

    // 3. One record, one registry.
    const uri = `${this.config.publicBaseUrl}${ROUTE_PREFIX}/audio/${encodeURIComponent(take.filename)}`
    const registration = buildRegistration(take, {
      uri,
      device: take.capture.device ?? this.config.device,
      belonging,
    })

    let outcome: RegistrationOutcome
    try {
      const result = await this.registryClient.register(registration)
      if (result.ok) {
        outcome = { registered: true, id: result.id, pending: this.queue.count() }
      } else {
        this.queue.enqueue(registration, result.error)
        outcome = {
          registered: false,
          queued: true,
          error: result.error ?? "request refused",
          pending: this.queue.count(),
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      let queued = true
      try {
        this.queue.enqueue(registration, message)
      } catch {
        queued = false // even the queue failing costs nothing durable
      }
      outcome = {
        registered: false,
        queued,
        error: message,
        pending: this.queue.count(),
      }
    }

    return {
      success: true,
      filename: take.filename,
      tlid: take.tlid,
      segments: take.segments,
      durationSeconds: take.capture.durationSeconds ?? 0,
      capture: take.capture,
      belonging,
      registration: outcome,
    }
  }

  /** Retry the durable queue — called at boot and available to operators. */
  /**
   * Bind a take to an episode as a capture bundle.
   *
   * The ceremony itself is `@miadi/episode-capture` — a library, so a phone,
   * a test and this service perform one act rather than three, and so
   * gmtermux can call it directly without standing this service up. What
   * belongs here and nowhere else is the runtime: which chronicle root this
   * deployment can reach, and who to tell afterwards.
   *
   * The bundle is durable before the registry hears of it, the same ordering
   * `stop` already holds. A registration that fails is written back into the
   * descriptor as `pending` with its reason, so the bundle carries its own
   * unfinished business rather than depending on a queue nobody reads.
   */
  async assign(body: Record<string, unknown>): Promise<{
    success: true
    filename: string
    episode: string
    bundle: string
    registered: boolean
    artifacts: number
  }> {
    const filename = body.filename
    if (typeof filename !== "string" || filename.length === 0) {
      throw new HttpRefusal(400, "assign needs a filename")
    }
    const episodePath = body.episode_path ?? body.episodePath
    if (typeof episodePath !== "string" || episodePath.length === 0) {
      throw new HttpRefusal(400, "assign needs an episode_path")
    }
    const ceremony = ceremonyOf(body.ceremony)
    if (this.config.chronicleRoot === undefined) {
      throw new HttpRefusal(
        501,
        `this deployment cannot bind takes to episodes — no ${CHRONICLE_ROOT_ENV} is configured`,
      )
    }

    const filepath = this.store.takePath(filename) // traversal gate inside
    try {
      await fs.access(filepath)
    } catch {
      throw new TakeNotFoundError(filename)
    }

    const episodeDir = path.resolve(this.config.chronicleRoot, episodePath)
    if (!episodeDir.startsWith(path.resolve(this.config.chronicleRoot) + path.sep)) {
      throw new HttpRefusal(400, `episode_path escapes the chronicle root: ${episodePath}`)
    }
    try {
      if (!(await fs.stat(episodeDir)).isDirectory()) throw new Error("not a directory")
    } catch {
      throw new HttpRefusal(404, `no such episode: ${episodePath}`)
    }

    // The words the take already carries, if it has been transcribed. A take
    // with none is bound anyway — binding and transcription are independent.
    const cached = readJsonSafe<TranscriptionSidecar>(transcriptionSidecarPath(filepath))
    const sidecar = cached.ok ? parseSidecar(cached.data) : undefined
    const outputs = sidecar === undefined
      ? []
      : [
          ...(sidecar.spoken.length > 0
            ? [{ language: sidecar.spokenLang, label: "Original transcription", content: sidecar.spoken }]
            : []),
          ...(sidecar.english.length > 0
            ? [{ language: "en", label: "English translation", content: sidecar.english }]
            : []),
        ]

    const record = await this.store.readTakeRecord(filename)
    // Measured from the file. The recorder's own durationSeconds is the time
    // from start to stop, pauses included, so it is not how long the take plays.
    const durationSeconds = await this.probeDuration(filepath)
    const stored = await storeCaptureBundle(
      { dir: episodeDir, path: episodePath },
      filepath,
      filename,
      {
        ...(sidecar === undefined ? {} : { sidecar, outputs }),
        ...(sidecar?.timestamp === undefined ? {} : { transcribedAt: sidecar.timestamp }),
        ...(record?.sha256 === undefined ? {} : { expectedSha256: record.sha256 }),
        ...(durationSeconds === undefined ? {} : { durationSeconds }),
        ...(ceremony === undefined ? {} : { ceremony }),
        now: this.now,
      },
    )

    // Register every artifact the bundle holds, audio first so the
    // transcripts can point at the id it was given. @miadi/capture-client
    // 0.2.0 widened CaptureRegistration to the wheel's real schema — before
    // that a transcript could not be expressed on this wire at all, and this
    // verb registered the audio alone while gmtermux had been registering
    // both for weeks.
    const chronicleUri = (relativePath: string) =>
      `miadi-chronicle:${episodePath}/${relativePath}`

    const ordered = [...stored.artifacts].sort((a, b) =>
      a.origin === "captured" ? -1 : b.origin === "captured" ? 1 : 0,
    )

    const answers: Array<{ id?: string; filename: string; role?: string; language?: string }> = []
    const failures: string[] = []
    let audioId: string | undefined

    for (const artifact of ordered) {
      const registration = buildArtifactRegistration(artifact, {
        uri: chronicleUri(artifact.relativePath),
        episodePath,
        ...(audioId === undefined ? {} : { sourceArtifactId: audioId }),
        device: record?.capture?.device ?? this.config.device,
        source: "@miadi/capture-service",
      })

      let outcome: RegisterWireResult
      try {
        outcome = await this.registryClient.register(registration)
      } catch (error) {
        outcome = { ok: false, error: error instanceof Error ? error.message : String(error) }
      }

      if (outcome.ok) {
        const id = outcome.id ?? registration.id
        if (artifact.origin === "captured") audioId = id
        answers.push({
          id,
          filename: registration.filename,
          role: registration.artifact_role,
          ...(registration.language === undefined ? {} : { language: registration.language }),
        })
      } else {
        failures.push(`${registration.filename}: ${outcome.error ?? "refused"}`)
        this.queue.enqueue(registration, outcome.error)
      }
    }

    const registered = failures.length === 0 && answers.length > 0
    await updateBundleRegistration(stored.descriptorPath, {
      registered,
      records: answers,
      ...(registered ? {} : { error: failures.join("; ") || "nothing was registered" }),
    })

    return {
      success: true,
      filename,
      episode: episodePath,
      bundle: stored.bundleDir,
      registered,
      artifacts: stored.artifacts.length,
    }
  }

  async flushPending(): Promise<{ delivered: number; remaining: number }> {
    return this.queue.flush(this.registryClient)
  }

  async list(): Promise<{ takes: TakeListing[] }> {
    const entries = await this.store.list()
    const takes: TakeListing[] = []
    for (const entry of entries) {
      const sidecar = transcriptionSidecarPath(this.store.takePath(entry.filename))
      let hasTranscription = false
      try {
        await fs.access(sidecar)
        hasTranscription = true
      } catch {
        hasTranscription = false
      }
      takes.push({ ...entry, hasTranscription })
    }
    return { takes }
  }

  /**
   * Transcribe a take per the Groq contract. The `<stem>.json` sidecar is the
   * cache: present means answered, and the same take is never sent twice
   * (`force: true` overrides). No transcriber or no key → a plain refusal;
   * the take is untouched either way.
   */
  async transcribe(body: Record<string, unknown>): Promise<{
    success: true
    filename: string
    cached: boolean
    transcription: TranscriptionSidecar
  }> {
    const filename = body.filename
    if (typeof filename !== "string" || filename.length === 0) {
      throw new HttpRefusal(400, "transcribe needs a filename")
    }
    const filepath = this.store.takePath(filename) // traversal gate inside
    try {
      await fs.access(filepath)
    } catch {
      throw new TakeNotFoundError(filename)
    }

    const sidecarPath = transcriptionSidecarPath(filepath)
    if (body.force !== true) {
      const cached = readJsonSafe<TranscriptionSidecar>(sidecarPath)
      if (cached.ok) {
        return { success: true, filename, cached: true, transcription: cached.data }
      }
    }

    if (!this.transcriber) {
      throw new TranscriptionUnavailableError(
        "no transcriber configured — transcription is off on this deployment",
      )
    }
    const language = typeof body.language === "string" ? body.language : undefined
    const result = await this.transcriber.transcribe(filepath, filename, { language })
    const sidecar = buildSidecar(filename, result, this.now())
    writeJsonAtomic(sidecarPath, sidecar)
    return { success: true, filename, cached: false, transcription: sidecar }
  }

  // ── HTTP ──────────────────────────────────────────────────────────────────

  describe(): Record<string, unknown> {
    return {
      service: "@miadi/capture-service",
      driver: this.driver.name,
      device: this.config.device,
      takesDir: this.config.takesDir,
      registry: `${this.config.mwApiUrl}${ROUTE_PREFIX}`,
      routes: {
        status: `GET ${ROUTE_PREFIX}/status`,
        list: `GET ${ROUTE_PREFIX}`,
        audio: `GET ${ROUTE_PREFIX}/audio/<filename>`,
        start: `POST ${ROUTE_PREFIX}/start`,
        pause: `POST ${ROUTE_PREFIX}/pause`,
        resume: `POST ${ROUTE_PREFIX}/resume`,
        stop: `POST ${ROUTE_PREFIX}/stop`,
        transcribe: `POST ${ROUTE_PREFIX}/transcribe`,
        assign: `POST ${ROUTE_PREFIX}/assign`,
      },
    }
  }

  createServer(): Server {
    return createServer((req, res) => {
      this.route(req, res).catch((err: unknown) => {
        if (!res.headersSent) {
          sendJson(res, statusOf(err), {
            success: false,
            error: err instanceof Error ? err.message : String(err),
          })
        } else {
          res.destroy()
        }
      })
    })
  }

  private async route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const method = req.method ?? "GET"
    const pathname = new URL(req.url ?? "/", "http://service").pathname

    if ((method === "GET" || method === "HEAD") && pathname === "/") {
      sendJson(res, 200, this.describe())
      return
    }

    if (pathname === `${ROUTE_PREFIX}/status` && (method === "GET" || method === "HEAD")) {
      sendJson(res, 200, this.status())
      return
    }

    if (
      (pathname === ROUTE_PREFIX || pathname === `${ROUTE_PREFIX}/`) &&
      (method === "GET" || method === "HEAD")
    ) {
      sendJson(res, 200, await this.list())
      return
    }

    const audioPrefix = `${ROUTE_PREFIX}/audio/`
    if (pathname.startsWith(audioPrefix) && (method === "GET" || method === "HEAD")) {
      const filename = decodeURIComponent(pathname.slice(audioPrefix.length))
      const filepath = this.store.takePath(filename) // traversal gate inside
      try {
        await fs.access(filepath)
      } catch {
        throw new TakeNotFoundError(filename)
      }
      await serveFileRanged(req, res, filepath, mimeOf(filename))
      return
    }

    if (method === "POST") {
      switch (pathname) {
        case `${ROUTE_PREFIX}/start`: {
          sendJson(res, 200, await this.start(await readJsonBody(req)))
          return
        }
        case `${ROUTE_PREFIX}/pause`: {
          sendJson(res, 200, await this.pause())
          return
        }
        case `${ROUTE_PREFIX}/resume`: {
          sendJson(res, 200, await this.resume())
          return
        }
        case `${ROUTE_PREFIX}/stop`: {
          sendJson(res, 200, await this.stop(await readJsonBody(req)))
          return
        }
        case `${ROUTE_PREFIX}/assign`: {
          sendJson(res, 200, await this.assign(await readJsonBody(req)))
          return
        }
        case `${ROUTE_PREFIX}/transcribe`: {
          sendJson(res, 200, await this.transcribe(await readJsonBody(req)))
          return
        }
      }
    }

    throw new HttpRefusal(404, `no such route: ${method} ${pathname}`)
  }
}

/** The ceremony a take was recorded for, as `assign` takes it: `{ id, participation_id? }`, ids whole (jgwill/Miadi#1197). */
function ceremonyOf(value: unknown): { id: string; participation_id?: string } | undefined {
  if (value === undefined || value === null) return undefined
  const given = value as { id?: unknown; participation_id?: unknown }
  const id = given.id
  if (typeof id !== "string" || !/^[0-9A-Za-z][0-9A-Za-z-]{7,99}$/.test(id)) {
    throw new HttpRefusal(400, "ceremony names its id")
  }
  const participation = given.participation_id
  if (participation === undefined || participation === null) return { id }
  if (typeof participation !== "string" || !participation.startsWith(`${id}/p`) || !/\/p[1-9]\d*$/.test(participation)) {
    throw new HttpRefusal(400, "ceremony.participation_id is <ceremony id>/p<n>")
  }
  return { id, participation_id: participation }
}

/** Map a refusal to its HTTP status; the message stays the error's own words. */
export function statusOf(err: unknown): number {
  if (err instanceof HttpRefusal) return err.status
  if (err instanceof AlreadyCapturingError) return 409
  if (err instanceof NotCapturingError) return 409
  if (err instanceof NotPausedError) return 409
  if (err instanceof UnsafeTakeNameError) return 400
  if (err instanceof TakeNotFoundError) return 404
  if (err instanceof TranscriptionUnavailableError) return 503
  if (err instanceof SegmentJoinRequiredError) return 500
  return 500
}
