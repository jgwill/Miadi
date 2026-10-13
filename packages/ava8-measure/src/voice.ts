/**
 * A voice read into notes: YIN pitch per frame, frames into notes, notes into a key.
 *
 * Lifted from gmtermux's Nyro Forge (`web/lib/nyro/{pitch,segment,index}.js`,
 * #147 #149 #246) and the key reading of `web/lib/songbird-capture.js`. The
 * numbers are kept: the same YIN threshold, the same windows and hops, the same
 * 50 ms floor, so a phrase Songbird read before reads the same now.
 *
 * This is not `./audio`'s `f0Track` and `heldNotes`, and neither replaces the
 * other. Those read a rendered piece for the atelier's verdicts: an
 * autocorrelation tracker with median smoothing, 20 ms hops, and notes held
 * 200 ms or more. This reads a sung phrase as Songbird transcribes it: YIN over
 * 4096-sample windows with a 2048 hop, and notes from 50 ms. Run one on the
 * other's material and the notes differ.
 *
 * Samples in, never a path, and no Node import: the live Songbird lane runs
 * `yinPitch` in the browser on microphone buffers.
 */

export const NOTE_NAMES: readonly string[] = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

/**
 * YIN pitch detection: the frequency of a buffer in Hz, or -1 when no period
 * dips under the threshold (silence, noise). Threshold 0.15, parabolic
 * interpolation between lags.
 */
export function yinPitch(buffer: ArrayLike<number>, sampleRate: number): number {
  const threshold = 0.15
  const halfLen = Math.floor(buffer.length / 2)
  const yin = new Float32Array(halfLen)

  for (let tau = 0; tau < halfLen; tau++) {
    let sum = 0
    for (let i = 0; i < halfLen; i++) {
      const delta = buffer[i]! - buffer[i + tau]!
      sum += delta * delta
    }
    yin[tau] = sum
  }

  yin[0] = 1
  let runningSum = 0
  for (let tau = 1; tau < halfLen; tau++) {
    runningSum += yin[tau]!
    yin[tau] = yin[tau]! * (tau / runningSum)
  }

  let estimate = -1
  for (let tau = 2; tau < halfLen; tau++) {
    if (yin[tau]! < threshold) {
      while (tau + 1 < halfLen && yin[tau + 1]! < yin[tau]!) tau++
      estimate = tau
      break
    }
  }
  if (estimate === -1) return -1

  const s0 = estimate > 0 ? yin[estimate - 1]! : yin[estimate]!
  const s1 = yin[estimate]!
  const s2 = estimate + 1 < halfLen ? yin[estimate + 1]! : yin[estimate]!
  return sampleRate / (estimate + (s2 - s0) / (2 * (2 * s1 - s2 - s0)))
}

export interface VoiceNote {
  midi: number
  noteIndex: number
  /** With its octave, `A4`. */
  name: string
  octave: number
  /** How far from the equal-tempered note, -50 to 50. */
  cents: number
}

/** A frequency as the nearest note and how far off it is; null for anything that is not a frequency. */
export function hzToNote(hz: number): VoiceNote | null {
  if (!(hz > 0)) return null
  const semitone = 12 * Math.log2(hz / 440) + 69
  const midi = Math.round(semitone)
  const cents = Math.round((semitone - midi) * 100)
  const noteIndex = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return { midi, noteIndex, name: NOTE_NAMES[noteIndex]! + octave, octave, cents }
}

/** One analysis window: silent (`hz: -1`) or voiced with its note. */
export type PitchFrame =
  | { time: number; hz: -1; midi?: undefined; noteName?: undefined; cents?: undefined }
  | { time: number; hz: number; midi: number; noteName: string; cents: number }

export interface PitchFrameOptions {
  /** Samples per window. Default 4096. */
  bufferSize?: number
  /** Samples between windows. Default 2048. */
  hopSize?: number
  /** RMS under which a window is silent. Default 0.01. */
  silenceThreshold?: number
  /** Default 50 Hz. */
  minHz?: number
  /** Default 2000 Hz. */
  maxHz?: number
}

const round3 = (value: number) => Math.round(value * 1000) / 1000

/**
 * Walk the samples window by window. A window under the silence threshold, or
 * with no pitch in range, is a silent frame; the rest carry their note.
 */
export function pitchFrames(samples: ArrayLike<number> & { subarray?: (start: number, end: number) => ArrayLike<number> }, sampleRate: number, options: PitchFrameOptions = {}): PitchFrame[] {
  const bufferSize = options.bufferSize || 4096
  const hopSize = options.hopSize || 2048
  // A window and a step are whole samples; a step that is not positive never ends.
  if (!Number.isInteger(bufferSize) || bufferSize < 2) throw new RangeError(`bufferSize must be a whole number of samples, at least 2 (got ${bufferSize})`)
  if (!Number.isInteger(hopSize) || hopSize < 1) throw new RangeError(`hopSize must be a whole number of samples, at least 1 (got ${hopSize})`)
  const silenceThreshold = options.silenceThreshold || 0.01
  const minHz = options.minHz || 50
  const maxHz = options.maxHz || 2000
  const frames: PitchFrame[] = []

  for (let offset = 0; offset + bufferSize <= samples.length; offset += hopSize) {
    const window = typeof samples.subarray === "function" ? samples.subarray(offset, offset + bufferSize) : Array.prototype.slice.call(samples, offset, offset + bufferSize)
    const time = round3(offset / sampleRate)

    let rms = 0
    for (let i = 0; i < window.length; i++) rms += window[i]! * window[i]!
    rms = Math.sqrt(rms / window.length)
    if (rms < silenceThreshold) {
      frames.push({ time, hz: -1 })
      continue
    }

    const hz = yinPitch(window, sampleRate)
    if (hz === -1 || hz < minHz || hz > maxHz) {
      frames.push({ time, hz: -1 })
      continue
    }
    const note = hzToNote(hz)!
    frames.push({ time, hz: Math.round(hz * 100) / 100, midi: note.midi, noteName: note.name, cents: note.cents })
  }
  return frames
}

/**
 * How long one frame lasts, in seconds: `frameDuration` when given, else the
 * spacing of the frames themselves, 0 when it cannot be measured. A frame's
 * time is where its window starts, so a note of N frames sounds for N hops.
 */
export function frameDurationOf(frames: readonly { time: number }[], options: { frameDuration?: number } = {}): number {
  if (options.frameDuration !== undefined && options.frameDuration > 0) return options.frameDuration
  if (frames.length < 2) return 0
  const span = frames[frames.length - 1]!.time - frames[0]!.time
  return span > 0 ? span / (frames.length - 1) : 0
}

/** A note of a sung phrase, in seconds. */
export interface SegmentedNote {
  start: number
  end: number
  duration: number
  hzMean: number
  midi: number
  noteName: string
}

export interface SegmentOptions {
  /** Shorter notes are dropped. Default 0.05 s. */
  minDuration?: number
  /** Seconds per frame; measured from the frames when omitted. */
  frameDuration?: number
}

/**
 * Consecutive frames of one MIDI number become one note, with its mean
 * frequency. Silence ends a note; a note runs to the start of the frame that
 * displaced it, the last frame sounding a full hop.
 */
export function segmentNotes(frames: readonly { time: number; hz: number; midi?: number; noteName?: string }[], options: SegmentOptions = {}): SegmentedNote[] {
  const minDuration = options.minDuration || 0.05
  const hop = frameDurationOf(frames, options)
  const notes: SegmentedNote[] = []

  let currentMidi: number | null = null
  let currentName = ""
  let startTime = 0
  let endTime = 0
  let hzSum = 0
  let hzCount = 0

  const flush = () => {
    if (currentMidi === null || hzCount === 0) return
    const noteEnd = endTime + hop
    const duration = noteEnd - startTime
    if (duration >= minDuration) {
      notes.push({
        start: round3(startTime),
        end: round3(noteEnd),
        duration: round3(duration),
        hzMean: Math.round((hzSum / hzCount) * 100) / 100,
        midi: currentMidi,
        noteName: currentName,
      })
    }
  }

  for (const frame of frames) {
    if (frame.hz === -1 || frame.midi === undefined) {
      flush()
      currentMidi = null
      continue
    }
    if (frame.midi === currentMidi) {
      endTime = frame.time
      hzSum += frame.hz
      hzCount++
    } else {
      flush()
      currentMidi = frame.midi
      currentName = frame.noteName ?? ""
      startTime = frame.time
      endTime = frame.time
      hzSum = frame.hz
      hzCount = 1
    }
  }
  flush()
  return notes
}

// ── key ──────────────────────────────────────────────────────────────────────

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]

function pearson(x: readonly number[], y: readonly number[]): number {
  const n = x.length
  let sx = 0, sy = 0, sxy = 0, sx2 = 0, sy2 = 0
  for (let i = 0; i < n; i++) {
    sx += x[i]!
    sy += y[i]!
    sxy += x[i]! * y[i]!
    sx2 += x[i]! * x[i]!
    sy2 += y[i]! * y[i]!
  }
  const den = Math.sqrt((n * sx2 - sx * sx) * (n * sy2 - sy * sy))
  return den === 0 ? 0 : (n * sxy - sx * sy) / den
}

export interface KeyReading {
  /** `"A minor"`. */
  key: string
  tonic: string
  mode: "major" | "minor"
  /** The correlation, 0 to 100. */
  confidence: number
}

/**
 * The key of a 12-bin pitch-class histogram (C first), by Krumhansl-Schmuckler:
 * the major or minor profile, at the tonic, that correlates best. Fewer than
 * five observations is no key (null).
 */
export function keyOf(histogram: ArrayLike<number>): KeyReading | null {
  const hist = Array.from({ length: 12 }, (_, i) => {
    const value = Number(histogram[i])
    return Number.isFinite(value) && value > 0 ? value : 0
  })
  if (hist.reduce((a, b) => a + b, 0) < 5) return null

  let best = -Infinity
  let tonic = ""
  let mode: "major" | "minor" = "major"
  for (let root = 0; root < 12; root++) {
    const rotated = hist.map((_, j) => hist[(j + root) % 12]!)
    const major = pearson(rotated, MAJOR_PROFILE)
    if (major > best) {
      best = major
      tonic = NOTE_NAMES[root]!
      mode = "major"
    }
    const minor = pearson(rotated, MINOR_PROFILE)
    if (minor > best) {
      best = minor
      tonic = NOTE_NAMES[root]!
      mode = "minor"
    }
  }
  return { key: `${tonic} ${mode}`, tonic, mode, confidence: Math.max(0, Math.min(100, Math.round(best * 100))) }
}
