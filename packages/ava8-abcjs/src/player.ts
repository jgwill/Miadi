import { clampTempo, instrumentMidiProgram, parseAbcHeaders } from '@miadi/ava8-core'

import { getWindow, runWithDom } from './env.js'
import { Ava8AbcjsError, toError } from './errors.js'
import { loadAbcjs, loadedAbcjsModules, type AbcjsSource } from './loader.js'
import type { AbcjsModule, AbcjsSynthInstance, AbcjsVisualObj } from './types.js'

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
}

export interface Ava8Player {
  play(): Promise<void>
  stop(): void
  destroy(): void
  setTempo(bpm: number): void
  readonly isPlaying: boolean
  readonly durationSeconds: number
}

function reportTeardown(what: string, err: unknown): void {
  // The prototype logged each teardown failure; keeping that keeps the residue readable.
  console.error(`[ava8-abcjs] ${what} failed during teardown:`, err)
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

function resolveQpm(abc: string, opts: PlayerOptions): number | undefined {
  if (typeof opts.tempo === 'number') return clampTempo(opts.tempo)
  // No explicit tempo: honour whatever `Q:` the tune itself declares, verbatim.
  return parseAbcHeaders(abc).tempo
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

const activePlayers = new Set<Ava8PlayerImpl>()

class Ava8PlayerImpl implements Ava8Player {
  private synth: AbcjsSynthInstance | null = null
  private endTimer: ReturnType<typeof setTimeout> | null = null
  private playing = false
  private destroyed = false
  private duration: number
  private qpm: number | undefined

  constructor(
    private readonly abcjs: AbcjsModule,
    private readonly visualObj: AbcjsVisualObj | null,
    private readonly opts: PlayerOptions,
    abc: string,
  ) {
    this.qpm = resolveQpm(abc, opts)
    this.duration = tuneDuration(visualObj, this.qpm)
  }

  get isPlaying(): boolean {
    return this.playing
  }

  get durationSeconds(): number {
    return this.duration
  }

  setTempo(bpm: number): void {
    this.qpm = clampTempo(bpm)
    this.duration = tuneDuration(this.visualObj, this.qpm)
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
      if (typeof synth.duration === 'number' && synth.duration > 0) {
        this.duration = synth.duration
      }
      this.scheduleEnd()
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

  destroy(): void {
    this.stop()
    this.destroyed = true
    activePlayers.delete(this)
  }

  private scheduleEnd(): void {
    this.clearEndTimer()
    const ms = this.duration * 1000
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
 * abcjs needs the tune parsed before a synth can be initialised; the `'*'`
 * target is the prototype's trick for parsing without painting.
 */
export async function createPlayer(abc: string, opts: PlayerOptions = {}): Promise<Ava8Player> {
  const abcjs = await loadAbcjs(opts.source)
  const parsed = await runWithDom(() => abcjs.renderAbc('*', abc))
  const visualObj = Array.isArray(parsed) ? (parsed[0] ?? null) : null
  const player = new Ava8PlayerImpl(abcjs, visualObj, opts, abc)
  activePlayers.add(player)
  return player
}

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
