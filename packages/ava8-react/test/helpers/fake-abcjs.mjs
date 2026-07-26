/**
 * An abcjs stand-in for `strategy:'inject'` that paints **real SVG**, keeps
 * **real synth state**, and mutates its container the way abcjs really does.
 *
 * Three rules shaped it:
 *   - a test must be able to assert on the DOM abcjs produced, not on the fact
 *     that a function was called, so `renderAbc` engraves one
 *     `<g class="abcjs-note">` per note of the tune it was handed;
 *   - a test must be able to ask "is anything still sounding?", so each synth
 *     carries a `running` flag that `start()` sets and `stop()` clears, and the
 *     module exposes `sounding()` over all of them;
 *   - a test must be able to assert that React's element survived abcjs, so
 *     `renderAbc` writes the same `class` and `style` onto its target that abcjs
 *     6.6 writes — `abcjs-container` plus the `padding-bottom` aspect ratio.
 *
 * Every call also lands in one ordered log, which is how lifecycle *ordering*
 * (destroy-before-create) is asserted rather than merely final state.
 */

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Verbatim from abcjs `engraver-controller.js`, minus the computed aspect ratio. */
export const ABCJS_CONTAINER_STYLE =
  'display:inline-block;position:relative;width:100%;padding-bottom:24.5%;overflow:hidden;'
export const ABCJS_CONTAINER_CLASS = 'abcjs-container'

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

/** A Web Audio graph thin enough to run in node and real enough to hold a level. */
function makeAudioContext(gains) {
  const context = {
    currentTime: 0,
    destination: { role: 'destination' },
    createGain() {
      const node = {
        gain: { value: 1 },
        connectedTo: null,
        connect(destination) {
          node.connectedTo = destination
          return destination
        },
        disconnect() {
          node.connectedTo = null
        },
      }
      gains.push(node)
      return node
    },
  }
  return context
}

function makeBufferSource(context) {
  const source = {
    context,
    connectedTo: context.destination,
    connect(destination) {
      source.connectedTo = destination
      return destination
    },
    disconnect() {
      source.connectedTo = null
    },
  }
  return source
}

export function createFakeAbcjs(options = {}) {
  const {
    baseDuration = 4,
    throwOnRender = false,
    failAt = null,
    withStopAll = true,
    withTimingCallbacks = true,
  } = options

  const calls = []
  const synths = []
  const timings = []
  const gains = []

  function engrave(el, abc) {
    const doc = el.ownerDocument
    const svg = doc.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('class', 'abcjs-container')
    svg.setAttribute('aria-label', `Sheet Music for "${tuneTitle(abc)}"`)
    svg.setAttribute('viewBox', '0 0 740 181')
    svg.setAttribute('style', 'position:absolute;top:0;left:0')

    const title = doc.createElementNS(SVG_NS, 'title')
    title.textContent = tuneTitle(abc)
    svg.appendChild(title)

    // One <g class="abcjs-note"> per note, holding its notehead — the shape a
    // timing event's `elements[n][0]` really points at.
    const noteGroups = []
    for (const note of tuneNotes(abc)) {
      const group = doc.createElementNS(SVG_NS, 'g')
      group.setAttribute('class', 'abcjs-note')
      group.setAttribute('data-note', note)

      const path = doc.createElementNS(SVG_NS, 'path')
      path.setAttribute('class', 'abcjs-notehead')
      path.setAttribute('data-note', note)
      path.setAttribute('d', 'M0 0 l4 0 l0 3 l-4 0 z')

      group.appendChild(path)
      svg.appendChild(group)
      noteGroups.push(group)
    }

    el.appendChild(svg)

    // What abcjs writes onto the element you hand it. `innerHTML = ''` undoes
    // none of this, which is exactly why `releaseScoreContainer` exists.
    const existing = el.getAttribute('class')
    el.setAttribute('class', existing ? `${existing} ${ABCJS_CONTAINER_CLASS}` : ABCJS_CONTAINER_CLASS)
    el.setAttribute('style', `${el.getAttribute('style') ?? ''}${ABCJS_CONTAINER_STYLE}`)

    return { svg, noteGroups }
  }

  function makeVisualObj(abc, noteGroups) {
    return {
      abc,
      bpm: 0,
      noteTimings: [],
      setTiming(bpm) {
        this.bpm = typeof bpm === 'number' && bpm > 0 ? bpm : 0
        // abcjs populates `noteTimings` here, and every entry points at the
        // engraved nodes. With no engraving (the `'*'` parse) there are none.
        this.noteTimings = noteGroups.map((group, index) => ({
          milliseconds: index * 500,
          type: 'event',
          elements: [[group]],
        }))
        calls.push({ method: 'setTiming', bpm: this.bpm, notes: this.noteTimings.length })
      },
      getTotalTime() {
        return baseDuration
      },
      getTotalBeats() {
        return noteGroups.length
      },
    }
  }

  /** The cursor driver, stepped by the test rather than by an animation frame. */
  class TimingCallbacks {
    constructor(visualObj, timingOptions = {}) {
      this.visualObj = visualObj
      this.options = timingOptions
      this.running = false
      this.ms = 0
      this.index = -1
      timings.push(this)
      calls.push({ method: 'new TimingCallbacks', visualObj, options: timingOptions })
    }

    get noteTimings() {
      return this.visualObj.noteTimings ?? []
    }

    start() {
      this.running = true
      calls.push({ method: 'timing.start' })
    }

    pause() {
      this.running = false
      calls.push({ method: 'timing.pause' })
    }

    reset() {
      this.index = -1
      this.ms = 0
    }

    stop() {
      this.running = false
      calls.push({ method: 'timing.stop' })
    }

    setProgress(position, units) {
      calls.push({ method: 'timing.setProgress', position, units })
      this.ms = units === 'seconds' ? position * 1000 : position
    }

    currentMillisecond() {
      return this.ms
    }

    /**
     * Drive one note of playback. `null` is abcjs's end-of-tune signal.
     *
     * Not part of abcjs's API — it is what an animation frame would have done,
     * made deterministic.
     */
    step(index) {
      const event = index === null ? null : (this.noteTimings[index] ?? null)
      this.index = index
      if (event) this.ms = event.milliseconds
      this.options.eventCallback?.(event)
      this.options.beatCallback?.(index ?? 0, this.noteTimings.length, this.ms / 1000)
    }
  }

  class CreateSynth {
    constructor() {
      this.duration = undefined
      this.running = false
      this.destroyedAt = null
      this.audioContext = makeAudioContext(gains)
      this.directSource = [makeBufferSource(this.audioContext)]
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

    pause() {
      this.running = false
      calls.push({ method: 'synth.pause' })
    }

    resume() {
      this.running = true
      calls.push({ method: 'synth.resume' })
    }

    seek(position, units) {
      calls.push({ method: 'synth.seek', position, units })
    }
  }

  const synth = { CreateSynth }
  if (withStopAll) {
    synth.stopAll = () => {
      for (const instance of synths) instance.running = false
      calls.push({ method: 'stopAll' })
    }
  }

  const abcjs = {
    renderAbc(target, abc, params) {
      if (throwOnRender) {
        calls.push({ method: 'renderAbc:threw', target, abc })
        throw new Error('abcjs could not parse this tune')
      }
      // `'*'` is how `createPlayer` parses without painting.
      const painted = typeof target === 'string' ? null : engrave(target, abc)
      const result = [makeVisualObj(abc, painted ? painted.noteGroups : [])]
      calls.push({ method: 'renderAbc', target, abc, params, result, svg: painted?.svg ?? null })
      return result
    },
    synth,
    calls,
    synths,
    timings,
    gains,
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
    /** The live cursor driver, when one was built. */
    cursor: () => timings[timings.length - 1] ?? null,
  }

  if (withTimingCallbacks) abcjs.TimingCallbacks = TimingCallbacks

  return abcjs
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

/** The same, for `console.warn`. */
export async function captureConsoleWarn(fn) {
  const original = console.warn
  const lines = []
  console.warn = (...args) => {
    lines.push(args.map((arg) => String(arg)).join(' '))
  }
  try {
    await fn()
  } finally {
    console.warn = original
  }
  return lines
}
