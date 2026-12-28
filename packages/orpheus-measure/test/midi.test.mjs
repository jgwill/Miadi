// Every expectation below was first run through atelier_midi.py on the same
// bytes and matched field for field. When one of these numbers changes, the
// port has drifted from the Python that decided the atelier's questions — that
// is the failure, not the assertion.

import { test } from "node:test"
import assert from "node:assert/strict"

import {
  read,
  registers,
  bandOccupancy,
  pitchClasses,
  modePurity,
  samePitches,
  keepsNotes,
  drumPositions,
  ticksPerBeat,
  tickToSeconds,
  pitchName,
  compareNotes,
  DRUM_CHANNEL,
} from "../dist/midi.js"

// --------------------------------------------------------------------------
// a byte builder, so every fixture is readable in the test that uses it
// --------------------------------------------------------------------------

const vlq = (n) => {
  const out = [n & 0x7f]
  let v = n >>> 7
  while (v) {
    out.unshift((v & 0x7f) | 0x80)
    v >>>= 7
  }
  return out
}
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u16 = (n) => [(n >>> 8) & 255, n & 255]

/** `events` is `[deltaTicks, [statusAndData...]]`; end-of-track is appended. */
const track = (events) => {
  const body = events.flatMap(([d, b]) => [...vlq(d), ...b]).concat([0x00, 0xff, 0x2f, 0x00])
  return [0x4d, 0x54, 0x72, 0x6b, ...u32(body.length), ...body]
}
const smf = (format, division, tracks) =>
  new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32(6),
    ...u16(format), ...u16(tracks.length), ...u16(division),
    ...tracks.flat(),
  ])

const TEMPO_120 = [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20] // 500000 us/quarter
const meter = (num, denLog2) => [0xff, 0x58, 0x04, num, denLog2, 24, 8]
const name = (text) => [0xff, 0x03, text.length, ...[...text].map((c) => c.charCodeAt(0))]

const tuple = (n) => [n.startTick, n.endTick, n.pitch, n.velocity, n.channel, n.track]

// --------------------------------------------------------------------------
// the read
// --------------------------------------------------------------------------

test("format 0: one track carries melody, drums, tempo and meter", () => {
  const bytes = smf(0, 480, [
    track([
      [0, TEMPO_120],
      [0, meter(4, 2)],
      [0, name("solo")],
      [0, [0x90, 60, 100]],
      [0, [0x99, 36, 110]],
      [10, [0x89, 36, 0]],
      [470, [0x80, 60, 0]],
      [0, [0x90, 64, 90]],
      [480, [0x80, 64, 0]],
    ]),
  ])
  const m = read(bytes, "f0.mid")
  assert.equal(m.format, 0)
  assert.equal(m.nTracks, 1)
  assert.equal(m.division, 480)
  assert.equal(ticksPerBeat(m.division), 480)
  assert.equal(m.unclosed, 0)
  assert.equal(m.path, "f0.mid")
  assert.equal(m.trackNames.get(0), "solo")
  assert.equal(m.notes.length, 3)
  // both start at tick 0 in track 0, so channel decides: 0 before the drum 9
  assert.deepEqual(m.notes.map(tuple), [
    [0, 480, 60, 100, 0, 0],
    [0, 10, 36, 110, 9, 0],
    [480, 960, 64, 90, 0, 0],
  ])
  assert.equal(m.tempos.length, 1)
  assert.equal(m.tempos[0].usecPerQuarter, 500000)
  assert.equal(m.tempos[0].bpm, 120)
  assert.deepEqual(
    m.timeSignatures.map((t) => [t.tick, t.numerator, t.denominator]),
    [[0, 4, 4]],
  )
  // 960 ticks at 480 tpb is two quarters, and at 120 bpm that is one second
  assert.equal(tickToSeconds(960, m.division, m.tempos), 1)
})

test("format 1: a conductor track plus two voices, read per track", () => {
  const bytes = smf(1, 96, [
    track([[0, TEMPO_120], [0, meter(3, 2)]]),
    track([[0, name("haut")], [0, [0x90, 72, 80]], [96, [0x80, 72, 0]]]),
    track([[0, name("bas")], [0, [0x91, 48, 70]], [192, [0x81, 48, 0]]]),
  ])
  const m = read(bytes)
  assert.equal(m.format, 1)
  assert.equal(m.nTracks, 3)
  assert.equal(m.notes.length, 2)
  assert.deepEqual([...m.trackNames], [[1, "haut"], [2, "bas"]])

  const r = registers(m.notes)
  assert.deepEqual([...r.tracks.keys()], [1, 2])
  assert.deepEqual(r.tracks.get(1), {
    min: 72, max: 72, count: 1, span: 0, channels: [0], pitches: [72],
  })
  assert.deepEqual(r.tracks.get(2), {
    min: 48, max: 48, count: 1, span: 0, channels: [1], pitches: [48],
  })
  // the tracks do not meet: high < low, so the overlap is zero semitones
  assert.deepEqual(r.overlaps, [
    { a: 1, b: 2, low: 72, high: 48, semitones: 0, sharedPitches: [] },
  ])
})

test("running status: bare data pairs inherit the last status byte", () => {
  const bytes = smf(1, 96, [
    track([
      [0, [0x90, 60, 80]],
      [48, [62, 80]],
      [48, [64, 80]],
      [48, [60, 0]],
      [0, [62, 0]],
      [0, [64, 0]],
      [24, [67, 70]],
      [96, [67, 0]],
    ]),
  ])
  const m = read(bytes)
  assert.equal(m.unclosed, 0)
  assert.deepEqual(m.notes.map(tuple), [
    [0, 144, 60, 80, 0, 0],
    [48, 144, 62, 80, 0, 0],
    [96, 144, 64, 80, 0, 0],
    [168, 264, 67, 70, 0, 0],
  ])
  // a bare data pair with no status byte ever seen is not recoverable
  assert.throws(
    () => read(smf(0, 96, [track([[0, [60, 80]]])])),
    /running status with no preceding status byte/,
  )
})

test("note-on with velocity 0 pairs as a note-off, alongside a real 0x80", () => {
  const bytes = smf(0, 240, [
    track([
      [0, [0x90, 72, 64]],
      [120, [0x90, 72, 0]],
      [0, [0x90, 74, 64]],
      [120, [0x80, 74, 40]],
    ]),
  ])
  const m = read(bytes)
  assert.equal(m.unclosed, 0)
  assert.deepEqual(m.notes.map(tuple), [
    [0, 120, 72, 64, 0, 0],
    [120, 240, 74, 64, 0, 0],
  ])
})

test("hanging notes are closed at the last tick and counted in unclosed", () => {
  // two note-ons on the same key, one note-off: FIFO closes the first,
  // the second is left hanging. A third note never closes at all.
  const bytes = smf(1, 384, [
    track([
      [0, [0x90, 55, 30]],
      [100, [0x90, 55, 90]],
      [200, [0x80, 55, 0]],
      [300, [0x90, 48, 55]],
    ]),
  ])
  const m = read(bytes)
  assert.equal(m.unclosed, 2)
  assert.deepEqual(m.notes.map(tuple), [
    [0, 300, 55, 30, 0, 0], // FIFO: the earlier on took the off
    [100, 600, 55, 90, 0, 0], // hanging, closed at the last tick seen
    [600, 601, 48, 55, 0, 0], // opened at the last tick, so max(start+1, t)
  ])
})

test("SMPTE division returns null, and drumPositions refuses rather than guessing", () => {
  const division = ((256 - 25) << 8) | 40 // 25 fps, 40 subframes
  const bytes = smf(0, division, [
    track([
      [0, [0x90, 60, 64]],
      [100, [0x80, 60, 0]],
      [0, [0x99, 36, 100]],
      [40, [0x89, 36, 0]],
    ]),
  ])
  const m = read(bytes)
  assert.equal(m.division, 59176)
  assert.equal(ticksPerBeat(m.division), null)
  assert.equal(ticksPerBeat(480), 480)
  assert.throws(
    () => drumPositions(m.notes, m.division, m.timeSignatures),
    /SMPTE division carries no beat grid/,
  )
  // seconds are still recoverable: frames x subframes is a real clock
  assert.equal(tickToSeconds(1000, m.division, m.tempos), 1)
})

test("the tie-breaking sort order is (startTick, track, channel, pitch)", () => {
  // five notes all starting at tick 0, written out of order on purpose
  const bytes = smf(1, 480, [
    track([
      [0, [0x92, 67, 50]],
      [0, [0x90, 64, 50]],
      [0, [0x90, 60, 50]],
      [480, [0x82, 67, 0]],
      [0, [0x80, 64, 0]],
      [0, [0x80, 60, 0]],
    ]),
    track([
      [0, [0x90, 62, 50]],
      [0, [0x91, 60, 50]],
      [480, [0x80, 62, 0]],
      [0, [0x81, 60, 0]],
    ]),
  ])
  const m = read(bytes)
  assert.deepEqual(
    m.notes.map((n) => [n.track, n.channel, n.pitch]),
    [
      [0, 0, 60], // track 0 before track 1
      [0, 0, 64], // same track and channel: pitch decides
      [0, 2, 67], // channel 2 after channel 0, even though its pitch is higher
      [1, 0, 62],
      [1, 1, 60], // channel 1 after channel 0, even though its pitch is lower
    ],
  )
  // the comparator is the contract, and it is exported for that reason
  const a = { startTick: 0, endTick: 1, pitch: 99, velocity: 1, channel: 0, track: 0 }
  const b = { startTick: 0, endTick: 1, pitch: 1, velocity: 1, channel: 1, track: 0 }
  assert.ok(compareNotes(a, b) < 0, "channel outranks pitch")
  assert.ok(compareNotes({ ...a, track: 1 }, b) > 0, "track outranks channel")
})

test("unknown chunks are skipped by their declared length, sysex by its own", () => {
  const alien = [0x58, 0x59, 0x5a, 0x57, ...u32(5), 0x68, 0x65, 0x6c, 0x6c, 0x6f]
  const body = track([
    [0, [0xf0, 0x05, 0x7e, 0x7f, 0x09, 0x01, 0xf7]],
    [0, [0x90, 65, 77]],
    [240, [0xf7, 0x03, 0xf0, 0x01, 0xf7]],
    [0, [0x80, 65, 0]],
  ])
  const m = read(new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(1), ...u16(1), ...u16(480),
    ...alien, ...body, ...alien,
  ]))
  assert.deepEqual(m.notes.map(tuple), [[0, 240, 65, 77, 0, 0]])
})

// --------------------------------------------------------------------------
// the measurements
// --------------------------------------------------------------------------

test("bandOccupancy is the one pass/fail check, and it names the track", () => {
  const bytes = smf(1, 480, [
    track([[0, [0x90, 72, 64]], [480, [0x80, 72, 0]]]),
    track([[0, [0x90, 48, 64]], [480, [0x80, 48, 0]]]),
    track([[0, [0x90, 50, 64]], [0, [0x90, 53, 64]], [480, [0x80, 50, 0]], [0, [0x80, 53, 0]]]),
  ])
  const m = read(bytes)
  const empty = bandOccupancy(m.notes, 45, 53)
  assert.equal(empty.empty, false)
  assert.equal(empty.count, 3)
  assert.equal(empty.total, 4)
  assert.equal(empty.share, 0.75)
  assert.deepEqual(empty.pitches, [48, 50, 53])
  assert.deepEqual([...empty.byTrack].sort((x, y) => x[0] - y[0]), [[1, 1], [2, 2]])

  const clean = bandOccupancy(m.notes.filter((n) => n.pitch > 53), 45, 53)
  assert.equal(clean.empty, true)
  assert.equal(clean.count, 0)
  assert.equal(clean.share, 0)
})

test("pitchClasses weights by duration, not by event, and drops the drums", () => {
  // one drone held eight beats against four quick notes: events say the
  // busy voice wins, ticks say the drone is the piece.
  const bytes = smf(1, 480, [
    track([[0, [0x90, 62, 60]], [3840, [0x80, 62, 0]]]),
    track([
      [0, [0x90, 64, 60]], [120, [0x80, 64, 0]],
      [0, [0x90, 65, 60]], [120, [0x80, 65, 0]],
      [0, [0x90, 67, 60]], [120, [0x80, 67, 0]],
      [0, [0x90, 69, 60]], [120, [0x80, 69, 0]],
    ]),
    track([[0, [0x99, 36, 100]], [10, [0x89, 36, 0]]]),
  ])
  const m = read(bytes)
  const h = pitchClasses(m.notes)
  assert.equal(h.totalTicks, 3840 + 4 * 120)
  assert.equal(h.byPc[2].events, 1, "the drone is one event")
  assert.equal(h.byPc[2].ticks, 3840)
  assert.ok(h.byPc[2].share > 0.88, "and 88 % of the sounding time")
  assert.equal(h.ranked[0], 2, "D leads on ticks despite being outnumbered 4 to 1")
  assert.equal(h.byPc[0].ticks, 0, "C never sounds")
  assert.equal(h.byPc[0].events, 0)
  // pitch class 0 is also where the kick would land, and it is absent:
  // a kick is not a pitch class
  assert.equal(DRUM_CHANNEL, 9)
  assert.equal(pitchClasses([]).totalTicks, 0)

  // ties in `ranked` stay in ascending pitch-class order
  assert.deepEqual(pitchClasses([]).ranked, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
})

test("modePurity delegates the mode spec to @miadi/orpheus-atelier and names the strays", () => {
  const bytes = smf(0, 480, [
    track([
      [0, [0x90, 62, 60]], [480, [0x80, 62, 0]], // D  — inside D dorian
      [0, [0x90, 66, 60]], [480, [0x80, 66, 0]], // F# — outside
    ]),
  ])
  const m = read(bytes)
  const mp = modePurity(m.notes, "ddorian")
  assert.deepEqual(mp.allowed, [0, 2, 4, 5, 7, 9, 11])
  assert.equal(mp.purity, 0.5)
  assert.equal(mp.insideTicks, 480)
  assert.equal(mp.totalTicks, 960)
  assert.deepEqual(mp.outside, [{ pc: 6, share: 0.5 }])
  // a bare pitch-class list is a legitimate field, not every field has a name
  assert.deepEqual(modePurity(m.notes, [2, 6]).allowed, [2, 6])
  assert.equal(modePurity(m.notes, [2, 6]).purity, 1)
  assert.equal(modePurity([], "ddorian").purity, 0)
})

test("samePitches: agreeing note-for-note, agreeing only as a multiset, and disagreeing", () => {
  const rising = smf(0, 480, [
    track([
      [0, [0x90, 60, 64]], [240, [0x80, 60, 0]],
      [0, [0x90, 64, 64]], [240, [0x80, 64, 0]],
      [0, [0x90, 67, 64]], [240, [0x80, 67, 0]],
    ]),
  ])
  const falling = smf(0, 480, [
    track([
      [0, [0x90, 67, 64]], [240, [0x80, 67, 0]],
      [0, [0x90, 64, 64]], [240, [0x80, 64, 0]],
      [0, [0x90, 60, 64]], [240, [0x80, 60, 0]],
    ]),
  ])
  const altered = smf(0, 480, [
    track([
      [0, [0x90, 60, 64]], [240, [0x80, 60, 0]],
      [0, [0x90, 63, 64]], [240, [0x80, 63, 0]], // the third was flattened
      [0, [0x90, 67, 64]], [240, [0x80, 67, 0]],
    ]),
  ])

  const identical = samePitches(rising, rising)
  assert.equal(identical.noteForNote, true)
  assert.equal(identical.multiset, true)
  assert.equal(identical.firstDivergence, null)
  assert.deepEqual(identical.multisetDelta, [])

  // a mirror keeps his material and changes his order: the honest claim is
  // "same notes, different order", which is exactly multiset-only
  const mirrored = samePitches(rising, falling)
  assert.equal(mirrored.noteForNote, false)
  assert.equal(mirrored.multiset, true)
  assert.deepEqual(mirrored.firstDivergence, { index: 0, a: 60, b: 67 })

  const changed = samePitches(rising, altered)
  assert.equal(changed.noteForNote, false)
  assert.equal(changed.multiset, false)
  assert.deepEqual(changed.firstDivergence, { index: 1, a: 64, b: 63 })
  assert.deepEqual(changed.multisetDelta, [{ pitch: 63, delta: 1 }, { pitch: 64, delta: -1 }])

  // a length difference with no earlier divergence is reported at the seam
  const shorter = read(rising).notes.slice(0, 2)
  const truncated = samePitches(shorter, read(rising).notes)
  assert.equal(truncated.countA, 2)
  assert.equal(truncated.countB, 3)
  assert.equal(truncated.multiset, false)
  assert.deepEqual(truncated.firstDivergence, { index: 2, a: null, b: null })
})

test("drumPositions on a four-on-the-floor bar", () => {
  // one bar of 4/4 at 480 tpb: kick on 0 2 4 6, snare on 2 and 6,
  // a closed hat on every eighth
  const timeline = []
  for (const t of [0, 480, 960, 1440]) timeline.push([t, 36])
  for (const t of [480, 1440]) timeline.push([t, 38])
  for (let t = 0; t < 1920; t += 240) timeline.push([t, 42])
  timeline.sort((a, b) => a[0] - b[0] || a[1] - b[1])

  const events = [[0, meter(4, 2)]]
  let clock = 0
  for (const [t, pitch] of timeline) {
    events.push([t - clock, [0x99, pitch, 100]])
    events.push([0, [0x89, pitch, 0]])
    clock = t
  }

  const m = read(smf(0, 480, [track(events)]))
  const dp = drumPositions(m.notes, m.division, m.timeSignatures)
  assert.equal(dp.count, 14)
  assert.deepEqual([...dp.byPitch.get(36)], [[0, 1], [2, 1], [4, 1], [6, 1]])
  assert.deepEqual([...dp.byPitch.get(38)], [[2, 1], [6, 1]])
  assert.deepEqual([...dp.byPitch.get(42)], [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [7, 1]])
  assert.deepEqual([...dp.names], [[36, "kick"], [38, "snare"], [42, "hat closed"]])
  assert.deepEqual([...dp.fourOnTheFloor], [[36, true]])
  const kick = dp.hits.filter((h) => h.pitch === 36)
  assert.deepEqual(kick.map((h) => h.exact), [0, 2, 4, 6])
  assert.deepEqual(kick.map((h) => h.bar), [0, 0, 0, 0])
  assert.equal(kick[0].eighthsPerBar, 8)
  assert.equal(kick[0].meter, "4/4")
})

test("drumPositions: bars follow the meter map, `exact` stays unrounded, half rounds to even", () => {
  // 4/4 for two bars, then 7/8, then 3/4 — every hit is a kick so the bar
  // arithmetic is the only thing under test
  const events = [
    [0, meter(4, 2)],
    [0, [0x99, 36, 100]], [10, [0x89, 36, 0]], // bar 0, eighth 0
    [1910, [0x99, 36, 100]], [10, [0x89, 36, 0]], // tick 1920: bar 1, eighth 0
    [1450, [0x99, 36, 100]], [10, [0x89, 36, 0]], // tick 3380: bar 1, eighth 6.083…
    [450, [0xff, 0x58, 0x04, 7, 3, 24, 8]], // tick 3840: 7/8
    [0, [0x99, 36, 100]], [10, [0x89, 36, 0]], // bar 2, eighth 0
    [1670, [0x99, 36, 100]], [10, [0x89, 36, 0]], // tick 5520: bar 3, eighth 0
  ]
  const m = read(smf(0, 480, [track(events)]))
  const dp = drumPositions(m.notes, m.division, m.timeSignatures)
  assert.deepEqual(dp.hits.map((h) => [h.tick, h.bar, h.eighth, h.meter, h.eighthsPerBar]), [
    [0, 0, 0, "4/4", 8],
    [1920, 1, 0, "4/4", 8],
    [3380, 1, 6, "4/4", 8],
    [3840, 2, 0, "7/8", 7],
    [5520, 3, 0, "7/8", 7],
  ])
  assert.ok(Math.abs(dp.hits[2].exact - 6.0833333333) < 1e-9, "exact is not quantised away")
  assert.equal(dp.hits[2].eighth, 6)

  // Python's round() is half-to-even, and the slot it picks is what the
  // atelier reads: 2.5 rounds down to 2, 3.5 rounds up to 4.
  const half = read(smf(0, 480, [track([
    [0, meter(4, 2)],
    [600, [0x99, 36, 100]], [10, [0x89, 36, 0]], // exact 2.5
    [230, [0x99, 36, 100]], [10, [0x89, 36, 0]], // tick 840, exact 3.5
  ])]))
  const hits = drumPositions(half.notes, half.division, half.timeSignatures).hits
  assert.deepEqual(hits.map((h) => [h.exact, h.eighth]), [[2.5, 2], [3.5, 4]])

  // no meter written at all: 4/4 is assumed
  const bare = read(smf(0, 480, [track([[1920, [0x99, 36, 100]], [10, [0x89, 36, 0]]])]))
  assert.deepEqual(
    drumPositions(bare.notes, bare.division).hits.map((h) => [h.bar, h.eighth, h.meter]),
    [[1, 0, "4/4"]],
  )
  assert.equal(drumPositions([], 480).count, 0)
})

test("pitchName and tickToSeconds walk the tempo map", () => {
  assert.equal(pitchName(60), "C4")
  assert.equal(pitchName(0), "C-1")
  assert.equal(pitchName(45), "A2")
  assert.equal(pitchName(127), "G9")

  const tempos = [
    { tick: 0, usecPerQuarter: 500000, bpm: 120, track: 0 },
    { tick: 960, usecPerQuarter: 250000, bpm: 240, track: 0 },
  ]
  assert.equal(tickToSeconds(0, 480, tempos), 0)
  assert.equal(tickToSeconds(960, 480, tempos), 1) // two quarters at 120
  assert.equal(tickToSeconds(1920, 480, tempos), 1.5) // two more at 240
  assert.equal(tickToSeconds(960, 480, []), 1) // no tempo: the SMF default 120
})

test("read refuses anything that is not an SMF", () => {
  assert.throws(() => read(new Uint8Array(4), "tiny.mid"), /not a Standard MIDI File/)
  assert.throws(
    () => read(new Uint8Array(20).fill(0x41), "junk.mid"),
    /junk\.mid: not a Standard MIDI File/,
  )
})

test("a file cut anywhere is refused, and is never read as a shorter piece", () => {
  const event = [0x00, 0x90, 60, 90, 0x60, 0x80, 60, 0]
  const track = [0x4d, 0x54, 0x72, 0x6b, ...u32(event.length + 4), ...event, 0x00, 0xff, 0x2f, 0x00]
  const whole = new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...u32(6), ...u16(1), ...u16(3), ...u16(480), ...track, ...track, ...track])
  assert.equal(read(whole).notes.length, 3)
  for (let length = 4; length < whole.length; length += 1) {
    assert.throws(() => read(whole.subarray(0, length), "half.mid"), /half\.mid: this MIDI file is cut short/, `${length} bytes`)
  }
  assert.throws(() => read(whole.subarray(0, 14 + track.length + 9)), /1 of its 3 tracks are whole/)
  assert.throws(() => keepsNotes(whole.subarray(0, 14 + 2 * track.length), whole), /2 of its 3 tracks are whole/)

  // What some programs write after the last track is no part of the piece.
  assert.equal(read(new Uint8Array([...whole, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])).notes.length, 3)
})

test("a length longer than four bytes is refused rather than read forever", () => {
  // MThd, format 0, one track, TPQ 480; MTrk holding one meta event whose length is 8F FF FF FF 78.
  const track = [0x00, 0xff, 0x01, 0x8f, 0xff, 0xff, 0xff, 0x78, 0x00, 0xff, 0x2f, 0x00]
  const bytes = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, track.length, ...track,
  ])
  const started = Date.now()
  assert.throws(() => read(bytes, "hang.mid"), /runs past four bytes/)
  assert.ok(Date.now() - started < 1000)

  // Four bytes is the most the spec allows, and it is still read.
  const four = [0x00, 0xff, 0x01, 0x81, 0x80, 0x80, 0x00, 0x00, 0xff, 0x2f, 0x00]
  const ok = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0,
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, four.length, ...four,
  ])
  assert.equal(read(ok, "four.mid").notes.length, 0)
})
