// Ported from miadisabelle/gmtermux tests/songbird-capture.test.js (#51): the
// duration-weighted histogram and the key of a transcription. `detectKey` is
// @miadi/orpheus-measure's `keyOf`; the event builder is @miadi/orpheus-core's and
// is tested there.
import test from "node:test"
import assert from "node:assert/strict"

import { keyOf } from "@miadi/orpheus-measure/voice"
import { NOTE_NAMES, centsOffPitch, histogramOfNotes, keyFromNotes, micErrorMessage, pickRecorderFormat } from "../dist/index.js"

const sung = (midi, start, duration) => ({ midi, start, duration })

test("histogramOfNotes weights a note by its duration in hops", () => {
  const hist = histogramOfNotes([sung(60, 0, 0.46)])
  assert.equal(hist[0], 10) // 0.46 s / 0.046 s per hop
  assert.equal(hist.reduce((a, b) => a + b, 0), 10)
})

test("histogramOfNotes gives even the shortest note one vote and folds octaves", () => {
  const hist = histogramOfNotes([sung(60, 0, 0.001), sung(72, 1, 0.001), sung(-3, 2, 1)])
  assert.equal(hist[0], 2) // C4 and C5 in the same bin; the invalid pitch skipped
})

test("detectKey shrugs at fewer than five observations", () => {
  const hist = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  hist[0] = 4
  assert.equal(keyOf(hist), null)
})

test("keyFromNotes hears a C major scale as C major", () => {
  const scale = [60, 62, 64, 65, 67, 69, 71].map((m, i) => sung(m, i * 0.5, 0.4))
  const result = keyFromNotes(scale)
  assert.ok(result, "a seven-note scale is enough to call")
  assert.equal(result.key, "C major")
  assert.ok(result.confidence > 50)
})

test("keyFromNotes hears an A harmonic-minor phrase as A minor", () => {
  const phrase = [57, 59, 60, 62, 64, 65, 68, 69].map((m, i) => sung(m, i * 0.5, 0.4))
  const result = keyFromNotes(phrase)
  assert.ok(result)
  assert.equal(result.key, "A minor")
})

test("keyFromNotes returns null for an empty transcription", () => {
  assert.equal(keyFromNotes([]), null)
  assert.equal(keyFromNotes(null), null)
})

test("pickRecorderFormat admits Node has no recorder", () => {
  assert.equal(pickRecorderFormat(), null)
})

test("pickRecorderFormat asks for mp4 first where the browser records it", () => {
  globalThis.MediaRecorder = { isTypeSupported: (mime) => mime === "audio/webm" || mime === "audio/mp4" }
  try {
    assert.deepEqual(pickRecorderFormat(), { mime: "audio/mp4", ext: ".m4a" })
    globalThis.MediaRecorder = { isTypeSupported: (mime) => mime === "audio/webm" }
    assert.deepEqual(pickRecorderFormat(), { mime: "audio/webm", ext: ".webm" })
  } finally {
    delete globalThis.MediaRecorder
  }
})

test("micErrorMessage names the permission case", () => {
  assert.match(micErrorMessage({ name: "NotAllowedError" }), /Permission denied/)
  assert.match(micErrorMessage({ name: "SomethingElse", message: "boom" }), /boom/)
})

test("NOTE_NAMES is the twelve-tone row the histogram is built over", () => {
  assert.equal(NOTE_NAMES.length, 12)
  assert.equal(NOTE_NAMES[0], "C")
  assert.equal(NOTE_NAMES[9], "A")
})

test("centsOffPitch reads a note's frequency against its center", () => {
  assert.equal(centsOffPitch({ midi: 69, hzMean: 440 }), 0)
  assert.equal(centsOffPitch({ midi: 69, hzMean: 445 }), 20)
  assert.equal(centsOffPitch({ midi: 69 }), 0)
})
