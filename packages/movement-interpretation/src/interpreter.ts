/**
 * Three tiers over one stream of frames.
 *
 *   reflex       every new frame, in milliseconds: a conductor's beat, a strike
 *   phrase       a window of seconds, every few hundred milliseconds: a gesture, a section
 *   composition  a window of up to a minute, every few seconds: a complex reading, often an agent
 *
 * Scheduling follows the frames' own clock, so a replayed score is interpreted the same
 * way as the live one. Latency follows the wall clock (`now`), so it is measured, not
 * assumed. An answer that comes back after its tier's budget is still delivered, marked
 * late and counted: the person decides what a late reading is worth.
 */

import { FrameWindow } from "./window.js"
import { MappingEngine, type Mapping, type MusicalAction } from "./mapping.js"
import type { FrameLike, Provider, Reading, Tier } from "./types.js"

export const DEFAULT_BUDGET_MS: Readonly<Record<Tier, number>> = {
  reflex: 50,
  phrase: 2000,
  composition: 60000,
}

export interface WindowedTier<Input> {
  provider: Provider<Input>
  /** How far back the window reaches. */
  windowMs: number
  /** How often, in frame time, the tier reads its window. */
  everyMs: number
  /** What the provider is given: the series (default) or per-channel statistics. */
  input?: "series" | "features"
}

export interface LiveInterpretationOptions {
  mapping: Mapping
  reflex?: Provider<readonly number[]>
  phrase?: WindowedTier<any>
  composition?: WindowedTier<any>
  onAction: (action: MusicalAction & { late: boolean }) => void
  onReading?: (reading: Reading & { late: boolean }) => void
  onError?: (error: Error, tier: Tier) => void
  budgetMs?: Partial<Record<Tier, number>>
  now?: () => Date
}

export interface TierStats {
  readings: number
  actions: number
  late: number
  errors: number
  inFlight: number
  /** Latencies of every reading, frame to action or reading, in milliseconds. */
  latenciesMs: number[]
}

function emptyStats(): TierStats {
  return { readings: 0, actions: 0, late: 0, errors: 0, inFlight: 0, latenciesMs: [] }
}

export class LiveInterpretation {
  readonly engine: MappingEngine
  private readonly options: LiveInterpretationOptions
  private readonly now: () => Date
  private readonly budget: Record<Tier, number>
  private readonly windows: Partial<Record<"phrase" | "composition", FrameWindow>> = {}
  private readonly lastRead: Partial<Record<"phrase" | "composition", number>> = {}
  private readonly statsByTier: Record<Tier, TierStats> = {
    reflex: emptyStats(),
    phrase: emptyStats(),
    composition: emptyStats(),
  }
  private previous: readonly number[] | null = null
  private pending: Promise<void>[] = []

  constructor(options: LiveInterpretationOptions) {
    this.options = options
    this.engine = new MappingEngine(options.mapping)
    this.now = options.now ?? (() => new Date())
    this.budget = { ...DEFAULT_BUDGET_MS, ...options.budgetMs }
    if (options.phrase) this.windows.phrase = new FrameWindow(options.phrase.windowMs)
    if (options.composition) this.windows.composition = new FrameWindow(options.composition.windowMs)
  }

  stats(): Readonly<Record<Tier, TierStats>> {
    return this.statsByTier
  }

  /** Resolves when every answer already asked for has come back. */
  async settled(): Promise<void> {
    while (this.pending.length > 0) await Promise.all(this.pending.splice(0))
  }

  /** Hear one frame. Held values are dropped before any tier sees them. */
  hear(frame: FrameLike): void {
    if (this.previous !== null && sameValues(frame.values, this.previous)) return
    this.previous = frame.values
    if (this.options.reflex) this.ask("reflex", this.options.reflex, frame.values, frame.at)
    for (const tier of ["phrase", "composition"] as const) {
      const spec = this.options[tier]
      const window = this.windows[tier]
      if (!spec || !window) continue
      window.push(frame)
      const t = frame.at.getTime()
      const last = this.lastRead[tier]
      if (last === undefined) {
        this.lastRead[tier] = t
        continue
      }
      if (t - last < spec.everyMs) continue
      this.lastRead[tier] = t
      const input = spec.input === "features" ? window.features() : window.series()
      this.ask(tier, spec.provider, input, frame.at)
    }
  }

  private ask<I>(tier: Tier, provider: Provider<I>, input: I, frameAt: Date): void {
    const stats = this.statsByTier[tier]
    let answer: Reading | null | Promise<Reading | null>
    try {
      answer = provider.read(input, frameAt)
    } catch (error) {
      stats.errors += 1
      this.options.onError?.(error as Error, tier)
      return
    }
    if (answer instanceof Promise) {
      stats.inFlight += 1
      const p = answer
        .then((reading) => this.deliver(tier, reading))
        .catch((error: unknown) => {
          stats.errors += 1
          this.options.onError?.(error as Error, tier)
        })
        .finally(() => {
          stats.inFlight -= 1
        })
      this.pending.push(p)
    } else {
      this.deliver(tier, answer)
    }
  }

  private deliver(tier: Tier, reading: Reading | null): void {
    if (reading === null) return
    const stats = this.statsByTier[tier]
    const now = this.now()
    const latency = now.getTime() - reading.frameAt.getTime()
    const late = latency > this.budget[tier]
    stats.readings += 1
    stats.latenciesMs.push(latency)
    if (late) stats.late += 1
    const r = { ...reading, tier }
    this.options.onReading?.({ ...r, late })
    for (const action of this.engine.apply(r, now)) {
      stats.actions += 1
      this.options.onAction({ ...action, late })
    }
  }
}

function sameValues(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false
  return true
}
