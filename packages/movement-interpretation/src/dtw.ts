/**
 * Dynamic time warping: a whole gesture recognised by its shape, whatever its speed.
 * The series-classification family of Wekinator and RapidLib, for the phrase tier.
 */

import type { GestureExample, Provider, Reading, Tier } from "./types.js"

/** The DTW distance between two series of equal-width vectors, normalised by path length. */
export function dtwDistance(
  a: readonly (readonly number[])[],
  b: readonly (readonly number[])[],
  band?: number,
): number {
  const n = a.length
  const m = b.length
  if (n === 0 || m === 0) return Number.POSITIVE_INFINITY
  const w = band === undefined ? Math.max(n, m) : Math.max(band, Math.abs(n - m))
  let prev = new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY)
  let curr = new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY)
  prev[0] = 0
  for (let i = 1; i <= n; i += 1) {
    curr.fill(Number.POSITIVE_INFINITY)
    const lo = Math.max(1, i - w)
    const hi = Math.min(m, i + w)
    for (let j = lo; j <= hi; j += 1) {
      const x = a[i - 1]
      const y = b[j - 1]
      if (x.length !== y.length) throw new Error(`vector width ${x.length} differs from ${y.length}`)
      let d = 0
      for (let c = 0; c < x.length; c += 1) d += (x[c] - y[c]) ** 2
      d = Math.sqrt(d)
      curr[j] = d + Math.min(prev[j], curr[j - 1], prev[j - 1])
    }
    ;[prev, curr] = [curr, prev]
  }
  return prev[m] / (n + m)
}

export interface DtwRecognizerOptions {
  name?: string
  /** Sakoe-Chiba band in frames; default unconstrained. */
  band?: number
  /** A distance above this is no gesture at all. Default: always answer the nearest. */
  rejectAbove?: number
  tier?: Tier
}

export class DtwRecognizer implements Provider<readonly (readonly number[])[]> {
  readonly name: string
  readonly tier: Tier
  private readonly options: DtwRecognizerOptions
  private templates: GestureExample[] = []

  constructor(options: DtwRecognizerOptions = {}) {
    this.options = options
    this.name = options.name ?? "dtw-recognizer"
    this.tier = options.tier ?? "phrase"
  }

  add(label: string, series: readonly (readonly number[])[]): void {
    this.templates.push({ label, series: series.map((v) => [...v]) })
  }

  size(): number {
    return this.templates.length
  }

  recognize(series: readonly (readonly number[])[]): { label: string; distance: number } | null {
    if (this.templates.length === 0) throw new Error("no templates: a gesture is learned by showing it")
    let best: { label: string; distance: number } | null = null
    for (const t of this.templates) {
      const d = dtwDistance(series, t.series, this.options.band)
      if (best === null || d < best.distance) best = { label: t.label, distance: d }
    }
    if (best !== null && this.options.rejectAbove !== undefined && best.distance > this.options.rejectAbove) {
      return null
    }
    return best
  }

  read(series: readonly (readonly number[])[], frameAt: Date): Reading | null {
    const r = this.recognize(series)
    if (r === null) return null
    const confidence =
      this.options.rejectAbove === undefined ? undefined : Math.max(0, 1 - r.distance / this.options.rejectAbove)
    return { provider: this.name, tier: this.tier, label: r.label, confidence, outputs: { distance: r.distance }, frameAt, at: new Date() }
  }
}
