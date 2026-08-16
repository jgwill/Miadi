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
 * says goes unheard. Stopping reverses the order and finalizes the score
 * last.
 */

import type { MovementFrame } from "./frame.js"
import type { MovementSink } from "./sink.js"
import type { MovementSource } from "./source.js"

export interface ConductorOptions {
  source: MovementSource
  sinks: MovementSink[]
  /** Beats per second. Omitted = pass-through. */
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
  private running = false

  constructor(options: ConductorOptions) {
    this.source = options.source
    this.sinks = options.sinks
    this.fps = options.fps
    this.onError = options.onError
  }

  isRunning(): boolean {
    return this.running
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

  async start(): Promise<void> {
    if (this.running) throw new Error("Conductor already running")
    for (const sink of this.sinks) await sink.open()
    try {
      await this.source.start(
        (frame) => {
          if (this.fps !== undefined) this.latest = frame
          else this.conduct(frame)
        },
        (error) => this.onError?.(error),
      )
    } catch (error) {
      // The performance never began — release the listeners that opened.
      for (const sink of [...this.sinks].reverse()) {
        await sink.close().catch(() => {})
      }
      throw error
    }
    if (this.fps !== undefined) {
      this.beat = setInterval(() => {
        if (this.latest !== null) this.conduct(this.latest)
      }, 1000 / this.fps)
    }
    this.running = true
  }

  async stop(): Promise<void> {
    if (!this.running) return
    this.running = false
    if (this.beat !== null) {
      clearInterval(this.beat)
      this.beat = null
    }
    await this.source.stop()
    for (const sink of [...this.sinks].reverse()) await sink.close()
  }
}
