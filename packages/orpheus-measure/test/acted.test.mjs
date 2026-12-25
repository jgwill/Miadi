import assert from "node:assert/strict"
import { test } from "node:test"

import { verifyActed, formatActedVerdict, DEFAULT_ACTED_SECONDS_TOLERANCE } from "../dist/acted.js"
import { decodeWav, UnsupportedWav } from "../dist/audio.js"
import * as root from "../dist/index.js"

// --------------------------------------------------------------------------
// a clip and its record, built here so no person's voice is a fixture
// --------------------------------------------------------------------------

const RATE = 24000

/** A sine, `seconds` long. `amplitude` 0 is digital silence. */
function tone(seconds, amplitude = 0.3, hz = 220) {
  const n = Math.round(seconds * RATE)
  const samples = new Float64Array(n)
  for (let i = 0; i < n; i += 1) samples[i] = amplitude * Math.sin((2 * Math.PI * hz * i) / RATE)
  return samples
}

/** A mono WAV: 16-bit PCM by default, IEEE float 32 or 64 on request. */
function wav(samples, { float = 0 } = {}) {
  const width = float ? float / 8 : 2
  const dataLen = samples.length * width
  const bytes = new Uint8Array(44 + dataLen)
  const view = new DataView(bytes.buffer)
  const ascii = (at, text) => [...text].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
  ascii(0, "RIFF")
  view.setUint32(4, 36 + dataLen, true)
  ascii(8, "WAVE")
  ascii(12, "fmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, float ? 3 : 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * width, true)
  view.setUint16(32, width, true)
  view.setUint16(34, width * 8, true)
  ascii(36, "data")
  view.setUint32(40, dataLen, true)
  for (let i = 0; i < samples.length; i += 1) {
    const at = 44 + i * width
    if (float === 32) view.setFloat32(at, samples[i], true)
    else if (float === 64) view.setFloat64(at, samples[i], true)
    else view.setInt16(at, Math.round(samples[i] * 32767), true)
  }
  return bytes
}

const ada = { person: "Ada", given: "2026-11-23", scope: "my own projects" }

/** The record the engine writes beside a wav, for a 2.5 s clip. */
const record = (over = {}) => ({
  ok: true,
  voice: "ada-en",
  person: "Ada",
  lang: "en",
  engine: "turbo",
  script: "[chuckle] Oh, you caught me. [sigh]",
  engine_text: "[chuckle] Oh, you caught me. [sigh]",
  clean_text: "Oh, you caught me.",
  tags: ["chuckle", "sigh"],
  audio_seconds: 2.5,
  consent: ada,
  ...over,
})

const clip = wav(tone(2.5))
const failedNames = (verdict) => verdict.failed.map((f) => f.claim)

// --------------------------------------------------------------------------
// a clip that is what its record says
// --------------------------------------------------------------------------

test("a clip that matches its record holds the four claims the record makes", () => {
  const verdict = verifyActed(clip, record())
  assert.equal(verdict.ok, true)
  assert.deepEqual(verdict.checked, ["tags", "cleanText", "seconds", "consent"])
  assert.deepEqual(verdict.failed, [])
  assert.ok(Math.abs(verdict.seconds - 2.5) < 1e-9)
})

test("the tags line says what it did and did not establish", () => {
  const verdict = verifyActed(clip, record())
  const tags = verdict.findings.find((f) => f.claim === "tags")
  assert.match(tags.detail, /\[chuckle\] \[sigh\]/)
  assert.match(tags.detail, /handed over, not listened for/)
})

test("a script with no tag holds, and says there was none", () => {
  const verdict = verifyActed(
    clip,
    record({ script: "Bon, on continue.", engine_text: "Bon, on continue.", clean_text: "Bon, on continue.", tags: [], engine: "multilingual" }),
  )
  assert.equal(verdict.ok, true)
  assert.match(verdict.findings[0].detail, /no tag/)
})

// --------------------------------------------------------------------------
// I1: a tag dropped, a tag spoken, a tag the engine does not act out
// --------------------------------------------------------------------------

test("a tag in the script that the record does not list is a failed claim", () => {
  const verdict = verifyActed(clip, record({ tags: ["chuckle"] }))
  assert.deepEqual(failedNames(verdict), ["tags"])
  assert.match(verdict.failed[0].detail, /script has \[chuckle\] \[sigh\] and the record lists \[chuckle\]/)
})

test("tags out of order are not the same tags", () => {
  const verdict = verifyActed(clip, record({ tags: ["sigh", "chuckle"] }))
  assert.deepEqual(failedNames(verdict), ["tags"])
})

test("a text handed to the engine that is not the script fails, even with the tags right", () => {
  const verdict = verifyActed(clip, record({ engine_text: "Oh, you caught me." }))
  assert.deepEqual(failedNames(verdict), ["tags"])
  assert.match(verdict.failed[0].detail, /not the script's/)
})

test("a bracket left in the tagless text is a tag on its way to a transcript", () => {
  const verdict = verifyActed(clip, record({ clean_text: "[chuckle] Oh, you caught me." }))
  assert.deepEqual(failedNames(verdict), ["cleanText"])
  assert.match(verdict.failed[0].detail, /bracket/)
})

test("a clip that exists for a script the engine refuses is reported as that", () => {
  const verdict = verifyActed(clip, record({ script: "Hello [sigh" }))
  assert.ok(failedNames(verdict).includes("tags"))
  assert.match(verdict.failed[0].detail, /engine refuses, and a clip exists/)
})

test("a record with no script cannot show what was asked", () => {
  const { script, ...rest } = record()
  const verdict = verifyActed(clip, rest)
  assert.ok(failedNames(verdict).includes("tags"))
})

test("the engine's tag set is checked only when the caller names it", () => {
  const whisper = record({
    script: "[whisper] Hello.", engine_text: "[whisper] Hello.", clean_text: "Hello.", tags: ["whisper"],
  })
  const unasked = verifyActed(clip, whisper)
  assert.equal(unasked.checked.includes("allowedTags"), false, "no set given, so not checked")
  assert.equal(unasked.ok, true)

  const asked = verifyActed(clip, whisper, { allowedTags: ["laugh", "sigh"] })
  assert.deepEqual(failedNames(asked), ["allowedTags"])
  assert.match(asked.failed[0].detail, /turbo does not act out \[whisper\]/)
})

test("an engine that takes no tags fails any tagged record", () => {
  const verdict = verifyActed(clip, record({ engine: "multilingual" }), { allowedTags: [] })
  assert.deepEqual(failedNames(verdict), ["allowedTags"])
})

// --------------------------------------------------------------------------
// the wav itself: its length, and silence
// --------------------------------------------------------------------------

test("a wav that is not as long as the record states is not the file described", () => {
  const verdict = verifyActed(wav(tone(1.0)), record())
  assert.deepEqual(failedNames(verdict), ["seconds"])
  assert.match(verdict.failed[0].detail, /states 2\.5 s and the clip is 1\.00 s/)
})

test("the record's rounding to a hundredth is inside the default tolerance", () => {
  assert.equal(DEFAULT_ACTED_SECONDS_TOLERANCE, 0.02)
  const verdict = verifyActed(wav(tone(2.504)), record())
  assert.equal(verdict.ok, true)
  const wide = verifyActed(wav(tone(2.6)), record(), { secondsTolerance: 0.2 })
  assert.equal(wide.ok, true)
})

test("a record that states no length fails the length claim", () => {
  const { audio_seconds, ...rest } = record()
  assert.deepEqual(failedNames(verifyActed(clip, rest)), ["seconds"])
})

test("silence passes until the caller gives a floor, and then fails it", () => {
  const silent = wav(tone(2.5, 0))
  const unasked = verifyActed(silent, record())
  assert.equal(unasked.ok, true, "no floor was given, so loudness was not checked")
  assert.equal(unasked.checked.includes("audible"), false)
  assert.equal(unasked.rmsDb, -Infinity)

  const asked = verifyActed(silent, record(), { minRmsDb: -50 })
  assert.deepEqual(failedNames(asked), ["audible"])
  assert.match(asked.failed[0].detail, /digital silence/)
})

test("a sounding clip reports its level and holds a floor under it", () => {
  // A sine of amplitude 0.3 has an RMS of 0.3 / sqrt(2), which is -13.47 dBFS.
  const verdict = verifyActed(clip, record(), { minRmsDb: -50 })
  assert.equal(verdict.ok, true)
  assert.ok(Math.abs(verdict.rmsDb - -13.47) < 0.05, `rmsDb was ${verdict.rmsDb}`)
})

// --------------------------------------------------------------------------
// I2: consent
// --------------------------------------------------------------------------

test("a record with no consent fails, whatever else holds", () => {
  const verdict = verifyActed(clip, record({ consent: null }))
  assert.deepEqual(failedNames(verdict), ["consent"])
  assert.match(verdict.failed[0].detail, /no consent recorded for Ada's voice/)
})

test("a consent given by someone else fails", () => {
  const verdict = verifyActed(clip, record({ consent: { ...ada, person: "Grace" } }))
  assert.deepEqual(failedNames(verdict), ["consent"])
})

// --------------------------------------------------------------------------
// IEEE float: what torchaudio writes for a float tensor on some backends
// --------------------------------------------------------------------------

test("a float WAV is read when asked for, and refused by default as before", () => {
  const float32 = wav(tone(2.5), { float: 32 })
  assert.throws(() => decodeWav(float32), UnsupportedWav, "the default refusal is unchanged")
  const read = decodeWav(float32, { float: true })
  assert.equal(read.rate, RATE)
  assert.equal(read.samples.length, Math.round(2.5 * RATE))
})

test("a clip saved as 32 or 64-bit float holds the same claims as one saved as PCM", () => {
  for (const float of [32, 64]) {
    const verdict = verifyActed(wav(tone(2.5), { float }), record(), { minRmsDb: -50 })
    assert.equal(verdict.ok, true, `float ${float}`)
    assert.ok(Math.abs(verdict.rmsDb - -13.47) < 0.05, `float ${float} rmsDb ${verdict.rmsDb}`)
  }
})

test("bytes that are not a WAV have no verdict", () => {
  assert.throws(() => verifyActed(new Uint8Array(64), record()), UnsupportedWav)
})

// --------------------------------------------------------------------------
// printing, and the package surface
// --------------------------------------------------------------------------

test("the printed verdict names each claim and counts the failures", () => {
  const held = formatActedVerdict(verifyActed(clip, record()))
  assert.match(held, /all 4 claim\(s\) held/)
  const failed = formatActedVerdict(verifyActed(clip, record({ consent: null })))
  assert.match(failed, / FAIL  consent/)
  assert.match(failed, /1 of 4 claim\(s\) failed/)
})

test("the root export carries the clip reader", () => {
  assert.equal(typeof root.verifyActed, "function")
  assert.equal(typeof root.formatActedVerdict, "function")
  assert.equal(typeof root.acted.verifyActed, "function")
})
