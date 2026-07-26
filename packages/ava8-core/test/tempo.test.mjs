import assert from "node:assert/strict"
import test from "node:test"

import { ava8Config, clampTempo, tempoLimits, tempoName } from "../dist/index.js"

test("tempoLimits matches Ava8/lib/config.json audio.tempoLimits", () => {
  assert.deepEqual(tempoLimits, { min: 40, max: 240 })
  assert.deepEqual(ava8Config.audio.tempoLimits, { min: 40, max: 240 })
})

test("tempoName lands on the correct side of every configured boundary", () => {
  // The pairs the absorption contract names. Each range's own `max` belongs to it.
  assert.equal(tempoName(59), "Largo")
  assert.equal(tempoName(60), "Adagio")
  assert.equal(tempoName(75), "Adagio")
  assert.equal(tempoName(76), "Andante")
  assert.equal(tempoName(107), "Andante")
  assert.equal(tempoName(108), "Moderato")
  assert.equal(tempoName(119), "Moderato")
  assert.equal(tempoName(120), "Allegro")
  assert.equal(tempoName(167), "Allegro")
  assert.equal(tempoName(168), "Vivace")
  assert.equal(tempoName(199), "Vivace")
  assert.equal(tempoName(200), "Presto")
})

test("tempoName agrees with the configured ranges across the whole span", () => {
  const ranges = ava8Config.audio.tempoRanges
  const expected = [
    ["Largo", ranges.largo],
    ["Adagio", ranges.adagio],
    ["Andante", ranges.andante],
    ["Moderato", ranges.moderato],
    ["Allegro", ranges.allegro],
    ["Vivace", ranges.vivace],
    ["Presto", ranges.presto],
  ]

  for (const [name, range] of expected) {
    assert.equal(tempoName(range.min), name, `${range.min} bpm should be ${name}`)
    assert.equal(tempoName(range.max), name, `${range.max} bpm should be ${name}`)
  }
})

test("tempoName covers the extremes and the configured default", () => {
  assert.equal(tempoName(tempoLimits.min), "Largo")
  assert.equal(tempoName(tempoLimits.max), "Presto")
  assert.equal(tempoName(ava8Config.defaults.tempo), "Andante", "84 bpm, the app default")
})

test("tempoName clamps before naming, so out-of-range input still names a tempo", () => {
  assert.equal(tempoName(1), "Largo")
  assert.equal(tempoName(10_000), "Presto")
})

test("clampTempo folds values into the limits", () => {
  assert.equal(clampTempo(39), 40)
  assert.equal(clampTempo(0), 40)
  assert.equal(clampTempo(-120), 40)
  assert.equal(clampTempo(241), 240)
  assert.equal(clampTempo(10_000), 240)
  assert.equal(clampTempo(40), 40)
  assert.equal(clampTempo(240), 240)
  assert.equal(clampTempo(84), 84)
})

test("clampTempo falls back to the default tempo on non-finite input", () => {
  assert.equal(clampTempo(Number.NaN), 84)
  assert.equal(clampTempo(Number.POSITIVE_INFINITY), 84)
  assert.equal(clampTempo(undefined), 84)
})
