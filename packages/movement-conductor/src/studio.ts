/**
 * The Movement Studio's state machine: `idle → performing | replaying → idle`.
 *
 * Performing is a body's sensors conducted toward Wekinator, or into a
 * TLID-named take, or both. Replaying is a listed take performed again onto
 * the wire. Lifted from gmtermux `web/movement/studio.mjs` (gmtermux#64, #252,
 * #261) with the device taken out: the host passes `createSource`, so a phone
 * casts `TermuxSensorSource` from `@miadi/termux-motion` and a server listens
 * with `OscListenerSource`. Where a finished take goes after it is named is the
 * host's too (`onTake`): a studio attaches it to a composition with
 * `@miadi/musical-composition`, which owns that write.
 *
 * The live reading is not invented. The delivered rate counts the source's own
 * frame arrivals, before the conductor's tempo and before any page throttle,
 * and it is null when idle or stale, never a frozen number.
 */

import { createHash } from "node:crypto"
import { promises as fs } from "node:fs"
import path from "node:path"
import { Recorder, TakeStore, type CompletedTake } from "@miadi/capture"

import { Conductor } from "./conductor.js"
import { MovementCaptureDriver } from "./driver.js"
import type { MovementFrame } from "./frame.js"
import { ScoreReplaySource } from "./replay.js"
import { summaryPathFor } from "./score.js"
import { LiveTap, WekinatorSink } from "./sink.js"
import type { MovementSource } from "./source.js"
import type { ScoreSummary } from "./summary.js"

export type StudioState = "idle" | "performing" | "replaying"

export interface StudioDetail {
  filename: string | null
  target: { host: string; port: number } | null
  fps: number | null
  delayMs?: number
  scoresDir?: string
}

/** A finished take, named and recorded in its scores folder. */
export interface StudioTake {
  filename: string
  tlid: string
  scoresDir: string
}

export interface StudioStatus {
  state: StudioState
  detail: StudioDetail | null
  lastSummary: ScoreSummary | null
  lastError: string | null
  lastTake: StudioTake | null
  scoresDir: string
  device: string
}

export interface MovementStudioOptions {
  /** Where takes are written unless a perform names another folder. */
  scoresDir: string
  /** The device, as it names itself in a take's provenance. */
  device: string
  /** Frames per second when a perform names none. Default 10. */
  fps?: number
  /** A fresh source per perform: the body. `delayMs` is the sensor delay the tempo asks for. */
  createSource: (options: { delayMs: number }) => MovementSource
  /** What this device would cast, for a page to show. Absent, `casting()` answers null. */
  casting?: () => Promise<unknown>
  /** Every conducted frame, for the page's meters. */
  onFrame?: (frame: MovementFrame) => void
  /** Every change of state. */
  onStatus?: (status: StudioStatus) => void
  /** A finished take, after it is named and recorded; a composition attach goes here. Its failure is reported, not thrown. */
  onTake?: (take: StudioTake & { completed: CompletedTake; summary: ScoreSummary | null }) => unknown
  /**
   * Folders a perform, a replay or a listing may name, besides `scoresDir`;
   * each named folder must sit inside one, symlinks resolved. Default: the
   * scores folder alone. gmtermux allowed the whole home (`[os.homedir()]`).
   */
  scoresRoots?: string[]
  /** The practice written into a take's context. Default `ep083-landbase`. */
  practice?: string
  /** Default 6448, Wekinator's input port. */
  defaultPort?: number
}

export interface PerformOptions {
  host?: string
  port?: number | string
  fps?: number | string
  /** Write a take as well as conducting. */
  record?: boolean
  scoresDir?: string
}

export interface ReplayOptions {
  filename: string
  host: string
  port?: number | string
  scoresDir?: string
}

export interface ListedTake {
  filename: string
  tlid: string
  packets: number | null
  duration?: number
  rate?: number
}

/** A movement take's tlid from its file name: `x_movement.jsonl` and `x.jsonl` are both `x`. */
export const movementTakeTlid = (filename: string) => filename.replace(/_movement\.jsonl$/, "").replace(/\.jsonl$/, "")

/** The real path of `target`, through its nearest ancestor that exists, so a symlink on the way is followed. */
async function realOf(target: string): Promise<string> {
  const rest: string[] = []
  let current = target
  for (;;) {
    try {
      return path.join(await fs.realpath(current), ...rest)
    } catch {
      const parent = path.dirname(current)
      if (parent === current) return target
      rest.unshift(path.basename(current))
      current = parent
    }
  }
}

function contained(root: string, target: string): boolean {
  const relative = path.relative(root, target)
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
}

export class MovementStudio {
  state: StudioState = "idle"
  detail: StudioDetail | null = null
  lastSummary: ScoreSummary | null = null
  lastError: string | null = null
  lastTake: StudioTake | null = null

  private readonly options: MovementStudioOptions
  private readonly roots: string[]
  private recorder: Recorder | null = null
  private driver: MovementCaptureDriver | null = null
  private conductor: Conductor | null = null
  private replay: ScoreReplaySource | null = null
  /** The last 64 source frame arrivals, in nanoseconds. */
  private arrivals: bigint[] = []
  /** A perform or a replay being started; nothing else starts until it settles. */
  private starting: Promise<unknown> | null = null
  /** The stop in flight; every caller during it gets this one. */
  private stopping: Promise<StudioStatus> | null = null

  constructor(options: MovementStudioOptions) {
    if (typeof options?.createSource !== "function") throw new Error("MovementStudio needs a createSource")
    this.options = options
    this.roots = (options.scoresRoots?.length ? options.scoresRoots : [options.scoresDir]).map((root) => path.resolve(root))
  }

  private get defaultScoresDir(): string {
    return path.resolve(this.options.scoresDir)
  }

  private noteArrival(): void {
    this.arrivals.push(process.hrtime.bigint())
    if (this.arrivals.length > 64) this.arrivals.shift()
  }

  /** A source whose raw frame arrivals are counted here. */
  private instrumented(source: MovementSource): MovementSource {
    return {
      name: source.name,
      start: (onFrame, onError) =>
        source.start((frame) => {
          this.noteArrival()
          onFrame(frame)
        }, onError),
      stop: () => source.stop(),
    }
  }

  /** What was asked, and what the source is delivering; `delivered` is null when idle or stale for 2.5 s. */
  rateReading(): { asked: { fps: number | null; delayMs: number | null } | null; delivered: number | null } {
    const asked = this.detail !== null ? { fps: this.detail.fps ?? null, delayMs: this.detail.delayMs ?? null } : null
    const n = this.arrivals.length
    if (this.state === "idle" || n < 2) return { asked, delivered: null }
    const newest = this.arrivals[n - 1]!
    if (Number(process.hrtime.bigint() - newest) / 1e9 > 2.5) return { asked, delivered: null }
    const span = Number(newest - this.arrivals[0]!) / 1e9
    return { asked, delivered: span > 0 ? (n - 1) / span : null }
  }

  status(): StudioStatus {
    return {
      state: this.state,
      detail: this.detail,
      lastSummary: this.lastSummary,
      lastError: this.lastError,
      lastTake: this.lastTake,
      scoresDir: this.detail?.scoresDir ?? this.defaultScoresDir,
      device: this.options.device,
    }
  }

  private emitStatus(): void {
    this.options.onStatus?.(this.status())
  }

  /** What this device would cast, or null when the host gave no way to ask. */
  async casting(): Promise<unknown> {
    return this.options.casting ? this.options.casting() : null
  }

  /** The folder a perform, replay or listing works in: the default, or one inside a scores root, symlinks resolved. */
  async resolveScoresDir(scoresDir?: string | null): Promise<string> {
    if (!scoresDir) return this.defaultScoresDir
    const real = await realOf(path.resolve(String(scoresDir)))
    const roots = await Promise.all(this.roots.map(realOf))
    if (!roots.some((root) => contained(root, real))) {
      throw new Error("movement scoresDir must stay inside a scores root")
    }
    return real
  }

  /** What the studio is doing, for a refusal: its state, or `starting` / `stopping` between states. */
  private get busyAs(): string {
    if (this.stopping) return "stopping"
    if (this.starting) return "starting"
    return this.state
  }

  /** Run one start at a time: a second perform or replay while one is starting or running is refused. */
  private async begin(kind: "perform" | "replay", start: () => Promise<StudioStatus>): Promise<StudioStatus> {
    if (this.state !== "idle" || this.starting || this.stopping) throw new Error(`cannot ${kind} while ${this.busyAs}`)
    const run = start()
    this.starting = run
    try {
      return await run
    } finally {
      if (this.starting === run) this.starting = null
    }
  }

  perform(options: PerformOptions = {}): Promise<StudioStatus> {
    return this.begin("perform", () => this.performNow(options))
  }

  private async performNow({ host, port, fps, record, scoresDir }: PerformOptions): Promise<StudioStatus> {
    const target = host ? { host, port: Number(port) || this.options.defaultPort || 6448 } : undefined
    const tempo = Number(fps) || this.options.fps || 10
    const activeScoresDir = await this.resolveScoresDir(scoresDir)
    const tap = new LiveTap((frame) => this.options.onFrame?.(frame))
    const onError = (error: Error) => {
      this.lastError = error.message
      this.emitStatus()
    }
    const delayMs = Math.max(20, Math.round(1000 / tempo / 2))
    this.lastError = null
    this.lastSummary = null
    this.lastTake = null
    this.arrivals = []

    if (record) {
      const driver = new MovementCaptureDriver({
        createSource: () => this.instrumented(this.options.createSource({ delayMs })),
        ...(target ? { wekinator: target } : {}),
        fps: tempo,
        extraSinks: [tap],
        onError,
      })
      const recorder = new Recorder({ driver, recordingsDir: activeScoresDir, device: this.options.device, extension: "jsonl" })
      const started = await recorder.start({ practice: this.options.practice ?? "ep083-landbase", target: target ?? null, fps: tempo })
      this.driver = driver
      this.recorder = recorder
      this.detail = { filename: started.filename, target: target ?? null, fps: tempo, delayMs, scoresDir: activeScoresDir }
    } else {
      const sinks = target ? [new WekinatorSink({ ...target, onError }), tap] : [tap]
      const conductor = new Conductor({ source: this.instrumented(this.options.createSource({ delayMs })), sinks, fps: tempo, onError })
      await conductor.start()
      this.conductor = conductor
      this.detail = { filename: null, target: target ?? null, fps: tempo, delayMs, scoresDir: activeScoresDir }
    }
    this.state = "performing"
    this.emitStatus()
    return this.status()
  }

  /** Perform a listed take again onto Wekinator; the studio returns to idle when the take ends. */
  replayTake(options: ReplayOptions): Promise<StudioStatus> {
    return this.begin("replay", () => this.replayNow(options))
  }

  private async replayNow({ filename, host, port, scoresDir }: ReplayOptions): Promise<StudioStatus> {
    if (!host) throw new Error("replay needs a target host")
    const dir = await this.resolveScoresDir(scoresDir)
    const name = path.basename(String(filename ?? ""))
    if (!name.endsWith(".jsonl")) throw new Error("replay needs a movement score (.jsonl)")
    const filepath = path.join(dir, name)
    await fs.access(filepath)
    const replay = new ScoreReplaySource({ filepath })
    this.arrivals = []
    const target = { host, port: Number(port) || this.options.defaultPort || 6448 }
    const conductor = new Conductor({
      source: this.instrumented(replay),
      sinks: [
        new WekinatorSink({ ...target, onError: (error) => (this.lastError = error.message) }),
        new LiveTap((frame) => this.options.onFrame?.(frame)),
      ],
    })
    await conductor.start()
    this.conductor = conductor
    this.replay = replay
    this.state = "replaying"
    this.detail = { filename: name, target, fps: null }
    this.emitStatus()
    void replay.finished().then(() => {
      if (this.state === "replaying" && this.replay === replay) return this.stop()
      return undefined
    })
    return this.status()
  }

  /**
   * End the perform or the replay. A recorded take is named
   * `<tlid>_movement.jsonl`, recorded and handed to `onTake`. One stop at a
   * time: a caller during a stop gets that stop's answer, and a stop during a
   * start waits for the start, then stops it.
   */
  async stop(): Promise<StudioStatus> {
    if (this.stopping) return this.stopping
    if (this.starting) await this.starting.catch(() => undefined)
    if (this.stopping) return this.stopping
    if (this.state === "idle") return this.status()
    const run = this.stopNow()
    this.stopping = run
    return run
  }

  private async stopNow(): Promise<StudioStatus> {
    // A replay that ends because of this stop must not stop the studio a second time.
    this.replay = null
    // Yield once, so `stop()` has recorded this stop before it can finish.
    await Promise.resolve()
    try {
      if (this.recorder !== null) {
        const rawTake = await this.recorder.stop()
        const scoresDir = this.detail?.scoresDir ?? this.defaultScoresDir
        const take = await this.nameMovementTake(rawTake, scoresDir)
        await new TakeStore(scoresDir).recordCompletedTake(take)
        const filename = path.basename(take.filename)
        this.lastSummary = this.driver?.lastSummary() ?? null
        this.lastTake = { filename, tlid: take.tlid ?? movementTakeTlid(filename), scoresDir }
        if (this.options.onTake) {
          try {
            await this.options.onTake({ ...this.lastTake, completed: take, summary: this.lastSummary })
          } catch (error) {
            this.lastError = `the take was kept, and handing it on failed: ${error instanceof Error ? error.message : String(error)}`
          }
        }
      } else if (this.conductor !== null) {
        await this.conductor.stop()
      }
    } finally {
      this.recorder = null
      this.driver = null
      this.conductor = null
      this.replay = null
      this.state = "idle"
      this.detail = null
      // Idle before anyone hears it, so a host may perform from its status callback.
      this.stopping = null
      this.emitStatus()
    }
    return this.status()
  }

  /** `<tlid>.jsonl` becomes `<tlid>_movement.jsonl`, its summary with it. */
  async nameMovementTake(take: CompletedTake, scoresDir: string): Promise<CompletedTake> {
    if (!take?.filename || take.filename.includes("movement")) return take
    const ext = path.extname(take.filename) || ".jsonl"
    const base = path.basename(take.filename, ext)
    const filename = `${base}_movement${ext}`
    const from = path.join(scoresDir, take.filename)
    const to = path.join(scoresDir, filename)
    await fs.rename(from, to)
    try {
      await fs.rename(summaryPathFor(from), summaryPathFor(to))
    } catch {
      // A take without its summary is still a take; the library says what is unknown.
    }
    return { ...take, filename, filepath: to, tlid: take.tlid ?? movementTakeTlid(filename) }
  }

  /** The takes in a scores folder, newest first, read from their summary sidecars. */
  async listTakes({ scoresDir }: { scoresDir?: string } = {}): Promise<ListedTake[]> {
    const dir = await this.resolveScoresDir(scoresDir)
    let names: string[]
    try {
      names = await fs.readdir(dir)
    } catch {
      return []
    }
    const takes: ListedTake[] = []
    for (const name of names.filter((n) => n.endsWith(".jsonl")).sort().reverse()) {
      const entry: ListedTake = { filename: name, tlid: movementTakeTlid(name), packets: null }
      try {
        const summary = JSON.parse(await fs.readFile(summaryPathFor(path.join(dir, name)), "utf8")) as Record<string, unknown>
        entry.packets = typeof summary.packets === "number" ? summary.packets : null
        if (typeof summary.observed_signal_duration_seconds === "number") entry.duration = summary.observed_signal_duration_seconds
        if (typeof summary.rate_hz_between_first_last === "number") entry.rate = summary.rate_hz_between_first_last
      } catch {
        entry.packets = null
      }
      takes.push(entry)
    }
    return takes
  }

  /** `latest`, a tlid or a file name, as a file name in the scores folder; null when there is none. */
  async resolveTakeName(tlid: string, { scoresDir }: { scoresDir?: string } = {}): Promise<string | null> {
    const takes = await this.listTakes({ scoresDir })
    if (tlid === "latest") return takes[0]?.filename ?? null
    const base = path.basename(String(tlid ?? ""))
    if (!base || base.startsWith(".")) return null
    if (base.endsWith(".jsonl")) return base
    return takes.find((take) => take.tlid === base)?.filename ?? `${base}.jsonl`
  }

  /** A take's summary and the sha256 of its score, for an audit; null when there is no score. */
  async takeAudit(tlid: string, { scoresDir }: { scoresDir?: string } = {}): Promise<{ tlid: string; filename: string; summary: unknown; sha256: string } | null> {
    const filename = await this.resolveTakeName(tlid, { scoresDir })
    if (filename === null) return null
    const filepath = path.join(await this.resolveScoresDir(scoresDir), filename)
    let summary: unknown = null
    try {
      summary = JSON.parse(await fs.readFile(summaryPathFor(filepath), "utf8"))
    } catch {
      summary = null
    }
    let sha256: string
    try {
      sha256 = createHash("sha256").update(await fs.readFile(filepath)).digest("hex")
    } catch {
      return null
    }
    return { tlid: movementTakeTlid(filename), filename, summary, sha256 }
  }

  /** `t` and the acceleration magnitude of a take, strided and capped, for a trace. */
  async takeFrames(
    tlid: string,
    { stride = 1, max = 2000, scoresDir }: { stride?: number; max?: number; scoresDir?: string } = {},
  ): Promise<{ tlid: string; stride: number; t: number[]; mag: number[] } | null> {
    const filename = await this.resolveTakeName(tlid, { scoresDir })
    if (filename === null) return null
    let raw: string
    try {
      raw = await fs.readFile(path.join(await this.resolveScoresDir(scoresDir), filename), "utf8")
    } catch {
      return null
    }
    const step = Number.isInteger(stride) && stride > 0 ? stride : 1
    const cap = Number.isInteger(max) && max > 0 ? max : 2000
    const t: number[] = []
    const mag: number[] = []
    let index = 0
    for (const line of raw.split("\n")) {
      if (line.trim() === "") continue
      let parsed: { t?: number; values?: unknown }
      try {
        parsed = JSON.parse(line)
      } catch {
        continue
      }
      const values = parsed.values
      if (!Array.isArray(values) || values.length < 3) continue
      if (index % step === 0 && t.length < cap) {
        t.push(typeof parsed.t === "number" ? parsed.t : 0)
        mag.push(Math.hypot(Number(values[0]), Number(values[1]), Number(values[2])))
      }
      index += 1
    }
    return { tlid: movementTakeTlid(filename), stride: step, t, mag }
  }
}
