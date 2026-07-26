/**
 * The slice of abcjs this package actually touches.
 *
 * The prototype's `types/abcjs.d.ts` declared `renderAbc(...): any` and a
 * `synth.CreateSynth` whose every method was `any`. These are the same members,
 * modelled precisely enough that `strict` catches a typo and loose enough that a
 * test fake or a CDN global satisfies them.
 */

/** What `renderAbc` hands back per tune. Members are optional: they differ across abcjs 6.x. */
export interface AbcjsVisualObj {
  /** Parse warnings, absent (not empty) when the tune is clean. */
  warnings?: string[]
  /** Total seconds — the property the prototype read. Gone in abcjs 6.6; kept as a fallback. */
  endsAt?: number
  /** abcjs 6 timing API. `bpm` of `0` means "use the tune's own `Q:`". */
  setTiming?: (bpm?: number, measuresOfDelay?: number) => void
  getTotalTime?: () => number | undefined
  getTotalBeats?: () => number | undefined
}

export interface AbcjsSynthOptions {
  soundFontUrl?: string
  program?: number
  qpm?: number
  [key: string]: unknown
}

export interface AbcjsSynthInitParams {
  visualObj: unknown
  options: AbcjsSynthOptions
}

export interface AbcjsSynthInstance {
  init: (params: AbcjsSynthInitParams) => Promise<unknown> | unknown
  prime: () => Promise<unknown> | unknown
  start: () => Promise<unknown> | unknown
  stop?: () => void
  /** Seconds, populated by `init()`. */
  duration?: number
  /** Present on the `SynthController` shape; the prototype stopped it defensively. */
  midiBuffer?: { stop?: () => void }
}

export interface AbcjsSynthNamespace {
  CreateSynth: new () => AbcjsSynthInstance
  /** Never existed in abcjs 6.6 — the prototype called it behind a guard, and so do we. */
  stopAll?: () => void
  getMidiFile?: (abc: string, options?: Record<string, unknown>) => unknown
  [key: string]: unknown
}

export interface AbcjsModule {
  renderAbc: (
    target: HTMLElement | string,
    abc: string,
    options?: Record<string, unknown>,
  ) => AbcjsVisualObj[]
  synth?: AbcjsSynthNamespace
  [key: string]: unknown
}
