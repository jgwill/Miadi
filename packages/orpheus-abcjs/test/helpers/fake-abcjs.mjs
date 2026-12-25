/**
 * A hand-built abcjs stand-in for `strategy:'inject'`.
 *
 * It records every call in one ordered log, so a test can assert *what happened
 * and in what order* rather than "a function was called".
 */

const BASE_BPM = 180

/**
 * A Web Audio graph shaped like the one abcjs builds.
 *
 * `_kickOffSound` creates one `AudioBufferSourceNode` per track and connects each
 * straight to `context.destination`. That edge is the only place a master volume
 * can be spliced in, so the fake reproduces it exactly — including `node.context`,
 * which is where `MasterGain` takes its context from.
 */
function createFakeAudioContext(calls) {
  const destination = { node: 'destination' }
  const gainNodes = []

  const context = {
    currentTime: 12.5,
    destination,
    gainNodes,
    createGain() {
      const gain = {
        node: 'gain',
        connectedTo: null,
        gain: {
          value: 1,
          setTargetAtTime(target, startTime, timeConstant) {
            calls.push({ method: 'gain.setTargetAtTime', target, startTime, timeConstant })
            gain.gain.value = target
          },
        },
        connect(dest) {
          gain.connectedTo = dest === destination ? 'destination' : dest
          calls.push({ method: 'gain.connect', to: gain.connectedTo })
        },
        disconnect() {
          gain.connectedTo = null
          calls.push({ method: 'gain.disconnect' })
        },
      }
      calls.push({ method: 'createGain' })
      gainNodes.push(gain)
      return gain
    },
  }

  return context
}

function createFakeSource(context, calls, index) {
  const source = {
    context,
    // abcjs connects to the speakers itself, before anything else can intervene.
    connectedTo: 'destination',
    connect(dest) {
      source.connectedTo = dest === context.destination ? 'destination' : 'gain'
      calls.push({ method: 'source.connect', index, to: source.connectedTo })
    },
    disconnect() {
      source.connectedTo = null
      calls.push({ method: 'source.disconnect', index })
    },
  }
  return source
}

/** abcjs's `TimingCallbacks`, reduced to its observable surface. */
function createFakeTimingCallbacks(calls, instances) {
  return class TimingCallbacks {
    constructor(visualObj, options) {
      this.visualObj = visualObj
      this.options = options ?? {}
      this.ms = 0
      this.state = 'new'
      calls.push({ method: 'new TimingCallbacks', visualObj, options: this.options })
      instances.push(this)
    }

    start(position, units) {
      this.state = 'running'
      calls.push({ method: 'timing.start', position, units })
    }

    pause() {
      this.state = 'paused'
      calls.push({ method: 'timing.pause' })
    }

    reset() {
      this.ms = 0
      calls.push({ method: 'timing.reset' })
    }

    stop() {
      this.state = 'stopped'
      calls.push({ method: 'timing.stop' })
    }

    setProgress(position, units) {
      calls.push({ method: 'timing.setProgress', position, units })
    }

    currentMillisecond() {
      return this.ms
    }

    /** Drive the callbacks the way abcjs's rAF loop would. */
    emitEvent(event) {
      this.options.eventCallback?.(event)
    }

    emitBeat(beat, totalBeats, totalTime) {
      this.options.beatCallback?.(beat, totalBeats, totalTime, { line: 0 }, {})
    }
  }
}

export function createFakeAbcjs(options = {}) {
  const {
    baseDuration = 10,
    failAt = null,
    throwOn = [],
    withMidiBuffer = true,
    withStopAll = true,
    withAudioGraph = false,
    withTiming = false,
    trackCount = 2,
    warnings,
  } = options

  const calls = []
  const synths = []
  const timings = []
  const audioContext = withAudioGraph ? createFakeAudioContext(calls) : null

  function makeVisualObj() {
    return {
      warnings,
      bpm: 0,
      setTiming(bpm) {
        this.bpm = typeof bpm === 'number' && bpm > 0 ? bpm : 0
        calls.push({ method: 'setTiming', bpm: this.bpm })
      },
      getTotalTime() {
        return this.bpm > 0 ? (baseDuration * BASE_BPM) / this.bpm : baseDuration
      },
      getTotalBeats() {
        return 8
      },
    }
  }

  class CreateSynth {
    constructor() {
      this.duration = undefined
      calls.push({ method: 'new CreateSynth' })
      synths.push(this)
      if (withMidiBuffer) {
        this.midiBuffer = {
          stop: () => {
            calls.push({ method: 'midiBuffer.stop' })
            if (throwOn.includes('midiBuffer.stop')) throw new Error('midiBuffer.stop exploded')
          },
        }
      }
    }

    async init(params) {
      calls.push({ method: 'init', params })
      if (failAt === 'init') throw new Error('init exploded')
      this.duration = baseDuration
      return 'initialised'
    }

    async prime() {
      calls.push({ method: 'prime' })
      if (failAt === 'prime') throw new Error('prime exploded')
      return 'primed'
    }

    async start() {
      calls.push({ method: 'start' })
      if (failAt === 'start') throw new Error('start exploded')
      if (audioContext) {
        this.directSource = Array.from({ length: trackCount }, (_, i) =>
          createFakeSource(audioContext, calls, i),
        )
      }
      return 'started'
    }

    stop() {
      calls.push({ method: 'stop' })
      if (throwOn.includes('stop')) throw new Error('stop exploded')
    }

    pause() {
      calls.push({ method: 'synth.pause' })
      if (throwOn.includes('synth.pause')) throw new Error('synth.pause exploded')
      return 3
    }

    resume() {
      calls.push({ method: 'synth.resume' })
    }

    seek(position, units) {
      calls.push({ method: 'synth.seek', position, units })
    }
  }

  const synth = {
    CreateSynth,
    getMidiFile(abc, params) {
      calls.push({ method: 'getMidiFile', abc, params })
      return [Uint8Array.from([0x4d, 0x54, 0x68, 0x64])]
    },
  }

  if (withStopAll) {
    synth.stopAll = () => {
      calls.push({ method: 'stopAll' })
      if (throwOn.includes('stopAll')) throw new Error('stopAll exploded')
    }
  }

  const module = {
    renderAbc(target, abc, params) {
      // abcjs renders one tune per target element; an array of targets yields one
      // visual object each.
      const result = Array.isArray(target) ? target.map(() => makeVisualObj()) : [makeVisualObj()]
      calls.push({ method: 'renderAbc', target, abc, params, result })
      return result
    },
    synth,
    calls,
    synths,
    timings,
    audioContext,
    /** The ordered list of method names, which is what lifecycle assertions read. */
    order: () => calls.map((c) => c.method),
    find: (method) => calls.filter((c) => c.method === method),
  }

  if (withTiming) {
    module.TimingCallbacks = createFakeTimingCallbacks(calls, timings)
  }

  return module
}

function capture(channel, fn) {
  const original = console[channel]
  const lines = []
  console[channel] = (...args) => {
    lines.push(args.map((a) => String(a)).join(' '))
  }
  try {
    fn()
  } finally {
    console[channel] = original
  }
  return lines
}

/** Silence the deliberate `console.error` from teardown tests, returning what was logged. */
export function captureConsoleError(fn) {
  return capture('error', fn)
}

/** The same, for the warnings this package raises about options abcjs will ignore. */
export function captureConsoleWarn(fn) {
  return capture('warn', fn)
}

/** Run an async fn with `console.warn` muted, handing back both its value and the lines. */
export async function captureConsoleWarnAsync(fn) {
  const original = console.warn
  const lines = []
  console.warn = (...args) => {
    lines.push(args.map((a) => String(a)).join(' '))
  }
  try {
    return { value: await fn(), lines }
  } finally {
    console.warn = original
  }
}
