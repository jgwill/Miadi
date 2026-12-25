/**
 * Master volume for abcjs playback.
 *
 * The prototype had one (`app/page.tsx:86-88` — a `GainNode` on the shared
 * context, plus a mute toggle that stored the previous level). Nothing survived
 * the absorption, yet `@miadi/orpheus-core`'s config still carries
 * `defaults.volume: 71` as if something read it. This is that something.
 *
 * abcjs 6.6 has no volume API. `CreateSynth` renders every note into an
 * `AudioBuffer` at `prime()` — `soundFontVolumeMultiplier` is baked in there and
 * cannot move once a tune is playing — and then `_kickOffSound` connects each
 * `directSource[n]` straight to `context.destination`. The only live control is
 * to intercept exactly that edge: disconnect the sources and re-route them
 * through a `GainNode` of our own.
 *
 * The context is taken from the source nodes themselves (`node.context`), never
 * guessed: a `GainNode` from a different `AudioContext` cannot be connected to
 * them at all.
 */

/** The `AudioParam` surface this module needs. */
export interface AudioParamLike {
  value: number
  setTargetAtTime?: (target: number, startTime: number, timeConstant: number) => unknown
}

export interface GainNodeLike {
  gain: AudioParamLike
  connect: (destination: unknown) => unknown
  disconnect: () => unknown
}

export interface AudioContextLike {
  currentTime?: number
  destination: unknown
  createGain: () => GainNodeLike
}

/** One of abcjs's `AudioBufferSourceNode`s. */
export interface AudioSourceLike {
  context?: AudioContextLike
  connect: (destination: unknown) => unknown
  disconnect: () => unknown
}

/** The prototype's smoothing constant, from `app/page.tsx:129`. */
const RAMP_SECONDS = 0.01

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function isSource(value: unknown): value is AudioSourceLike {
  if (typeof value !== 'object' || value === null) return false
  const node = value as { connect?: unknown; disconnect?: unknown }
  return typeof node.connect === 'function' && typeof node.disconnect === 'function'
}

function contextOf(sources: AudioSourceLike[]): AudioContextLike | null {
  for (const source of sources) {
    const ctx = source.context
    if (ctx && typeof ctx.createGain === 'function') return ctx
  }
  return null
}

/**
 * A gain node spliced between abcjs's buffer sources and the speakers.
 *
 * `attach` is attempted once per `play()`, after `synth.start()` has created the
 * sources. It reports whether it succeeded rather than failing silently: a
 * runtime with no Web Audio graph (bare node, an old CDN build with no
 * `directSource`) cannot have a live volume, and the caller says so out loud.
 */
export class MasterGain {
  private node: GainNodeLike | null = null
  private ctx: AudioContextLike | null = null
  private volume = 1

  get level(): number {
    return this.volume
  }

  get isAttached(): boolean {
    return this.node !== null
  }

  /** Set the level. Applied immediately when attached, on the next `attach()` otherwise. */
  setLevel(value: number): void {
    this.volume = clampVolume(value)
    this.ramp()
  }

  attach(rawSources: unknown): boolean {
    if (!Array.isArray(rawSources)) return false
    const sources = rawSources.filter(isSource)
    if (sources.length === 0) return false

    const ctx = contextOf(sources)
    if (!ctx) return false

    let node: GainNodeLike
    try {
      node = ctx.createGain()
    } catch {
      return false
    }
    if (!node || typeof node.connect !== 'function') return false

    // Immediate, not ramped: a ramp here would fade the first 30ms of every tune.
    node.gain.value = this.volume

    for (const source of sources) {
      try {
        source.disconnect()
      } catch {
        /* never connected yet — connecting below is still correct */
      }
      source.connect(node)
    }
    node.connect(ctx.destination)

    this.node = node
    this.ctx = ctx
    return true
  }

  detach(): void {
    const node = this.node
    this.node = null
    this.ctx = null
    if (!node) return
    try {
      node.disconnect()
    } catch {
      /* the context may already be closed */
    }
  }

  private ramp(): void {
    const node = this.node
    if (!node) return
    const at = this.ctx?.currentTime
    const setTarget = node.gain.setTargetAtTime
    if (typeof setTarget === 'function' && typeof at === 'number') {
      setTarget.call(node.gain, this.volume, at, RAMP_SECONDS)
      return
    }
    node.gain.value = this.volume
  }
}
