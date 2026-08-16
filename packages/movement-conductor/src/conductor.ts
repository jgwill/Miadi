/**
 * The conductor — one source, many listeners, a steady tempo.
 *
 * The phone's sensors are sections of an orchestra: each reports at its own
 * cadence. The conductor holds the latest complete frame and, at each beat of
 * the chosen tempo, gives it to every sink at once — the machine-listener,
 * the score, the room. With no tempo set, every source frame is conducted as
 * it arrives (pass-through: replay and wire sources carry their own timing).
 *
 * Starting is one act: sinks open first, then the source — nothing a source
 * says goes unheard; a failure part-way releases everything already opened,
 * including the source. Stopping reverses the order, finalizes the score
 * last, and closes EVERY sink even when one refuses — a full disk on the
 * score must not leak the Wekinator's UDP handle (B3, review 2026-08-16).
 */

import type { MovementFrame } from "./frame.js"
import type { MovementSink } from "./sink.js"
import type { MovementSource } from "./source.js"

export interface ConductorOptions {
  source: MovementSource
  sinks: MovementSink[]
  /** Beats per second — finite and positive. Omitted = pass-through. */
  fps?: number
  onError?: (error: Error) => void
}

export class Conductor {
  private readonly source: MovementSource
  private readonly sinks: MovementSink[]
  private readonly fps?: number
  private readonly onError?: (error: Error) => void
  private latest: MovementFrame | null = null
  private beat: NodeJS.Timeout | null = null
  private phase: "idle" | "starting" | "running" = "idle"

  constructor(options: ConductorOptions) {
    // A 0/NaN tempo becomes a ~1 kHz beat under setInterval's clamping — a
    // corrupted corpus produced by a plausible typo (B10). Refuse it here,
    // where every published caller passes through.
    if (
      options.fps !== undefined &&
      (!Number.isFinite(options.fps) || options.fps <= 0)
    ) {
      throw new Error(`fps must be a finite positive number, got ${options.fps}`)
    }
    this.source = options.source
    this.sinks = options.sinks
    this.fps = options.fps
    this.onError = options.onError
  }

  isRunning(): boolean {
    return this.phase === "running"
  }

  private conduct(frame: MovementFrame): void {
    for (const sink of this.sinks) {
      try {
        sink.hear(frame)
      } catch (error) {
        this.onError?.(error as Error)
      }
    }
  }

  private async closeAll(sinks: readonly MovementSink[]): Promise<unknown[]> {
    const failures: unknown[] = []
    for (const sink of [...sinks].reverse()) {
      try {
        await sink.close()
      } catch (error) {
        failures.push(error)
      }
    }
    return failures
  }

  async start(): Promise<void> {
    if (this.phase !== "idle") throw new Error(`Conductor is ${this.phase}`)
    this.phase = "starting"
    const opened: MovementSink[] = []
    try {
      for (const sink of this.sinks) {
        await sink.open()
        opened.push(sink)
      }
      await this.source.start(
        (frame) => {
          if (this.fps !== undefined) this.latest = frame
          else this.conduct(frame)
        },
        (error) => this.onError?.(error),
      )
    } catch (error) {
      // The performance never began — release the source and every listener
      // that opened, so nothing (fd, UDP handle, sensor grip) leaks.
      await this.source.stop().catch(() => {})
      await this.closeAll(opened)
      this.phase = "idle"
      throw error
    }
    if (this.fps !== undefined) {
      this.beat = setInterval(() => {
        if (this.latest !== null) this.conduct(this.latest)
      }, 1000 / this.fps)
    }
    this.phase = "running"
  }

  async stop(): Promise<void> {
    if (this.phase === "starting") {
      // A silent no-op here would leave start() to finish and run forever.
      throw new Error("Conductor is starting; await start() before stop()")
    }
    if (this.phase !== "running") return
    this.phase = "idle"
    if (this.beat !== null) {
      clearInterval(this.beat)
      this.beat = null
    }
    const failures: unknown[] = []
    try {
      await this.source.stop()
    } catch (error) {
      failures.push(error)
    }
    failures.push(...(await this.closeAll(this.sinks)))
    if (failures.length === 1) throw failures[0]
    if (failures.length > 1) {
      throw new AggregateError(failures, "Conductor.stop completed with failures")
    }
  }
}
