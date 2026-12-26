import assert from "node:assert/strict"
import test from "node:test"

import { formatVerdict, midi, verify } from "../dist/index.js"

/** A format-0 file from `[beat, pitch, beats]` notes, at any division. */
function smf(notes, { division = 480, channel = 0, meter } = {}) {
  const events = []
  if (meter) events.push([0, 0, [0xff, 0x58, 4, meter[0], Math.log2(meter[1]), 24, 8]])
  for (const [beat, pitch, length = 1] of notes) {
    const on = Math.round(beat * division)
    events.push([on, 2, [0x90 | channel, pitch, 80]], [on + Math.round(length * division), 1, [0x80 | channel, pitch, 0]])
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const body = []
  let last = 0
  for (const [tick, , bytes] of events) {
    let delta = tick - last
    last = tick
    const groups = [delta & 0x7f]
    while ((delta >>= 7)) groups.unshift((delta & 0x7f) | 0x80)
    body.push(...groups, ...bytes)
  }
  body.push(0, 0xff, 0x2f, 0)
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
  return Uint8Array.from([
    0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, 0, 0, 1, division >> 8, division & 255,
    0x4d, 0x54, 0x72, 0x6b, ...u32(body.length), ...body,
  ])
}

const PIECE = [[0, 60], [1, 62], [2, 64], [3, 65], [4, 67], [5, 69], [6, 71], [7, 72]]

test("the same music played with small delays keeps every note", () => {
  const delays = [0.03, -0.02, 0.04, 0.01, -0.04, 0.02, 0.049, 0]
  const played = smf(PIECE.map(([beat, pitch], i) => [Math.max(0, beat + delays[i]), pitch, 0.8]), { division: 960, channel: 3 })
  const source = smf(PIECE)

  assert.equal(verify(played, { source }).ok, true, "in order, these are the same pitches")
  const kept = midi.keepsNotes(source, played)
  assert.deepEqual(kept, { source: 8, kept: 8, missing: [], added: 0 })
})

test("two notes of a chord struck apart are still kept, where --source stops", () => {
  const source = smf([[0, 60], [0, 64], [0, 67], [1, 65]])
  const played = smf([[0.03, 60], [0.01, 64], [0, 67], [1, 65]])
  assert.equal(verify(played, { source }).ok, false)
  const verdict = verify(played, { keeps: source })
  assert.deepEqual([verdict.ok, verdict.checked], [true, ["keeps"]])
})

test("a continued piece keeps the old notes and counts the new ones", () => {
  const continued = smf([...PIECE, [0, 48, 4], [8, 74], [9, 76]])
  const verdict = verify(continued, { keeps: smf(PIECE) })
  assert.equal(verdict.ok, true)
  assert.deepEqual(verdict.checked, ["keeps"])
  assert.equal(verdict.findings[0].found.added, 3)
  assert.match(formatVerdict(verdict), /all 8 notes of the source are still there, and 3 are new/)
})

test("one old note changed on purpose is named, with where it was", () => {
  const changed = PIECE.map(([beat, pitch]) => [beat, beat === 5 ? 70 : pitch])
  const verdict = verify(smf(changed), { keeps: smf(PIECE) })
  assert.equal(verdict.ok, false)
  assert.deepEqual(verdict.findings[0].found, {
    source: 8,
    kept: 7,
    missing: [{ pitch: 69, name: "A4", beat: 5, bar: 2, beatInBar: 2 }],
    added: 1,
  })
  assert.match(verdict.findings[0].detail, /1 of the 8 notes of the source is missing: A4 at bar 2, beat 2\. 1 is new\./)
})

test("the place of a missing note follows the meter of the source", () => {
  const verdict = midi.keepsNotes(smf(PIECE, { meter: [6, 8] }), smf(PIECE.slice(0, 7)))
  // 6/8 holds three quarter notes, and its beat is written in eighths: beat 7 is the third eighth of bar 3.
  assert.deepEqual(verdict.missing, [{ pitch: 72, name: "C5", beat: 7, bar: 3, beatInBar: 3 }])
})

test("one note of the piece answers for one note of the source, never for two", () => {
  const twice = smf([[0, 60], [0, 60], [1, 62]], { division: 480 })
  const once = smf([[0, 60], [1, 62]])
  assert.equal(midi.keepsNotes(twice, once).missing.length, 1)
  assert.equal(midi.keepsNotes(once, twice).added, 1)
})

test("a note moved by more than the tolerance is missing, and the tolerance can be given", () => {
  const source = smf(PIECE)
  const late = smf(PIECE.map(([beat, pitch]) => [beat === 3 ? 3.2 : beat, pitch]))
  assert.equal(midi.keepsNotes(source, late).missing.length, 1)
  assert.equal(midi.keepsNotes(source, late, 0.25).missing.length, 0)
  assert.equal(verify(late, { keeps: source, keepsTolerance: 0.25 }).ok, true)
})

test("many missing notes are listed up to ten, and counted", () => {
  const long = Array.from({ length: 30 }, (_, i) => [i, 60 + (i % 12)])
  const verdict = verify(smf(long.slice(0, 5)), { keeps: smf(long) })
  assert.equal(verdict.findings[0].found.missing.length, 25)
  assert.match(verdict.findings[0].detail, /25 of the 30 notes of the source are missing: .*; and 15 more\./)
})

test("a source with no note, or with no beats, keeps nothing and does not pass", () => {
  assert.equal(verify(smf(PIECE), { keeps: smf([]) }).ok, false)
  assert.match(verify(smf(PIECE), { keeps: smf([]) }).findings[0].detail, /has no note/)

  const smpte = smf(PIECE)
  smpte[12] = 0xe7
  assert.throws(() => midi.keepsNotes(smpte, smf(PIECE)), /SMPTE/)
  const verdict = verify(smf(PIECE), { keeps: smpte })
  assert.equal(verdict.ok, false)
  assert.match(verdict.findings[0].detail, /SMPTE/)
})
