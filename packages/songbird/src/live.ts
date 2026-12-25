/**
 * The live lane: while a phrase is sung, the notes heard so far.
 *
 * From gmtermux `web/pixel/views/composition-detail.js` (`sbStartLiveLane`,
 * #54). The numbers are kept: a 4096-sample window read every 80 ms, a window
 * under RMS 0.005 is silence, a pitch outside 50 to 2000 Hz is not a note, and
 * a note joins the lane once it has held for three reads in a row and differs
 * from the last one shown. Pitch is `@miadi/orpheus-measure/voice` `yinPitch`, the
 * same tracker the saved take is read with.
 *
 * `createNoteSteadier` is the rule alone, with no audio, so a host or a test
 * can feed it readings. `listenToPitch` runs it on a microphone stream.
 * Browser globals are read only when `listenToPitch` is called.
 *
 * A tuner needs every read, not only the notes that hold: `onRead` receives
 * the window's level, the pitch heard in it, and the note that holds (from
 * gmtermux's Songbird page, `processAudio`, #50). Where `getFloatTimeDomainData`
 * answers only zeros (some Android browsers), the reads switch to the byte
 * data after 15 reads, as that page did.
 */

import { hzToNote, yinPitch } from "@miadi/orpheus-measure/voice"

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
  /** The note of the last read when it has held for the reads asked, else null. */
  holding(): LiveNote | null
  /** Forget the candidate and the last note shown. */
  reset(): void
}

/** Default three reads in a row, as gmtermux held it. */
export function createNoteSteadier(options: { reads?: number } = {}): NoteSteadier {
  const reads = Math.max(1, Math.floor(options.reads ?? 3))
  let candidate = ""
  let latest: LiveNote | null = null
  let count = 0
  let shown = ""
  return {
    push(note) {
      latest = note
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
    holding() {
      return latest && count >= reads ? latest : null
    },
    reset() {
      candidate = ""
      latest = null
      count = 0
      shown = ""
    },
  }
}

/** The root mean square of a window, 0 for an empty one. */
export function rmsOf(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i] ?? 0
    sum += sample * sample
  }
  return Math.sqrt(sum / samples.length)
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
  if (samples.length === 0 || rmsOf(samples) <= minRms) return null
  const hz = yinPitch(samples, sampleRate)
  if (!(hz > minHz && hz < maxHz)) return null
  const note = hzToNote(hz)
  return note ? { name: note.name, midi: note.midi, cents: note.cents, hz } : null
}

/** One read of the microphone, for a tuner. */
export interface LiveRead {
  /** The window's root mean square, 0 to 1. */
  rms: number
  /** The pitch in the window when it is above `voicedRms` (default 0.002), even under the lane's `minRms`. */
  voiced: LiveNote | null
  /** The pitch the lane counts: `voiced` when the window is above `minRms`. */
  note: LiveNote | null
  /** That note when it has held for `reads` reads in a row. gmtermux counted each such read in its key histogram. */
  holding: LiveNote | null
  /** The note that joined the lane on this read, the one `onNote` received. */
  joined: LiveNote | null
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
  /** Every read, joined or not. Its pitch is read down to `voicedRms`. */
  onRead?: (read: LiveRead) => void
  /** The level under which `onRead` hears no voice. Default 0.002. */
  voicedRms?: number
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
  const bytes = new Uint8Array(analyser.fftSize)
  const steadier = createNoteSteadier({ reads: options.reads })
  const interval = options.intervalMs ?? 80
  const minRms = options.minRms ?? 0.005
  const voicedRms = Math.min(options.voicedRms ?? 0.002, minRms)
  let byteMode = false
  let floatReads = 0
  const read = () => {
    if (!byteMode) {
      analyser.getFloatTimeDomainData(samples)
      if (floatReads <= 15) {
        floatReads += 1
        if (floatReads > 15 && typeof analyser.getByteTimeDomainData === "function" && samples.every((sample) => sample === 0)) byteMode = true
      }
    }
    if (byteMode) {
      analyser.getByteTimeDomainData(bytes)
      for (let i = 0; i < bytes.length; i += 1) samples[i] = (bytes[i]! - 128) / 128
    }
    return samples
  }
  let stopped = false
  const timer = setInterval(() => {
    if (stopped) return
    const frame = read()
    if (!options.onRead) {
      const held = steadier.push(readLiveNote(frame, context.sampleRate, options))
      if (held) onNote(held)
      return
    }
    const rms = rmsOf(frame)
    const voiced = rms > voicedRms ? readLiveNote(frame, context.sampleRate, { ...options, minRms: voicedRms }) : null
    const note = voiced && rms > minRms ? voiced : null
    const joined = steadier.push(note)
    if (joined) onNote(joined)
    options.onRead({ rms, voiced, note, holding: steadier.holding(), joined })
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
