/**
 * An abcjs stand-in for `strategy:'inject'` that paints **real SVG** and keeps
 * **real synth state**.
 *
 * Two rules shaped it:
 *   - a test must be able to assert on the DOM abcjs produced, not on the fact
 *     that a function was called, so `renderAbc` engraves one `<path>` per note
 *     of the tune it was handed;
 *   - a test must be able to ask "is anything still sounding?", so each synth
 *     carries a `running` flag that `start()` sets and `stop()` clears, and the
 *     module exposes `sounding()` over all of them.
 *
 * Every call also lands in one ordered log, which is how lifecycle *ordering*
 * (destroy-before-create) is asserted rather than merely final state.
 */

const SVG_NS = 'http://www.w3.org/2000/svg'

/** The `T:` header, or `''`. */
export function tuneTitle(abc) {
  const match = /^T:\s*(.*)$/m.exec(abc)
  return match ? match[1].trim() : ''
}

/** Everything abcjs would draw a notehead for: letters in the body after `K:`. */
export function tuneNotes(abc) {
  const body = abc.split(/^K:.*$/m)[1] ?? ''
  return body.match(/[A-Ga-g]/g) ?? []
}

export function createFakeAbcjs(options = {}) {
  const {
    baseDuration = 4,
    throwOnRender = false,
    failAt = null,
    withStopAll = true,
  } = options

  const calls = []
  const synths = []

  function engrave(el, abc) {
    const doc = el.ownerDocument
    const svg = doc.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('class', 'abcjs-container')
    svg.setAttribute('aria-label', `Sheet Music for "${tuneTitle(abc)}"`)

    const title = doc.createElementNS(SVG_NS, 'title')
    title.textContent = tuneTitle(abc)
    svg.appendChild(title)

    for (const note of tuneNotes(abc)) {
      const path = doc.createElementNS(SVG_NS, 'path')
      path.setAttribute('class', 'abcjs-notehead')
      path.setAttribute('data-note', note)
      path.setAttribute('d', 'M0 0 l4 0 l0 3 l-4 0 z')
      svg.appendChild(path)
    }

    el.appendChild(svg)
    return svg
  }

  function makeVisualObj(abc) {
    return {
      abc,
      bpm: 0,
      setTiming(bpm) {
        this.bpm = typeof bpm === 'number' && bpm > 0 ? bpm : 0
        calls.push({ method: 'setTiming', bpm: this.bpm })
      },
      getTotalTime() {
        return baseDuration
      },
    }
  }

  class CreateSynth {
    constructor() {
      this.duration = undefined
      this.running = false
      this.destroyedAt = null
      calls.push({ method: 'new CreateSynth' })
      synths.push(this)
      this.midiBuffer = {
        stop: () => {
          this.running = false
          calls.push({ method: 'midiBuffer.stop' })
        },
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
      this.running = true
      return 'started'
    }

    stop() {
      this.running = false
      calls.push({ method: 'stop' })
    }
  }

  const synth = { CreateSynth }
  if (withStopAll) {
    synth.stopAll = () => {
      for (const instance of synths) instance.running = false
      calls.push({ method: 'stopAll' })
    }
  }

  return {
    renderAbc(target, abc, params) {
      if (throwOnRender) {
        calls.push({ method: 'renderAbc:threw', target, abc })
        throw new Error('abcjs could not parse this tune')
      }
      // `'*'` is how `createPlayer` parses without painting.
      const svg = typeof target === 'string' ? null : engrave(target, abc)
      const result = [makeVisualObj(abc)]
      calls.push({ method: 'renderAbc', target, abc, params, result, svg })
      return result
    },
    synth,
    calls,
    synths,
    /** Ordered method names — what destroy-before-create assertions read. */
    order: () => calls.map((call) => call.method),
    find: (method) => calls.filter((call) => call.method === method),
    indexOf: (method, occurrence = 0) => {
      const hits = []
      calls.forEach((call, index) => {
        if (call.method === method) hits.push(index)
      })
      return hits[occurrence] ?? -1
    },
    /** How many synths are still making noise. Real state, not a call count. */
    sounding: () => synths.filter((instance) => instance.running).length,
  }
}

/** A `strategy:'inject'` source plus the fake behind it. */
export function withFake(options = {}) {
  const fake = createFakeAbcjs(options)
  return { fake, source: { strategy: 'inject', abcjs: fake } }
}

/** Silence a deliberate `console.error`, returning what was logged. */
export async function captureConsoleError(fn) {
  const original = console.error
  const lines = []
  console.error = (...args) => {
    lines.push(args.map((arg) => String(arg)).join(' '))
  }
  try {
    await fn()
  } finally {
    console.error = original
  }
  return lines
}
