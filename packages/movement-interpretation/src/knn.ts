/**
 * k-nearest-neighbour classification and regression, the small-data learners of
 * interactive machine learning (Wekinator's classifier family, RapidLib's kNN).
 * Training is keeping the examples; a person can add one and hear it at once.
 */

import type { Example, Provider, Reading, Tier } from "./types.js"

function distance2(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) {
    throw new Error(`input width ${a.length} differs from the examples' ${b.length}`)
  }
  let s = 0
  for (let i = 0; i < a.length; i += 1) {
    const d = a[i] - b[i]
    s += d * d
  }
  return s
}

function nearest<T>(examples: readonly Example<T>[], input: readonly number[], k: number): Example<T>[] {
  if (examples.length === 0) throw new Error("no examples: a model is trained by showing it some")
  return examples
    .map((e) => ({ e, d: distance2(input, e.input) }))
    .sort((x, y) => x.d - y.d)
    .slice(0, Math.max(1, Math.min(k, examples.length)))
    .map((x) => x.e)
}

export interface KnnOptions {
  name?: string
  /** Default 3. */
  k?: number
  tier?: Tier
}

export class KnnClassifier implements Provider<readonly number[]> {
  readonly name: string
  readonly tier: Tier
  private readonly k: number
  private examples: Example<string>[] = []

  constructor(options: KnnOptions = {}) {
    this.name = options.name ?? "knn-classifier"
    this.k = options.k ?? 3
    this.tier = options.tier ?? "reflex"
  }

  add(input: readonly number[], label: string): void {
    this.examples.push({ input: [...input], target: label })
  }

  train(examples: readonly Example<string>[]): void {
    this.examples = examples.map((e) => ({ input: [...e.input], target: e.target }))
  }

  size(): number {
    return this.examples.length
  }

  classify(input: readonly number[]): { label: string; confidence: number } {
    const votes = new Map<string, number>()
    const near = nearest(this.examples, input, this.k)
    for (const e of near) votes.set(e.target, (votes.get(e.target) ?? 0) + 1)
    // Ties go to the label of the nearest example, so the answer never depends on Map order.
    let best = near[0].target
    for (const [label, n] of votes) if (n > (votes.get(best) ?? 0)) best = label
    return { label: best, confidence: (votes.get(best) ?? 0) / near.length }
  }

  read(input: readonly number[], frameAt: Date): Reading {
    const { label, confidence } = this.classify(input)
    return { provider: this.name, tier: this.tier, label, confidence, frameAt, at: new Date() }
  }
}

export interface KnnRegressorOptions extends KnnOptions {
  /** Names of the outputs, in target order. Default out0, out1, ... */
  labels?: readonly string[]
}

export class KnnRegressor implements Provider<readonly number[]> {
  readonly name: string
  readonly tier: Tier
  private readonly k: number
  private readonly labels?: readonly string[]
  private examples: Example<readonly number[]>[] = []

  constructor(options: KnnRegressorOptions = {}) {
    this.name = options.name ?? "knn-regressor"
    this.k = options.k ?? 3
    this.tier = options.tier ?? "reflex"
    this.labels = options.labels
  }

  add(input: readonly number[], target: readonly number[]): void {
    this.examples.push({ input: [...input], target: [...target] })
  }

  size(): number {
    return this.examples.length
  }

  /** The mean of the k nearest targets. */
  predict(input: readonly number[]): number[] {
    const near = nearest(this.examples, input, this.k)
    const width = near[0].target.length
    const out = new Array<number>(width).fill(0)
    for (const e of near) for (let i = 0; i < width; i += 1) out[i] += e.target[i] / near.length
    return out
  }

  read(input: readonly number[], frameAt: Date): Reading {
    const values = this.predict(input)
    const outputs: Record<string, number> = {}
    values.forEach((v, i) => (outputs[this.labels?.[i] ?? `out${i}`] = v))
    return { provider: this.name, tier: this.tier, outputs, frameAt, at: new Date() }
  }
}
