/**
 * The recent past of the movement, held values dropped. A window gives a provider
 * either the raw series (for DTW) or per-channel statistics (the live form of what
 * WekiInputHelper does before Wekinator: min, max, mean, standard deviation).
 */

import type { FrameLike } from "./types.js"

function same(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false
  return true
}

export class FrameWindow {
  /** How far back the window reaches, in milliseconds. */
  readonly spanMs: number
  private frames: FrameLike[] = []
  private heldCount = 0

  constructor(spanMs: number) {
    if (!(spanMs > 0)) throw new Error("a window spans a positive number of milliseconds")
    this.spanMs = spanMs
  }

  /** Adds a frame; returns false when it repeated its predecessor and was dropped. */
  push(frame: FrameLike): boolean {
    const last = this.frames[this.frames.length - 1]
    if (last !== undefined && same(last.values, frame.values)) {
      this.heldCount += 1
      return false
    }
    this.frames.push(frame)
    const from = frame.at.getTime() - this.spanMs
    while (this.frames.length > 0 && this.frames[0].at.getTime() < from) this.frames.shift()
    return true
  }

  held(): number {
    return this.heldCount
  }

  size(): number {
    return this.frames.length
  }

  newest(): FrameLike | undefined {
    return this.frames[this.frames.length - 1]
  }

  series(): number[][] {
    return this.frames.map((f) => [...f.values])
  }

  /** Per channel: min, max, mean, standard deviation, concatenated channel after channel. */
  features(): number[] {
    if (this.frames.length === 0) return []
    const width = this.frames[0].values.length
    const out: number[] = []
    for (let c = 0; c < width; c += 1) {
      let min = Number.POSITIVE_INFINITY
      let max = Number.NEGATIVE_INFINITY
      let sum = 0
      for (const f of this.frames) {
        const v = f.values[c]
        if (v < min) min = v
        if (v > max) max = v
        sum += v
      }
      const mean = sum / this.frames.length
      let sq = 0
      for (const f of this.frames) sq += (f.values[c] - mean) ** 2
      out.push(min, max, mean, Math.sqrt(sq / this.frames.length))
    }
    return out
  }

  clear(): void {
    this.frames = []
  }
}
