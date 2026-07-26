/**
 * A hand-built abcjs stand-in for `strategy:'inject'`.
 *
 * It records every call in one ordered log, so a test can assert *what happened
 * and in what order* rather than "a function was called".
 */

const BASE_BPM = 180

export function createFakeAbcjs(options = {}) {
  const {
    baseDuration = 10,
    failAt = null,
    throwOn = [],
    withMidiBuffer = true,
    withStopAll = true,
    warnings,
  } = options

  const calls = []
  const synths = []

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
      return 'started'
    }

    stop() {
      calls.push({ method: 'stop' })
      if (throwOn.includes('stop')) throw new Error('stop exploded')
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

  return {
    renderAbc(target, abc, params) {
      const result = [makeVisualObj()]
      calls.push({ method: 'renderAbc', target, abc, params, result })
      return result
    },
    synth,
    calls,
    synths,
    /** The ordered list of method names, which is what lifecycle assertions read. */
    order: () => calls.map((c) => c.method),
    find: (method) => calls.filter((c) => c.method === method),
  }
}

/** Silence the deliberate `console.error` from teardown tests, returning what was logged. */
export function captureConsoleError(fn) {
  const original = console.error
  const lines = []
  console.error = (...args) => {
    lines.push(args.map((a) => String(a)).join(' '))
  }
  try {
    fn()
  } finally {
    console.error = original
  }
  return lines
}
