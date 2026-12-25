/**
 * A recording as samples, and its tempo read from them.
 *
 * `decodeMonoF32` decodes any audio or video file ffmpeg reads to mono 32-bit
 * float samples. It is the one decoder behind gmtermux's BPM probe
 * (`web/pixel/compositions/bpm.js`) and its pitch pipeline
 * (`web/lib/nyro/extract.js`), which ran the same command twice. The samples
 * feed `@miadi/orpheus-measure/voice` (pitch, notes) and `tempoOfSamples` here.
 *
 * The tempo reader stays in this package and not in `@miadi/orpheus-measure`, whose
 * law is to depend on nothing but the atelier: it is `music-tempo` (Simon
 * Dixon's beat tracking), the library gmtermux's probe used, so a take reads
 * the same tempo it read there.
 */

import { spawn } from "node:child_process"
import { promises as fs } from "node:fs"
import MusicTempo from "music-tempo"
import { FFMPEG_BINARY } from "./ffmpeg.js"

export interface DecodeOptions {
  /** Default 44100. */
  sampleRate?: number
  ffmpegPath?: string
  /** Longer recordings are refused rather than held in memory. Default 1800 s. */
  maxSeconds?: number
}

export interface DecodedAudio {
  samples: Float32Array
  sampleRate: number
}

/** ffmpeg's arguments: any input, mono, 32-bit float, little-endian, on stdout. */
export function ffmpegDecodeArgs(filePath: string, sampleRate: number): string[] {
  return ["-nostdin", "-v", "error", "-i", filePath, "-f", "f32le", "-acodec", "pcm_f32le", "-ar", String(sampleRate), "-ac", "1", "pipe:1"]
}

/** Decode a recording to mono float samples. Rejects when ffmpeg cannot read it or it runs past `maxSeconds`. */
export async function decodeMonoF32(filePath: string, options: DecodeOptions = {}): Promise<DecodedAudio> {
  const sampleRate = Number.isInteger(options.sampleRate) && options.sampleRate! > 0 ? options.sampleRate! : 44100
  const maxSeconds = options.maxSeconds && options.maxSeconds > 0 ? options.maxSeconds : 1800
  const limit = Math.floor(maxSeconds * sampleRate * 4)
  const stat = await fs.stat(filePath)
  if (!stat.isFile()) throw new Error(`Not a file: ${filePath}`)

  return new Promise((resolve, reject) => {
    const child = spawn(options.ffmpegPath ?? FFMPEG_BINARY, ffmpegDecodeArgs(filePath, sampleRate), {
      stdio: ["ignore", "pipe", "pipe"],
    })
    const chunks: Buffer[] = []
    let bytes = 0
    let refused = false
    let stderr = ""
    child.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.length
      if (bytes > limit) {
        refused = true
        child.kill("SIGKILL")
        return
      }
      chunks.push(chunk)
    })
    child.stderr.on("data", (chunk: Buffer) => {
      if (stderr.length < 2000) stderr += chunk.toString("utf8")
    })
    child.on("error", (error) => reject(new Error(`ffmpeg could not start: ${error.message}`)))
    child.on("close", (code) => {
      if (refused) return reject(new Error(`Recording is longer than ${maxSeconds} s`))
      if (code !== 0) return reject(new Error(`ffmpeg exited with code ${code}${stderr ? `: ${stderr.trim().split("\n")[0]}` : ""}`))
      const buffer = Buffer.concat(chunks)
      // A copy, so the samples start on a 4-byte boundary whatever pool the buffer came from.
      const samples = new Float32Array(Math.floor(buffer.length / 4))
      new Uint8Array(samples.buffer).set(buffer.subarray(0, samples.length * 4))
      resolve({ samples, sampleRate })
    })
  })
}

/**
 * The tempo of mono samples in beats per minute, rounded, or undefined when
 * there is too little or no rhythm to read. `music-tempo` reads in 10 ms steps;
 * its hop is scaled to the sample rate given.
 */
export function tempoOfSamples(samples: Float32Array, sampleRate = 44100): number | undefined {
  if (!(samples instanceof Float32Array) || samples.length === 0) return undefined
  if (!Number.isFinite(sampleRate) || sampleRate < 100) return undefined
  const hopSize = Math.round(sampleRate * 0.01)
  // music-tempo's FFT window is 2048 samples and must hold a hop; past ~204.8 kHz it grows, a power of two.
  const bufferSize = hopSize < 2048 ? 2048 : 2 ** Math.ceil(Math.log2(hopSize * 2))
  const params = sampleRate === 44100 ? undefined : { hopSize, bufferSize, timeStep: hopSize / sampleRate }
  try {
    const tempo = Number(new MusicTempo(samples, params).tempo)
    return Number.isFinite(tempo) && tempo > 0 ? Math.round(tempo) : undefined
  } catch {
    return undefined
  }
}

/** Decode a recording and read its tempo: gmtermux's `detectBPM`. Undefined when it cannot be read. */
export async function probeTempo(filePath: string, options: DecodeOptions = {}): Promise<number | undefined> {
  try {
    const { samples, sampleRate } = await decodeMonoF32(filePath, options)
    return tempoOfSamples(samples, sampleRate)
  } catch {
    return undefined
  }
}
