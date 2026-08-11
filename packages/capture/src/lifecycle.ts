/**
 * The take lifecycle — start / pause / resume / stop, with lossless segment
 * join and provenance that leaves this process. Abstracted from gmtermux's
 * `web/pixel/recorder.js`, whose second copy (`web/ritual/recorder.js`) had
 * already drifted; this is the one state machine.
 *
 * Two rules carried over intact:
 *
 * 1. **Context freezes at start** (the Songbird rule). Everything a take needs
 *    is bound before the first await, so a selection changed mid-flight can
 *    never attach to the wrong phrase.
 * 2. **Graded degradation.** Every failure leaves more than nothing. A join
 *    that cannot happen retains its segments; a stat that fails yields absent
 *    bytes, not a lost take.
 */

import { promises as fs } from "node:fs"
import path from "node:path"
import type { CaptureProvenance } from "@miadi/episodic-memory-schema"
import type { CaptureDriver, SegmentJoiner } from "./driver.js"
import {
  AlreadyCapturingError,
  NotCapturingError,
  NotPausedError,
  SegmentJoinRequiredError,
} from "./errors.js"
import { takeFilename, tlidFromFilename } from "./tlid.js"

/** Caller-supplied data bound to the take at start. Frozen — see start(). */
export type TakeContext = Record<string, unknown>

export type RecorderState = "idle" | "recording" | "paused"

export interface RecorderStatus {
  state: RecorderState
  /** The take's final filename, or null when idle. */
  filename: string | null
  /** ISO instant the take began, or null when idle. */
  startedAt: string | null
  /** Completed segments so far (a never-paused take has 0 until stop). */
  segments: number
}

export interface StartResult {
  filename: string
  filepath: string
  startedAt: string
  context: Readonly<TakeContext>
}

/** What stop() returns: the take, whole, with its provenance. */
export interface CompletedTake {
  filename: string
  filepath: string
  /** The 12-digit local-instant name, when the filename carries one. */
  tlid: string | null
  /** A take from a device and an instant is captured — irreplaceable. */
  origin: "captured"
  capture: CaptureProvenance
  /** How many segments were joined; 1 for a never-paused take. */
  segments: number
  context: Readonly<TakeContext>
}

export interface RecorderOptions {
  driver: CaptureDriver
  /** The take library — finished takes land here, flat. */
  recordingsDir: string
  /** Where in-flight segments live. Default: `<recordingsDir>/.segments`. */
  segmentsDir?: string
  /** Required only for takes that pause; see {@link SegmentJoinRequiredError}. */
  joiner?: SegmentJoiner
  /** The device identity written into provenance, as it names itself. */
  device?: string
  /** Take file extension, without the dot. Default `m4a`. */
  extension?: string
  /** Injectable clock, for tests and for hosts that own time. */
  now?: () => Date
}

export class Recorder {
  private readonly driver: CaptureDriver
  private readonly recordingsDir: string
  private readonly segmentsDir: string
  private readonly joiner?: SegmentJoiner
  private readonly device?: string
  private readonly extension: string
  private readonly now: () => Date

  private state: RecorderState = "idle"
  private finalFilename: string | null = null
  private currentPath: string | null = null
  private segments: string[] = []
  private startedAt: Date | null = null
  private context: Readonly<TakeContext> = Object.freeze({})

  constructor(options: RecorderOptions) {
    this.driver = options.driver
    this.recordingsDir = options.recordingsDir
    this.segmentsDir =
      options.segmentsDir ?? path.join(options.recordingsDir, ".segments")
    this.joiner = options.joiner
    this.device = options.device
    this.extension = (options.extension ?? "m4a").replace(/^\./, "")
    this.now = options.now ?? (() => new Date())
  }

  status(): RecorderStatus {
    return {
      state: this.state,
      filename: this.finalFilename,
      startedAt: this.startedAt ? this.startedAt.toISOString() : null,
      segments: this.segments.length,
    }
  }

  /**
   * Begin a take. `context` is frozen HERE, before any await — the Songbird
   * rule: a caller mutating its object after start() changes nothing about
   * this take.
   */
  async start(context: TakeContext = {}): Promise<StartResult> {
    if (this.state !== "idle") throw new AlreadyCapturingError(this.finalFilename)
    const frozen = Object.freeze({ ...context })
    const begun = this.now()

    if (await this.driver.isCapturing()) {
      throw new AlreadyCapturingError(null)
    }
    await fs.mkdir(this.recordingsDir, { recursive: true })

    const filename = takeFilename(begun, this.extension)
    const filepath = path.join(this.recordingsDir, filename)
    await this.driver.start(filepath)

    this.state = "recording"
    this.finalFilename = filename
    this.currentPath = filepath
    this.segments = []
    this.startedAt = begun
    this.context = frozen

    return {
      filename,
      filepath,
      startedAt: begun.toISOString(),
      context: frozen,
    }
  }

  /** Stop the mic and bank the current segment. The take stays open. */
  async pause(): Promise<{ segments: number }> {
    if (this.state !== "recording" || !this.currentPath) {
      throw new NotCapturingError()
    }
    await this.driver.stop()
    this.segments.push(this.currentPath)
    this.currentPath = null
    this.state = "paused"
    return { segments: this.segments.length }
  }

  /** Open the next segment of the paused take. */
  async resume(): Promise<{ segment: number }> {
    if (this.state !== "paused" || !this.finalFilename) throw new NotPausedError()
    await fs.mkdir(this.segmentsDir, { recursive: true })
    const segment = this.segments.length + 1
    const base = this.finalFilename.replace(/\.[^.]+$/, "")
    const segPath = path.join(
      this.segmentsDir,
      `${base}_s${segment}.${this.extension}`,
    )
    await this.driver.start(segPath)
    this.currentPath = segPath
    this.state = "recording"
    return { segment }
  }

  /**
   * Finish the take: stop the mic, join segments when there are several, and
   * return the whole take with provenance. On {@link SegmentJoinRequiredError}
   * the recorder stays paused and every segment stays on disk.
   */
  async stop(): Promise<CompletedTake> {
    if (this.state === "idle" || !this.finalFilename || !this.startedAt) {
      throw new NotCapturingError()
    }

    if (this.state === "recording" && this.currentPath) {
      await this.driver.stop()
      this.segments.push(this.currentPath)
      this.currentPath = null
      this.state = "paused"
    }

    const finalPath = path.join(this.recordingsDir, this.finalFilename)

    if (this.segments.length > 1) {
      if (!this.joiner) throw new SegmentJoinRequiredError([...this.segments])
      await this.joiner.join(this.segments, finalPath)
      // Only after the joined file verifiably exists do segments go.
      await fs.stat(finalPath)
      for (const seg of this.segments) {
        if (seg !== finalPath) await fs.rm(seg, { force: true })
      }
    } else if (this.segments.length === 1 && this.segments[0] !== finalPath) {
      // A single segment that landed in the segments dir moves home whole.
      await fs.copyFile(this.segments[0], finalPath)
      await fs.rm(this.segments[0], { force: true })
    }

    const stoppedAt = this.now()
    let bytes: number | undefined
    try {
      bytes = (await fs.stat(finalPath)).size
    } catch {
      bytes = undefined // absence, not an error — the take may still be usable
    }

    const capture: CaptureProvenance = {
      device: this.device,
      startedAt: this.startedAt.toISOString(),
      stoppedAt: stoppedAt.toISOString(),
      durationSeconds: Math.max(
        0,
        Math.floor((stoppedAt.getTime() - this.startedAt.getTime()) / 1000),
      ),
      bytes,
    }

    const take: CompletedTake = {
      filename: this.finalFilename,
      filepath: finalPath,
      tlid: tlidFromFilename(this.finalFilename),
      origin: "captured",
      capture,
      segments: Math.max(1, this.segments.length),
      context: this.context,
    }

    this.state = "idle"
    this.finalFilename = null
    this.currentPath = null
    this.segments = []
    this.startedAt = null
    this.context = Object.freeze({})

    return take
  }
}
