/**
 * The slice of abcjs this package actually touches.
 *
 * The prototype's `types/abcjs.d.ts` declared `renderAbc(...): any` and a
 * `synth.CreateSynth` whose every method was `any`. These are the same members,
 * modelled precisely enough that `strict` catches a typo and loose enough that a
 * test fake or a CDN global satisfies them.
 *
 * These are *structural* shapes, deliberately all-optional, because a build
 * reached through `strategy:'cdn'` may be older than the one on npm. When you
 * want abcjs's own exhaustive declarations, this package re-exports them:
 * `TuneObject`, `AbcElem` and `NoteTimingEvent` from `src/index.ts`.
 */

/** How far into the tune a `seek()` lands. Mirrors abcjs's `ProgressUnit`. */
export type AbcjsProgressUnit = 'seconds' | 'beats' | 'percent'

/** One entry of `TimingCallbacks.noteTimings` — what a cursor is drawn from. */
export interface AbcjsNoteTimingEvent {
  milliseconds: number
  millisecondsPerMeasure?: number
  type?: string
  /** The engraved nodes for this moment. `elements[0][0]` is the `<g class="abcjs-note …">`. */
  elements?: Element[][]
  startChar?: number
  endChar?: number
  top?: number
  left?: number
  height?: number
  width?: number
  measureNumber?: number
  line?: number
  [key: string]: unknown
}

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
  getBpm?: (tempo?: unknown) => number
  /** The beat of the meter as a part of a whole note: 3/8 in 6/8, 1/2 in 2/2. */
  getBeatLength?: () => number
  /** The tune as abcjs plays it: one track per part, then the chords, then the drum. */
  setUpAudio?: (options?: Record<string, unknown>) => { tracks?: Array<Array<{ cmd?: string }>> }
  /** Populated by `setTiming` — the material a cursor is driven from. */
  noteTimings?: AbcjsNoteTimingEvent[]
  metaText?: { title?: string; composer?: string; tempo?: unknown; [key: string]: unknown }
  visualTranspose?: number
  [key: string]: unknown
}

/** The five arguments abcjs really passes a `clickListener`, given a name each. */
export interface AbcClickEvent {
  /** abcjs's `AbcElem` for what was clicked. */
  element: unknown
  tuneNumber: number
  classes: string
  analysis: unknown
  drag: unknown
  /** Char offsets into the source ABC — what makes click-to-edit possible. */
  startChar?: number
  endChar?: number
}

/** abcjs's `AnimationOptions`, narrowed to what this package sets. */
export interface AbcjsTimingOptions {
  qpm?: number
  beatSubdivisions?: number
  extraMeasuresAtBeginning?: number
  lineEndAnticipation?: number
  beatCallback?: (
    beatNumber: number,
    totalBeats: number,
    totalTime: number,
    position?: unknown,
    debugInfo?: unknown,
  ) => void
  eventCallback?: (event: AbcjsNoteTimingEvent | null) => void
  lineEndCallback?: (...args: unknown[]) => void
}

/** abcjs's `TimingCallbacks` instance — the cursor driver. */
export interface AbcjsTimingCallbacks {
  start: (position?: number, units?: AbcjsProgressUnit) => void
  pause: () => void
  reset: () => void
  stop: () => void
  setProgress: (position: number, units?: AbcjsProgressUnit) => void
  currentMillisecond: () => number
  noteTimings?: AbcjsNoteTimingEvent[]
  replaceTarget?: (visualObj: AbcjsVisualObj) => void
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
  /** abcjs's `MidiBuffer` already has all three; the player maps straight onto them. */
  pause?: () => number | void
  resume?: () => void
  seek?: (position: number, units?: AbcjsProgressUnit) => void
  /** Seconds, populated by `init()`. */
  duration?: number
  /**
   * The `AudioBufferSourceNode`s abcjs wires straight to `context.destination`.
   * Rerouting them through a `GainNode` is the only place a master volume can
   * live: abcjs 6.6 has no `setVolume`, and `soundFontVolumeMultiplier` is baked
   * into the rendered buffer at `prime()` and cannot move while a tune plays.
   */
  directSource?: unknown[]
  /** Present on the `SynthController` shape; the prototype stopped it defensively. */
  midiBuffer?: { stop?: () => void }
}

export interface AbcjsSynthNamespace {
  CreateSynth: new () => AbcjsSynthInstance
  /** Never existed in abcjs 6.6 — the prototype called it behind a guard, and so do we. */
  stopAll?: () => void
  /** Takes the text, or one tune `parseOnly` returned. */
  getMidiFile?: (source: string | AbcjsVisualObj, options?: Record<string, unknown>) => unknown
  /** Each part of a tune in the order it is played, repeats written out, with every change of tempo. */
  sequence?: (tune: AbcjsVisualObj, options: Record<string, unknown>) => Array<Array<{ el_type?: string; qpm?: number }>>
  [key: string]: unknown
}

export interface AbcjsModule {
  renderAbc: (
    target: HTMLElement | HTMLElement[] | string,
    abc: string,
    options?: Record<string, unknown>,
  ) => AbcjsVisualObj[]
  /** abcjs >= 6.1. Absent on older CDN builds, so every read is guarded. */
  numberOfTunes?: (abc: string) => number
  /** Parse every tune and draw nothing. Needs no DOM. */
  parseOnly?: (abc: string, options?: Record<string, unknown>) => AbcjsVisualObj[]
  /** abcjs >= 6.0. The cursor driver; absent on some minimal builds. */
  TimingCallbacks?: new (
    visualObj: AbcjsVisualObj,
    options?: AbcjsTimingOptions,
  ) => AbcjsTimingCallbacks
  synth?: AbcjsSynthNamespace
  [key: string]: unknown
}
