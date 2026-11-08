/**
 * A score performed again — the corpus as an instrument. Reads a JSONL score
 * (this package's or any Episode 083 capture) and emits its frames at the
 * original timing, at a rate multiple of it, or at a fixed tempo.
 *
 * An instrument plays more than once: start() fully re-arms the source, so
 * the same score can be performed again by the same object (B9, review
 * 2026-08-16). Every emission is a fresh frame object — nothing downstream
 * ever sees a frame this source will touch again.
 *
 * Unlike the SummaryAccumulator, this source reads the whole score into
 * memory before performing — fine at corpus scale (an 18,001-packet score is
 * a few MB), stated here so the two claims never read as one.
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
  /** Playback speed multiplier over the recorded timing — finite, > 0. Default 1. */
  rate?: number
  /** Ignore recorded timing; emit at this fixed frames-per-second instead. */
  fps?: number
  name?: string
}

interface ParsedFrame {
  offset: number
  values: number[]
  sender?: { host: string; port: number }
  bytes?: number
  address?: string
  types?: string
}

export class ScoreReplaySource implements MovementSource {
  readonly name: string
  private readonly options: ScoreReplayOptions
  private timer: NodeJS.Timeout | null = null
  private stopped = false
  private done: (() => void) | null = null
  private finishedPromise: Promise<void> = Promise.resolve()
  /** Lines that could not be parsed or carried no numeric values. */
  skipped = 0

  constructor(options: ScoreReplayOptions) {
    for (const [key, value] of [
      ["rate", options.rate],
      ["fps", options.fps],
    ] as const) {
      if (value !== undefined && (!Number.isFinite(value) || value <= 0)) {
        throw new Error(`${key} must be a finite positive number, got ${value}`)
      }
    }
    this.options = options
    this.name = options.name ?? `replay:${options.filepath}`
  }

  /** Resolves once every frame has been emitted (or the replay was stopped). */
  finished(): Promise<void> {
    return this.finishedPromise
  }

  async start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void> {
    // Re-arm completely: the corpus is a rack of instruments, and an
    // instrument plays more than once.
    this.stopped = false
    this.skipped = 0
    this.finishedPromise = new Promise((resolve) => (this.done = resolve))

    const raw = await fs.readFile(this.options.filepath, "utf8")
    const frames: ParsedFrame[] = []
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
        values: values as number[],
        sender: line.sender,
        bytes: line.bytes,
        address: line.address ?? undefined,
        types: line.types,
      })
    }

    const rate = this.options.rate ?? 1
    const fps = this.options.fps
    let index = 0
    const finish = (): void => {
      this.timer = null
      this.done?.()
    }
    const emitNext = (): void => {
      this.timer = null
      if (this.stopped) return
      if (index >= frames.length) {
        finish()
        return
      }
      const entry = frames[index]
      index += 1
      try {
        onFrame({
          values: entry.values,
          at: new Date(),
          sender: entry.sender,
          bytes: entry.bytes,
          address: entry.address,
          types: entry.types,
        })
      } catch (error) {
        onError?.(error as Error)
      }
      // A sink may have stopped this source re-entrantly; scheduling past
      // that stop would hold a live timer nothing can clear.
      if (this.stopped) return
      if (index >= frames.length) {
        finish()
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
