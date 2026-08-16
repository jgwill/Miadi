/**
 * A score performed again — the corpus as an instrument. Reads a JSONL score
 * (this package's or any Episode 083 capture) and emits its frames at the
 * original timing, at a rate multiple of it, or at a fixed tempo.
 */

import { promises as fs } from "node:fs"
import type { MovementFrame } from "./frame.js"
import type { MovementSource } from "./source.js"

interface ScoreLine {
  t?: number
  wall_time?: string
  sender?: { host: string; port: number }
  bytes?: number
  address?: string | null
  types?: string
  values?: unknown[]
}

export interface ScoreReplayOptions {
  filepath: string
  /** Playback speed multiplier over the recorded timing. Default 1. */
  rate?: number
  /** Ignore recorded timing; emit at this fixed frames-per-second instead. */
  fps?: number
  name?: string
}

export class ScoreReplaySource implements MovementSource {
  readonly name: string
  private readonly options: ScoreReplayOptions
  private timer: NodeJS.Timeout | null = null
  private stopped = false
  private done: (() => void) | null = null
  private readonly finishedPromise: Promise<void>
  /** Lines that could not be parsed or carried no numeric values. */
  skipped = 0

  constructor(options: ScoreReplayOptions) {
    this.options = options
    this.name = options.name ?? `replay:${options.filepath}`
    this.finishedPromise = new Promise((resolve) => (this.done = resolve))
  }

  /** Resolves once every frame has been emitted (or the replay was stopped). */
  finished(): Promise<void> {
    return this.finishedPromise
  }

  async start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void> {
    const raw = await fs.readFile(this.options.filepath, "utf8")
    const frames: { offset: number; frame: MovementFrame }[] = []
    let firstT: number | null = null
    for (const lineText of raw.split("\n")) {
      if (lineText.trim() === "") continue
      let line: ScoreLine
      try {
        line = JSON.parse(lineText) as ScoreLine
      } catch {
        this.skipped += 1
        continue
      }
      const values = line.values
      if (
        !Array.isArray(values) ||
        values.length === 0 ||
        !values.every((v) => typeof v === "number")
      ) {
        this.skipped += 1
        continue
      }
      const t = typeof line.t === "number" ? line.t : 0
      if (firstT === null) firstT = t
      frames.push({
        offset: t - firstT,
        frame: {
          values: values as number[],
          at: new Date(),
          sender: line.sender,
          bytes: line.bytes,
          address: line.address ?? undefined,
          types: line.types,
        },
      })
    }

    const rate = this.options.rate ?? 1
    const fps = this.options.fps
    let index = 0
    const emitNext = (): void => {
      if (this.stopped) return
      if (index >= frames.length) {
        this.timer = null
        this.done?.()
        return
      }
      const entry = frames[index]
      index += 1
      try {
        entry.frame.at = new Date()
        onFrame(entry.frame)
      } catch (error) {
        onError?.(error as Error)
      }
      if (index >= frames.length) {
        this.timer = null
        this.done?.()
        return
      }
      const delay =
        fps !== undefined
          ? 1000 / fps
          : Math.max(0, ((frames[index].offset - entry.offset) * 1000) / rate)
      this.timer = setTimeout(emitNext, delay)
    }
    emitNext()
  }

  stop(): Promise<void> {
    this.stopped = true
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.done?.()
    return Promise.resolve()
  }
}
