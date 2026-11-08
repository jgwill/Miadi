/**
 * The bridge to the take lifecycle — a movement score is a take, exactly as
 * an audio recording is: named by the instant it began, durable before it
 * belongs to anything. This driver implements `@miadi/capture`'s device seam
 * so `Recorder`/`TakeStore` give movement scores TLID naming, the take
 * library, and provenance that survives a restart.
 *
 * Use with extension "jsonl":
 *
 * ```ts
 * const recorder = new Recorder({ driver, recordingsDir, extension: "jsonl" })
 * ```
 */

import { promises as fs } from "node:fs"
import type { CaptureDriver } from "@miadi/capture"
import { Conductor } from "./conductor.js"
import { ScoreRecorder, summaryPathFor } from "./score.js"
import { WekinatorSink, type MovementSink } from "./sink.js"
import type { MovementSource } from "./source.js"
import type { ScoreSummary } from "./summary.js"

export interface MovementCaptureDriverOptions {
  /** A fresh source per take — the device seam behind the device seam. */
  createSource: () => MovementSource
  /** Optional live machine-listener heard alongside the score. */
  wekinator?: { host: string; port?: number }
  /** Conducting tempo; omitted = pass-through. */
  fps?: number
  /** Extra listeners (live taps, meters) heard during the take. */
  extraSinks?: MovementSink[]
  onError?: (error: Error) => void
}

export class MovementCaptureDriver implements CaptureDriver {
  readonly name = "movement-conductor"
  private readonly options: MovementCaptureDriverOptions
  private conductor: Conductor | null = null
  private score: ScoreRecorder | null = null

  constructor(options: MovementCaptureDriverOptions) {
    this.options = options
  }

  async start(filepath: string): Promise<void> {
    if (this.conductor !== null) {
      throw new Error("movement capture already running")
    }
    const score = new ScoreRecorder({ filepath })
    const sinks: MovementSink[] = []
    if (this.options.wekinator !== undefined) {
      sinks.push(
        new WekinatorSink({
          ...this.options.wekinator,
          onError: this.options.onError,
        }),
      )
    }
    sinks.push(score)
    if (this.options.extraSinks !== undefined) {
      sinks.push(...this.options.extraSinks)
    }
    const conductor = new Conductor({
      source: this.options.createSource(),
      sinks,
      fps: this.options.fps,
      onError: this.options.onError,
    })
    try {
      await conductor.start()
    } catch (error) {
      // The contract: rejection means nothing was written.
      await fs.rm(filepath, { force: true })
      await fs.rm(summaryPathFor(filepath), { force: true })
      throw error
    }
    this.conductor = conductor
    this.score = score
  }

  /**
   * Resolves only once the JSONL and its summary sidecar are finalized.
   * The conductor is released only AFTER a successful stop — a failed
   * finalize (full disk) leaves the take reachable for a retry instead of
   * unrecoverable (B4a, review 2026-08-16).
   */
  async stop(): Promise<void> {
    const conductor = this.conductor
    if (conductor === null) throw new Error("movement capture not running")
    await conductor.stop()
    this.conductor = null
  }

  isCapturing(): Promise<boolean> {
    return Promise.resolve(this.conductor?.isRunning() ?? false)
  }

  /** The last finalized take's summary, if a take has completed. */
  lastSummary(): ScoreSummary | null {
    return this.score?.summary() ?? null
  }
}
