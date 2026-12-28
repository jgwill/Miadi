import { clampTempo, instrumentMidiProgram } from '@miadi/orpheus-core'

import { getWindow, runWithDom } from './env.js'
import { Ava8AbcjsError, toError } from './errors.js'
import { clampVolume, MasterGain } from './gain.js'
import { loadAbcjs, loadedAbcjsModules, type AbcjsSource } from './loader.js'
import type {
  AbcjsModule,
  AbcjsNoteTimingEvent,
  AbcjsProgressUnit,
  AbcjsSynthInstance,
  AbcjsTimingCallbacks,
  AbcjsVisualObj,
} from './types.js'
import { startQpm, tuneQpm } from './tempo.js'

/** The soundfont the prototype hard-coded in `echo-composer.tsx:215`. */
export const defaultSoundFontUrl = 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/'

export interface PlayerOptions {
  /** Resolved through core's `instrumentMidiProgram` — `sine` -> 10, `triangle` -> 73, ... */
  instrumentId?: string
  /** Explicit GM program, wins over `instrumentId`. */
  program?: number
  /** Beats per minute. When absent, the tune's own `Q:` header is used. */
  tempo?: number
  soundFontUrl?: string
  source?: AbcjsSource
  onEnded?: () => void
  /**
   * When supplied, a failing `play()` reports here and the returned promise
   * resolves. When absent, `play()` rejects instead — so an error is never lost
   * and never doubled.
   */
  onError?: (err: Error) => void
  /**
   * Reuse an already-engraved tune so cursor callbacks address the **visible**
   * svg.
   *
   * Without it `createPlayer` parses the ABC a second time into `renderAbc('*')`
   * — a throwaway target — and the `elements` on every timing event belong to
   * that detached parse. They are real nodes with real classes and they are not
   * on the page, so highlighting them paints nothing. Hand back the `visualObj`
   * from `renderScore` and the cursor lands on the score the reader is looking
   * at.
   */
  visualObj?: AbcjsVisualObj
  /** Fires per note. abcjs calls it with `null` once the tune is over. */
  onEvent?: (event: AbcjsNoteTimingEvent | null) => void
  onBeat?: (beat: number, totalBeats: number, totalTime: number) => void
  /** How many callbacks per beat `onBeat` wants. Default abcjs's `1`. */
  beatSubdivisions?: number
  /** 0..1, applied via the synth's gain. */
  volume?: number
}

export interface Ava8Player {
  play(): Promise<void>
  stop(): void
  destroy(): void
  setTempo(bpm: number): void
  readonly isPlaying: boolean
  readonly durationSeconds: number
  /** Milliseconds into the tune. Driven by abcjs's timing when a cursor is running. */
  readonly currentMs: number
  /** The current level, 0..1. */
  readonly volume: number
  setVolume(v: number): void
  seek(position: number, units?: AbcjsProgressUnit): void
  pause(): void
  resume(): void
}

function reportTeardown(what: string, err: unknown): void {
  // The prototype logged each teardown failure; keeping that keeps the residue readable.
  console.error(`[orpheus-abcjs] ${what} failed during teardown:`, err)
}

function callStopAll(abcjs: AbcjsModule | undefined, label: string): void {
  try {
    const namespace = abcjs?.synth
    const stopAll = namespace?.stopAll
    if (typeof stopAll === 'function') stopAll.call(namespace)
  } catch (err) {
    reportTeardown(label, err)
  }
}

function resolveProgram(opts: PlayerOptions): number {
  if (typeof opts.program === 'number') return opts.program
  return instrumentMidiProgram(opts.instrumentId ?? '')
}

function resolveQpm(visualObj: AbcjsVisualObj | null, abc: string, opts: PlayerOptions): number | undefined {
  if (typeof opts.tempo === 'number') return clampTempo(opts.tempo)
  // With no `Q:` in 6/8, abcjs's synth plays at 180 and its cursor runs at 120. Given the tempo, they stay together.
  return visualObj ? startQpm(visualObj, abc) : tuneQpm(visualObj, abc)
}

/**
 * Seconds a tune takes.
 *
 * The prototype read `visualObj.endsAt`, which abcjs 6.6 no longer defines — the
 * end timer it scheduled from that value would have fired instantly. abcjs 6's
 * real API is `setTiming(bpm, measuresOfDelay)` then `getTotalTime()`, with
 * `bpm: 0` meaning "the tune's own tempo". `endsAt` stays as a fallback for
 * older builds reached through `strategy:'cdn'`.
 */
function tuneDuration(visualObj: AbcjsVisualObj | null, qpm: number | undefined): number {
  if (!visualObj) return 0
  if (typeof visualObj.setTiming === 'function' && typeof visualObj.getTotalTime === 'function') {
    try {
      visualObj.setTiming(qpm ?? 0, 0)
      const total = visualObj.getTotalTime()
      if (typeof total === 'number' && Number.isFinite(total) && total > 0) return total
    } catch (err) {
      reportTeardown('visualObj.setTiming', err)
    }
  }
  if (typeof visualObj.endsAt === 'number' && visualObj.endsAt > 0) return visualObj.endsAt
  return 0
}

/**
 * Where the playhead is when abcjs is not telling us.
 *
 * `TimingCallbacks.currentMillisecond()` is the truth whenever a cursor is
 * running. Without one — no `onEvent`, no `onBeat`, or a build with no
 * `TimingCallbacks` — this wall clock answers instead, so `currentMs` never
 * silently returns zero for a tune that is halfway through.
 */
class Playhead {
  private offsetMs = 0
  private startedAt: number | null = null

  start(): void {
    this.offsetMs = 0
    this.startedAt = Date.now()
  }

  pause(): void {
    if (this.startedAt === null) return
    this.offsetMs += Date.now() - this.startedAt
    this.startedAt = null
  }

  resume(): void {
    if (this.startedAt === null) this.startedAt = Date.now()
  }

  seek(ms: number, playing: boolean): void {
    this.offsetMs = Math.max(0, ms)
    this.startedAt = playing ? Date.now() : null
  }

  reset(): void {
    this.offsetMs = 0
    this.startedAt = null
  }

  get elapsedMs(): number {
    if (this.startedAt === null) return this.offsetMs
    return this.offsetMs + (Date.now() - this.startedAt)
  }
}

const activePlayers = new Set<Ava8PlayerImpl>()

class Ava8PlayerImpl implements Ava8Player {
  private synth: AbcjsSynthInstance | null = null
  private timing: AbcjsTimingCallbacks | null = null
  private endTimer: ReturnType<typeof setTimeout> | null = null
  private playing = false
  private paused = false
  private destroyed = false
  private duration: number
  private qpm: number | undefined
  private readonly gain = new MasterGain()
  private readonly playhead = new Playhead()
  private volumeWanted = false
  private warnedAboutVolume = false

  constructor(
    private readonly abcjs: AbcjsModule,
    private readonly visualObj: AbcjsVisualObj | null,
    private readonly opts: PlayerOptions,
    abc: string,
  ) {
    this.qpm = resolveQpm(visualObj, abc, opts)
    this.duration = tuneDuration(visualObj, this.qpm)
    if (typeof opts.volume === 'number') {
      this.volumeWanted = true
      this.gain.setLevel(opts.volume)
    }
  }

  get isPlaying(): boolean {
    return this.playing
  }

  get durationSeconds(): number {
    return this.duration
  }

  get volume(): number {
    return this.gain.level
  }

  get currentMs(): number {
    const timing = this.timing
    if (timing && typeof timing.currentMillisecond === 'function') {
      try {
        const ms = timing.currentMillisecond()
        if (typeof ms === 'number' && Number.isFinite(ms)) return ms
      } catch (err) {
        reportTeardown('timing.currentMillisecond', err)
      }
    }
    return this.playhead.elapsedMs
  }

  setTempo(bpm: number): void {
    this.qpm = clampTempo(bpm)
    this.duration = tuneDuration(this.visualObj, this.qpm)
  }

  setVolume(v: number): void {
    this.volumeWanted = true
    this.gain.setLevel(v)
    if (this.playing) this.warnIfVolumeUnreachable()
  }

  async play(): Promise<void> {
    if (this.destroyed) {
      throw new Ava8AbcjsError('This player was destroyed; create a new one.')
    }

    // The prototype stopped any previous playback before starting — so do we.
    this.stop()

    const namespace = this.abcjs.synth
    let synth: AbcjsSynthInstance | null = null
    try {
      if (!namespace || typeof namespace.CreateSynth !== 'function') {
        throw new Ava8AbcjsError('This abcjs build has no `synth.CreateSynth`.')
      }

      synth = new namespace.CreateSynth()
      this.synth = synth

      const options: Record<string, unknown> = {
        soundFontUrl: this.opts.soundFontUrl ?? defaultSoundFontUrl,
        program: resolveProgram(this.opts),
      }
      if (this.qpm !== undefined) options['qpm'] = this.qpm

      await synth.init({ visualObj: this.visualObj, options })
      // `stop()` may have landed while the soundfont was downloading.
      if (this.synth !== synth) return

      await synth.prime()
      if (this.synth !== synth) return

      await synth.start()

      this.playing = true
      this.paused = false
      if (typeof synth.duration === 'number' && synth.duration > 0) {
        this.duration = synth.duration
      }
      this.gain.attach(synth.directSource)
      this.warnIfVolumeUnreachable()
      this.playhead.start()
      this.startTiming()
      this.scheduleEnd(this.duration * 1000)
    } catch (err) {
      if (this.synth === synth) this.synth = null
      this.playing = false
      this.clearEndTimer()
      const error = toError(err)
      if (this.opts.onError) {
        this.opts.onError(error)
        return
      }
      throw error
    }
  }

  /**
   * Defensive teardown, preserved from `echo-composer.tsx:93-120`.
   *
   * `synth.stop`, `synth.midiBuffer.stop` and `ABCJS.synth.stopAll` each sit in
   * their own `try`/`catch`: this is the residue of `f75b0e1 fix: properly stop
   * audio playback in Echo Composer`, and one of these throwing must never stop
   * the others from running. Collapsing them into one block would restore the
   * bug.
   */
  stop(): void {
    this.clearEndTimer()
    this.stopTiming()
    this.gain.detach()
    this.playhead.reset()
    this.paused = false

    const synth = this.synth
    this.synth = null

    if (synth) {
      try {
        if (typeof synth.stop === 'function') synth.stop()
      } catch (err) {
        reportTeardown('synth.stop', err)
      }

      try {
        const buffer = synth.midiBuffer
        if (buffer && typeof buffer.stop === 'function') buffer.stop()
      } catch (err) {
        reportTeardown('synth.midiBuffer.stop', err)
      }
    }

    callStopAll(this.abcjs, 'ABCJS.synth.stopAll')

    this.playing = false
  }

  /**
   * Hold the tune where it is.
   *
   * abcjs's `MidiBuffer` already has `pause`/`resume`/`seek` — this is a mapping,
   * not a reimplementation. The end timer is re-armed on `resume()` for the time
   * that is actually left, so a pause never shortens a tune.
   */
  pause(): void {
    if (!this.playing) return
    const synth = this.synth
    try {
      if (typeof synth?.pause === 'function') synth.pause()
    } catch (err) {
      reportTeardown('synth.pause', err)
    }
    try {
      this.timing?.pause()
    } catch (err) {
      reportTeardown('timing.pause', err)
    }
    this.clearEndTimer()
    this.playhead.pause()
    this.playing = false
    this.paused = true
  }

  resume(): void {
    if (!this.paused || this.destroyed) return
    const synth = this.synth
    try {
      if (typeof synth?.resume === 'function') synth.resume()
    } catch (err) {
      reportTeardown('synth.resume', err)
    }
    try {
      this.timing?.start()
    } catch (err) {
      reportTeardown('timing.start', err)
    }
    this.playhead.resume()
    this.paused = false
    this.playing = true
    this.scheduleEnd(this.duration * 1000 - this.playhead.elapsedMs)
  }

  seek(position: number, units: AbcjsProgressUnit = 'seconds'): void {
    const synth = this.synth
    try {
      if (typeof synth?.seek === 'function') synth.seek(position, units)
    } catch (err) {
      reportTeardown('synth.seek', err)
    }
    try {
      this.timing?.setProgress(position, units)
    } catch (err) {
      reportTeardown('timing.setProgress', err)
    }
    this.playhead.seek(this.toMilliseconds(position, units), this.playing)
    if (this.playing) this.scheduleEnd(this.duration * 1000 - this.playhead.elapsedMs)
  }

  destroy(): void {
    this.stop()
    this.destroyed = true
    activePlayers.delete(this)
  }

  private toMilliseconds(position: number, units: AbcjsProgressUnit): number {
    const totalMs = this.duration * 1000
    if (units === 'seconds') return position * 1000
    if (units === 'percent') return position * totalMs
    const beats = this.visualObj?.getTotalBeats?.()
    if (typeof beats === 'number' && beats > 0) return (position / beats) * totalMs
    return 0
  }

  /**
   * Start the cursor.
   *
   * Only built when there is something to drive it: a `visualObj` and at least
   * one callback. Building one unconditionally would spin a
   * `requestAnimationFrame` loop for every silent player on the page.
   */
  private startTiming(): void {
    const { onEvent, onBeat } = this.opts
    if (!onEvent && !onBeat) return
    const visualObj = this.visualObj
    const Timing = this.abcjs.TimingCallbacks
    if (!visualObj || typeof Timing !== 'function') return

    try {
      const timing = new Timing(visualObj, {
        ...(this.qpm !== undefined ? { qpm: this.qpm } : {}),
        ...(this.opts.beatSubdivisions !== undefined
          ? { beatSubdivisions: this.opts.beatSubdivisions }
          : {}),
        ...(onEvent ? { eventCallback: (event: AbcjsNoteTimingEvent | null) => onEvent(event) } : {}),
        ...(onBeat
          ? {
              beatCallback: (beat: number, totalBeats: number, totalTime: number) =>
                onBeat(beat, totalBeats, totalTime),
            }
          : {}),
      })
      this.timing = timing
      timing.start()
    } catch (err) {
      this.timing = null
      reportTeardown('new TimingCallbacks', err)
    }
  }

  private stopTiming(): void {
    const timing = this.timing
    this.timing = null
    if (!timing) return
    try {
      timing.stop()
    } catch (err) {
      reportTeardown('timing.stop', err)
    }
  }

  /**
   * A requested volume that cannot be reached must say so.
   *
   * abcjs wires its buffer sources straight to `context.destination`; without
   * that graph — bare node, a build with no `directSource` — there is nothing to
   * splice a gain node into, and a silent no-op would look exactly like working
   * code with the slider at the wrong end.
   */
  private warnIfVolumeUnreachable(): void {
    if (!this.volumeWanted || this.gain.isAttached || this.warnedAboutVolume) return
    this.warnedAboutVolume = true
    console.warn(
      `[orpheus-abcjs] volume ${this.gain.level} could not be applied: this abcjs build exposes no \`synth.directSource\` to route through a GainNode. Playback continues at full level.`,
    )
  }

  private scheduleEnd(ms: number): void {
    this.clearEndTimer()
    if (!(ms > 0)) return
    this.endTimer = setTimeout(() => {
      this.endTimer = null
      this.playing = false
      this.opts.onEnded?.()
    }, ms)
  }

  /**
   * The bug this port closes: the prototype scheduled
   * `setTimeout(visualObj.endsAt * 1000)` and never held the handle, so a
   * stop-then-replay left the first timer alive to flip `isPlaying` false in the
   * middle of the second tune.
   */
  private clearEndTimer(): void {
    if (this.endTimer !== null) {
      clearTimeout(this.endTimer)
      this.endTimer = null
    }
  }
}

/**
 * Build a player for one tune.
 *
 * abcjs needs the tune parsed before a synth can be initialised. Pass
 * `opts.visualObj` — the one `renderScore` returned — and that parse is reused,
 * which is the only way a cursor callback can address the engraved score. With
 * no `visualObj` the tune is parsed into the `'*'` target, the prototype's trick
 * for parsing without painting: audio is identical, cursor callbacks point at
 * nodes that are not on the page.
 */
export async function createPlayer(abc: string, opts: PlayerOptions = {}): Promise<Ava8Player> {
  const abcjs = await loadAbcjs(opts.source)
  let visualObj: AbcjsVisualObj | null = opts.visualObj ?? null
  if (!visualObj) {
    const parsed = await runWithDom(() => abcjs.renderAbc('*', abc))
    visualObj = Array.isArray(parsed) ? (parsed[0] ?? null) : null
  }
  const player = new Ava8PlayerImpl(abcjs, visualObj, opts, abc)
  activePlayers.add(player)
  return player
}

/** 0..1, the same clamp `setVolume` applies. Exported so a UI can show the value it will get. */
export { clampVolume }

/**
 * Silence everything this module started.
 *
 * Synchronous by contract, so it can only reach abcjs builds that are already
 * resolved — which is every build that could be making noise.
 */
export function stopAllAudio(): void {
  for (const player of [...activePlayers]) {
    try {
      player.stop()
    } catch (err) {
      reportTeardown('player.stop', err)
    }
  }

  for (const abcjs of loadedAbcjsModules()) {
    callStopAll(abcjs, 'ABCJS.synth.stopAll')
  }

  const win = getWindow()
  const global = (win as unknown as { ABCJS?: AbcjsModule } | null)?.ABCJS
  if (global) callStopAll(global, 'window.ABCJS.synth.stopAll')
}
