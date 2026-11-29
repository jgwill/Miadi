/**
 * The seam for a model that answers elsewhere: Wekinator over OSC, a Python service,
 * TensorFlow.js in another process. The host feeds its answers in with `push()`; the
 * provider gives the newest one to the reflex tier. With `@miadi/movement-conductor`:
 *
 * ```ts
 * const wek = new OutputsProvider({ name: "wekinator", labels: ["strike", "sustain"] })
 * new WekinatorOutputListener({ onOutput: (o) => wek.push(o.values, o.at) })
 * const live = new LiveInterpretation({ mapping, reflex: wek, onAction })
 * ```
 *
 * An answer older than `maxAgeMs` against the frame is not given: a stale answer
 * striking a note is worse than silence.
 */

import type { Provider, Reading, Tier } from "./types.js"

export interface OutputsProviderOptions {
  name: string
  /** Names of the outputs in the model's order. Default out0, out1, ... */
  labels?: readonly string[]
  tier?: Tier
  /** Default 250 ms. */
  maxAgeMs?: number
}

export class OutputsProvider implements Provider<readonly number[]> {
  readonly name: string
  readonly tier: Tier
  private readonly options: OutputsProviderOptions
  private latest: { values: readonly number[]; at: Date } | null = null

  constructor(options: OutputsProviderOptions) {
    this.options = options
    this.name = options.name
    this.tier = options.tier ?? "reflex"
  }

  push(values: readonly number[], at: Date = new Date()): void {
    this.latest = { values: [...values], at }
  }

  read(_input: readonly number[], frameAt: Date): Reading | null {
    const latest = this.latest
    if (latest === null) return null
    if (Math.abs(latest.at.getTime() - frameAt.getTime()) > (this.options.maxAgeMs ?? 250)) return null
    const outputs: Record<string, number> = {}
    latest.values.forEach((v, i) => (outputs[this.options.labels?.[i] ?? `out${i}`] = v))
    return { provider: this.name, tier: this.tier, outputs, frameAt, at: latest.at }
  }
}
