/**
 * The piano a person hears: six sine waves over each note and the noise of the hammer.
 *
 * From the Playground page of miadisabelle/gmtermux (`web/pixel/views/playground.js`, `playPianoNote`). There each note
 * went to the speaker by itself, so a chord could go over what a speaker takes. Here they meet in one limiter.
 */

const HARMONICS = [1, 0.4, 0.2, 0.12, 0.06, 0.03]
/** How long a note rings when nobody lets go of it, in seconds: a low one longer than a high one. */
const ringOf = (note: number) => Math.min(12, Math.max(1.2, 8 * 2 ** ((60 - note) / 24)))
const MOST_VOICES = 32
const SILENT = 0.0001

export const frequencyOf = (note: number): number => 440 * 2 ** ((note - 69) / 12)

interface Voice { note: number; from: number; gain: GainNode; sources: AudioScheduledSourceNode[]; ended: boolean }

export interface Piano {
  /** Begin a note, now or at a time of the context's clock. */
  start(note: number, velocity: number, at?: number): void
  /** Let go of it. */
  stop(note: number, at?: number): void
  /** End all of them, those that are to come too. */
  silence(): void
}

export function createPiano(context: AudioContext): Piano {
  const limiter = context.createDynamicsCompressor(), out = context.createGain()
  limiter.threshold.value = -24
  limiter.ratio.value = 12
  limiter.attack.value = 0.001
  limiter.release.value = 0.15
  // A compressor gives back loudness of its own, and ten notes went over 1 without this.
  out.gain.value = 0.7
  limiter.connect(out).connect(context.destination)
  let voices: Voice[] = [], hammer: AudioBuffer | null = null

  const noise = () => {
    if (hammer) return hammer
    hammer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.03), context.sampleRate)
    const data = hammer.getChannelData(0)
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1
    return hammer
  }

  function end(voice: Voice, at: number, seconds: number) {
    if (voice.ended) return
    voice.ended = true
    const from = Math.max(at, voice.from + 0.006, context.currentTime)
    voice.gain.gain.cancelScheduledValues(from)
    voice.gain.gain.setTargetAtTime(SILENT, from, seconds / 4)
    for (const source of voice.sources) source.stop(from + seconds * 1.5)
  }

  return {
    start(note, velocity, at = context.currentTime) {
      const from = Math.max(at, context.currentTime), loud = (Math.min(127, Math.max(1, velocity)) / 127) * 0.32, ring = ringOf(note)
      const sounding = voices.filter((voice) => !voice.ended)
      if (sounding.length >= MOST_VOICES) end(sounding[0]!, from, 0.05)
      const gain = context.createGain(), voice: Voice = { note, from, gain, sources: [], ended: false }
      gain.connect(limiter)
      HARMONICS.forEach((amount, i) => {
        const frequency = frequencyOf(note) * (i + 1)
        if (frequency > context.sampleRate / 2) return
        const wave = context.createOscillator(), share = context.createGain(), top = loud * amount
        wave.frequency.value = frequency
        share.gain.setValueAtTime(SILENT, from)
        share.gain.linearRampToValueAtTime(top, from + 0.005)
        share.gain.exponentialRampToValueAtTime(Math.max(SILENT, top * 0.6), from + 0.1)
        // A higher harmonic is gone sooner.
        share.gain.exponentialRampToValueAtTime(SILENT, from + ring / (1 + i * 0.5))
        wave.connect(share).connect(gain)
        wave.start(from)
        wave.stop(from + ring + 0.1)
        voice.sources.push(wave)
      })
      const knock = context.createBufferSource(), band = context.createBiquadFilter(), soft = context.createGain()
      knock.buffer = noise()
      band.type = 'bandpass'
      band.frequency.value = Math.min(frequencyOf(note) * 4, 8000)
      soft.gain.value = loud * 0.25
      knock.connect(band).connect(soft).connect(gain)
      knock.start(from)
      voices.push(voice)
      voice.sources[0]?.addEventListener('ended', () => { voices = voices.filter((other) => other !== voice); gain.disconnect() })
    },
    stop(note, at = context.currentTime) {
      for (const voice of voices) if (voice.note === note && !voice.ended && voice.from <= at) end(voice, at, 0.25)
    },
    silence() {
      const now = context.currentTime
      for (const voice of voices) {
        voice.ended = true
        voice.gain.gain.cancelScheduledValues(now)
        voice.gain.gain.setTargetAtTime(SILENT, now, 0.015)
        for (const source of voice.sources) source.stop(now + 0.1)
      }
    },
  }
}
