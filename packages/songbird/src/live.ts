/**
 * The live lane: while a phrase is sung, the notes heard so far.
 *
 * From gmtermux `web/pixel/views/composition-detail.js` (`sbStartLiveLane`,
 * #54). The numbers are kept: a 4096-sample window read every 80 ms, a window
 * under RMS 0.005 is silence, a pitch outside 50 to 2000 Hz is not a note, and
 * a note joins the lane once it has held for three reads in a row and differs
 * from the last one shown. Pitch is `@miadi/ava8-measure/voice` `yinPitch`, the
 * same tracker the saved take is read with.
 *
 * `createNoteSteadier` is the rule alone, with no audio, so a host or a test
 * can feed it readings. `listenToPitch` runs it on a microphone stream.
 * Browser globals are read only when `listenToPitch` is called.
 */

import { hzToNote, yinPitch } from "@miadi/ava8-measure/voice"

/** A note heard live. */
export interface LiveNote {
  /** With its octave, `A4`. */
  name: string
  midi: number
  /** How far from the equal-tempered note, -50 to 50. */
  cents: number
  hz: number
}

export interface NoteSteadier {
  /** One read: a note, or null for silence or no pitch. Answers the note when it joins the lane, else null. */
  push(note: LiveNote | null): LiveNote | null
  /** Forget the candidate and the last note shown. */
  reset(): void
}

/** Default three reads in a row, as gmtermux held it. */
export function createNoteSteadier(options: { reads?: number } = {}): NoteSteadier {
  const reads = Math.max(1, Math.floor(options.reads ?? 3))
  let candidate = ""
  let count = 0
  let shown = ""
  return {
    push(note) {
      if (note && note.name === candidate) count += 1
      else {
        candidate = note ? note.name : ""
        count = note ? 1 : 0
      }
      if (note && count === reads && shown !== note.name) {
        shown = note.name
        return note
      }
      return null
    },
    reset() {
      candidate = ""
      count = 0
      shown = ""
    },
  }
}

/** One window of samples as a note, or null: silence under `minRms`, no pitch, or a pitch out of range. */
export function readLiveNote(
  samples: ArrayLike<number>,
  sampleRate: number,
  options: { minRms?: number; minHz?: number; maxHz?: number } = {},
): LiveNote | null {
  const minRms = options.minRms ?? 0.005
  const minHz = options.minHz ?? 50
  const maxHz = options.maxHz ?? 2000
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i] ?? 0
    sum += sample * sample
  }
  if (samples.length === 0 || Math.sqrt(sum / samples.length) <= minRms) return null
  const hz = yinPitch(samples, sampleRate)
  if (!(hz > minHz && hz < maxHz)) return null
  const note = hzToNote(hz)
  return note ? { name: note.name, midi: note.midi, cents: note.cents, hz } : null
}

export interface PitchListenerOptions {
  /** Milliseconds between reads. Default 80. */
  intervalMs?: number
  /** Samples per read, a power of two. Default 4096. */
  windowSize?: number
  /** Reads a note must hold before it joins the lane. Default 3. */
  reads?: number
  minRms?: number
  minHz?: number
  maxHz?: number
  /** Default the browser's `AudioContext` (or `webkitAudioContext`). */
  createAudioContext?: () => AudioContext
}

export interface PitchListener {
  /** Stop reading and close the audio context. The stream's tracks are the caller's and stay open. */
  stop(): void
}

/**
 * Read the stream's pitch while it lasts, and call `onNote` each time a new
 * note holds. Answers null where there is no Web Audio, so a lane that cannot
 * listen stays empty instead of failing the recording.
 */
export function listenToPitch(stream: MediaStream, onNote: (note: LiveNote) => void, options: PitchListenerOptions = {}): PitchListener | null {
  const Context =
    options.createAudioContext ??
    (() => {
      const scope = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
      const Ctor = scope.AudioContext ?? scope.webkitAudioContext
      if (!Ctor) throw new Error("no Web Audio")
      return new Ctor()
    })
  let context: AudioContext
  let source: MediaStreamAudioSourceNode
  let analyser: AnalyserNode
  try {
    context = Context()
    if (context.state === "suspended") void context.resume()
    source = context.createMediaStreamSource(stream)
    analyser = context.createAnalyser()
    analyser.fftSize = options.windowSize ?? 4096
    source.connect(analyser)
  } catch {
    return null
  }
  const samples = new Float32Array(analyser.fftSize)
  const steadier = createNoteSteadier({ reads: options.reads })
  const interval = options.intervalMs ?? 80
  let stopped = false
  const timer = setInterval(() => {
    if (stopped) return
    analyser.getFloatTimeDomainData(samples)
    const held = steadier.push(readLiveNote(samples, context.sampleRate, options))
    if (held) onNote(held)
  }, interval)
  return {
    stop() {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      try {
        source.disconnect()
      } catch {
        // Already disconnected.
      }
      void context.close().catch(() => undefined)
    },
  }
}
