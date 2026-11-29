/**
 * The mapping: what a reading does to the music. It is data, so the musical agent
 * that owns it can read it, explain it and replace it between two frames, while the
 * per-frame decision stays a few comparisons.
 */

import type { Reading, Tier } from "./types.js"

export type ActionKind = "strike" | "sustain" | "open-section" | "register-shift" | "tempo" | (string & {})

/** Fires when a named output crosses `above` upward; with `hold`, releases when it falls under `release`. */
export interface OutputRule {
  output: string
  above: number
  /** Hysteresis: the level the output must fall under before it can fire again. Default `above`. */
  release?: number
  hold?: boolean
  action: ActionKind
  params?: Readonly<Record<string, unknown>>
}

/** Fires when a provider's label becomes this one. */
export interface LabelRule {
  label: string
  minConfidence?: number
  action: ActionKind
  params?: Readonly<Record<string, unknown>>
}

export type Rule = OutputRule | LabelRule

export interface Mapping {
  /** Who wrote this version: an agent's name, or the person's. */
  owner: string
  rules: readonly Rule[]
  /** Free words: why this mapping, for this section or phrase. */
  note?: string
}

export interface MusicalAction {
  kind: ActionKind
  phase: "once" | "start" | "release"
  params: Readonly<Record<string, unknown>>
  /** Index of the rule in the mapping version that fired. */
  rule: number
  mappingVersion: number
  tier: Tier
  reading: Reading
  /** From the frame the reading was made from to the action, in milliseconds. */
  latencyMs: number
}

const isOutputRule = (r: Rule): r is OutputRule => (r as OutputRule).output !== undefined

export class MappingEngine {
  private mapping: Mapping
  private version = 0
  private readonly history: { version: number; owner: string; note?: string }[] = []
  private readonly active = new Set<number>()
  private readonly lastLabel = new Map<string, string>()

  constructor(mapping: Mapping) {
    this.mapping = mapping
    this.history.push({ version: 0, owner: mapping.owner, note: mapping.note })
  }

  current(): { version: number; mapping: Mapping } {
    return { version: this.version, mapping: this.mapping }
  }

  /** Every version and who wrote it, oldest first. */
  versions(): readonly { version: number; owner: string; note?: string }[] {
    return this.history
  }

  /** Replace the mapping. Held sustains are released by the next reading that falls, not here. */
  replace(mapping: Mapping): number {
    this.mapping = mapping
    this.version += 1
    this.active.clear()
    this.history.push({ version: this.version, owner: mapping.owner, note: mapping.note })
    return this.version
  }

  apply(reading: Reading, now: Date): MusicalAction[] {
    const out: MusicalAction[] = []
    const latencyMs = now.getTime() - reading.frameAt.getTime()
    const make = (rule: Rule, i: number, phase: MusicalAction["phase"]): MusicalAction => ({
      kind: rule.action,
      phase,
      params: rule.params ?? {},
      rule: i,
      mappingVersion: this.version,
      tier: reading.tier,
      reading,
      latencyMs,
    })
    const previousLabel = this.lastLabel.get(reading.provider)
    this.mapping.rules.forEach((rule, i) => {
      if (isOutputRule(rule)) {
        const v = reading.outputs?.[rule.output]
        if (v === undefined) return
        const on = this.active.has(i)
        if (!on && v > rule.above) {
          this.active.add(i)
          out.push(make(rule, i, rule.hold ? "start" : "once"))
        } else if (on && v < (rule.release ?? rule.above)) {
          this.active.delete(i)
          if (rule.hold) out.push(make(rule, i, "release"))
        }
      } else if (reading.label === rule.label && previousLabel !== rule.label) {
        if (rule.minConfidence !== undefined && (reading.confidence ?? 0) < rule.minConfidence) return
        out.push(make(rule, i, "once"))
      }
    })
    if (reading.label !== undefined) this.lastLabel.set(reading.provider, reading.label)
    return out
  }
}
