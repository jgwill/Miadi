import test from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import { decodeMonoF32, ffmpegDecodeArgs, probeTempo, tempoOfSamples } from "../dist/index.js"

let ffmpeg = true
try {
  execFileSync("ffmpeg", ["-version"], { stdio: "ignore" })
} catch {
  ffmpeg = "no ffmpeg on PATH"
}

/** A 16-bit PCM WAV: a click every beat at `bpm` over `seconds`, or a steady sine. */
function wav({ seconds = 8, rate = 44100, bpm = 120, sine = 0 } = {}) {
  const n = Math.round(seconds * rate)
  const data = Buffer.alloc(n * 2)
  const beat = Math.round((60 / bpm) * rate)
  for (let i = 0; i < n; i++) {
    let v = 0
    if (sine) v = 0.5 * Math.sin((2 * Math.PI * sine * i) / rate)
    else if (i % beat < 400) v = 0.9 * Math.sin((2 * Math.PI * 1000 * i) / rate) * (1 - (i % beat) / 400)
    data.writeInt16LE(Math.round(v * 32767), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write("RIFF", 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write("WAVEfmt ", 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write("data", 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test("ffmpeg is asked for mono 32-bit float on stdout, with no shell and no prompt", () => {
  assert.deepEqual(ffmpegDecodeArgs("/a/take.m4a", 44100), [
    "-nostdin", "-v", "error", "-i", "/a/take.m4a", "-f", "f32le", "-acodec", "pcm_f32le", "-ar", "44100", "-ac", "1", "pipe:1",
  ])
})

test("a recording decodes to its samples at the rate asked for", { skip: ffmpeg === true ? false : ffmpeg }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-decode-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, "a440.wav")
  await writeFile(file, wav({ seconds: 1, sine: 440 }))

  const { samples, sampleRate } = await decodeMonoF32(file)
  assert.equal(sampleRate, 44100)
  assert.equal(samples.length, 44100)
  assert.ok(samples instanceof Float32Array)
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  assert.ok(peak > 0.49 && peak < 0.51, `peak ${peak}`)

  const half = await decodeMonoF32(file, { sampleRate: 22050 })
  assert.equal(half.samples.length, 22050)

  await assert.rejects(decodeMonoF32(file, { maxSeconds: 0.5 }), /longer than 0.5 s/)
  await writeFile(path.join(dir, "noise.m4a"), "not audio")
  await assert.rejects(decodeMonoF32(path.join(dir, "noise.m4a")), /ffmpeg exited/)
  await assert.rejects(decodeMonoF32(dir), /Not a file/)
  await assert.rejects(decodeMonoF32(path.join(dir, "absent.m4a")))
})

test("a click track reads at its tempo, and audio without rhythm reads none", { skip: ffmpeg === true ? false : ffmpeg }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-tempo-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, "clicks.wav")
  await writeFile(file, wav({ seconds: 12, bpm: 120 }))
  assert.equal(await probeTempo(file), 120)
  await writeFile(path.join(dir, "slow.wav"), wav({ seconds: 12, bpm: 90 }))
  assert.equal(await probeTempo(path.join(dir, "slow.wav")), 90)
  assert.equal(await probeTempo(path.join(dir, "absent.m4a")), undefined)
})

test("tempoOfSamples answers undefined for nothing to read", () => {
  assert.equal(tempoOfSamples(new Float32Array(0)), undefined)
  assert.equal(tempoOfSamples([1, 2, 3]), undefined)
})

// Review of c7fb2a38, F4: a rate that is not a rate reads nothing, and a rate past music-tempo's window still reads.
test("tempoOfSamples reads nothing at a rate that is not one, and reads past 204.8 kHz", { skip: ffmpeg === true ? false : ffmpeg }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-tempo-rate-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, "clicks.wav")
  await writeFile(file, wav({ seconds: 10, bpm: 120 }))
  const { samples } = await decodeMonoF32(file)
  assert.equal(tempoOfSamples(samples, -44100), undefined)
  assert.equal(tempoOfSamples(samples, -100), undefined)
  assert.equal(tempoOfSamples(samples, Number.NaN), undefined)
  for (const rate of [210000, 250000]) {
    const resampled = await decodeMonoF32(file, { sampleRate: rate })
    assert.equal(tempoOfSamples(resampled.samples, rate), 120, `${rate} Hz`)
  }
})

// Review of c7fb2a38, F7: the refusal names the limit that was enforced.
test("a recording past the limit is refused with the limit that applied", { skip: ffmpeg === true ? false : ffmpeg }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-limit-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, "long.wav")
  execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "anullsrc=r=1000:cl=mono", "-t", "1805", "-c:a", "pcm_u8", file])
  for (const maxSeconds of [0, -1, undefined]) {
    await assert.rejects(decodeMonoF32(file, { sampleRate: 1000, maxSeconds }), /longer than 1800 s$/, `maxSeconds ${maxSeconds}`)
  }
  await assert.rejects(decodeMonoF32(file, { sampleRate: 1000, maxSeconds: 60 }), /longer than 60 s$/)
})
