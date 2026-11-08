import assert from "node:assert/strict"
import test from "node:test"

import {
  InvalidNoteError,
  UnsupportedAbcError,
  abcBodyToNotes,
  ava8Config,
  getGlyph,
  glyphIds,
  noteAtMs,
  noteTimeline,
  tempoLimits,
  timelineDurationMs,
} from "../dist/index.js"

const tune = (body, headers = "M:4/4\nL:1/8\nK:C") => `X:1\nT:Test\n${headers}\n${body}`

/** 128 ticks to a quarter note — the grid `abcBodyToNotes` names and `noteTimeline` times. */
const QUARTER_TICKS = 128
const msPerTick = (qpm) => 60000 / (qpm * QUARTER_TICKS)

/**
 * The inverse of `ticksToDuration`: read a midi-writer-js token back into ticks.
 * This is what lets a test check that the token and the millisecond describe one
 * sound, without either function being asked to confirm the other.
 */
const TOKEN_TICKS = {
  1: 512, 2: 256, 4: 128, 8: 64, 16: 32, 32: 16, 64: 8,
  d1: 768, d2: 384, d4: 192, d8: 96, d16: 48, d32: 24, d64: 12,
}
function tokenToTicks(token) {
  if (token.startsWith("T")) return Number.parseInt(token.slice(1), 10)
  const ticks = TOKEN_TICKS[token]
  assert.ok(ticks !== undefined, `unrecognised duration token ${token}`)
  return ticks
}

const asPitches = (spec) => (Array.isArray(spec.pitch) ? spec.pitch : [spec.pitch])

// ---------------------------------------------------------------------------
// Agreement with abcBodyToNotes. The two functions read one rhythm through one
// parse; these assertions are what makes that a fact rather than an intention.
// ---------------------------------------------------------------------------

test("the timeline indexes exactly the events abcBodyToNotes returns, tune for tune", () => {
  const tunes = [
    ...glyphIds().map((id) => getGlyph(id).abcNotation),
    tune("CDEFGABc|"),
    tune("[CEG]2 z2 A4-A4 C/ C// C3/2|"),
    tune("C2E2G2c2|G2E2C4|", "M:4/4\nL:1/8\nQ:96\nK:Cmin"),
    "C2E2G2c2|",
  ]

  for (const abc of tunes) {
    const notes = abcBodyToNotes(abc)
    const timeline = noteTimeline(abc)

    assert.equal(timeline.length, notes.length, `entry count for ${JSON.stringify(abc.slice(0, 24))}`)
    assert.ok(timeline.length > 0, "the sample tunes all carry music")

    for (let i = 0; i < notes.length; i++) {
      const onset = timeline[i]
      assert.equal(onset.index, i, "index is the position in the NoteSpec[]")
      assert.deepEqual(onset.pitch, asPitches(notes[i]), `pitch at ${i}`)
      assert.equal(onset.rest, notes[i].rest === true, `rest flag at ${i}`)
    }
  }
})

test("each duration in milliseconds is the same tick count the duration token names", () => {
  for (const id of glyphIds()) {
    const abc = getGlyph(id).abcNotation
    const notes = abcBodyToNotes(abc)
    const timeline = noteTimeline(abc, { tempo: 84 })
    const tick = msPerTick(84)

    let offset = 0
    for (let i = 0; i < notes.length; i++) {
      const ticks = tokenToTicks(notes[i].duration)
      assert.equal(timeline[i].durationMs, ticks * tick, `${id}: duration at ${i}`)
      assert.equal(timeline[i].startMs, offset * tick, `${id}: onset at ${i}`)
      offset += ticks
    }
    assert.equal(timelineDurationMs(timeline), offset * tick, `${id}: total`)
  }
})

// ---------------------------------------------------------------------------
// The arithmetic, by hand.
// ---------------------------------------------------------------------------

test("at Q:120 a quarter note lasts exactly 500 ms", () => {
  const timeline = noteTimeline(tune("CDEF|", "M:4/4\nL:1/4\nQ:120\nK:C"))

  assert.deepEqual(timeline.map((onset) => onset.startMs), [0, 500, 1000, 1500])
  assert.deepEqual(timeline.map((onset) => onset.durationMs), [500, 500, 500, 500])
  assert.deepEqual(timeline.map((onset) => onset.pitch), [["C4"], ["D4"], ["E4"], ["F4"]])
  assert.equal(timelineDurationMs(timeline), 2000)
})

test("halving the unit note length halves every duration, exactly", () => {
  const eighths = noteTimeline(tune("CDEFGABc|", "M:4/4\nL:1/8\nQ:120\nK:C"))
  const sixteenths = noteTimeline(tune("CDEFGABc|", "M:4/4\nL:1/16\nQ:120\nK:C"))

  assert.equal(eighths.length, sixteenths.length)
  for (let i = 0; i < eighths.length; i++) {
    assert.equal(eighths[i].durationMs, sixteenths[i].durationMs * 2, `duration ${i}`)
    assert.equal(eighths[i].startMs, sixteenths[i].startMs * 2, `onset ${i}`)
  }
  assert.equal(timelineDurationMs(eighths), 2000)
  assert.equal(timelineDurationMs(sixteenths), 1000)
})

test("tempo resolves opts.tempo, then Q:, then the configured default", () => {
  const quarter = (abc, opts) => noteTimeline(abc, opts)[0].durationMs

  // Q: is read from the tune...
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nQ:60\nK:C")), 1000)
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nQ:1/4=120\nK:C")), 500)
  // ...and an explicit option beats it.
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nQ:60\nK:C"), { tempo: 120 }), 500)
  // With no Q: at all, the configured default.
  assert.equal(ava8Config.defaults.tempo, 84)
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nK:C")), 60000 / 84)

  // Either source is clamped into tempoLimits before it becomes time.
  assert.equal(tempoLimits.max, 240)
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nK:C"), { tempo: 9999 }), 60000 / 240)
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nQ:9999\nK:C")), 60000 / 240)
  assert.equal(quarter(tune("C|", "M:4/4\nL:1/4\nK:C"), { tempo: 1 }), 60000 / tempoLimits.min)
})

test("a tie is one entry, and the note after it begins when the tie ends", () => {
  const timeline = noteTimeline(tune("C2-C2E4|", "M:4/4\nL:1/8\nQ:120\nK:C"))

  assert.equal(timeline.length, 2, "the tied pair is one sound")
  assert.deepEqual(timeline[0], { index: 0, startMs: 0, durationMs: 1000, pitch: ["C4"], rest: false })
  assert.equal(timeline[1].startMs, 1000, "the next note waits for the whole tied length")
  assert.deepEqual(abcBodyToNotes(tune("C2-C2E4|")).length, 2, "and abcBodyToNotes counts it the same way")
})

test("a chord is one entry carrying every sounding pitch", () => {
  const timeline = noteTimeline(tune("[CEG]2 A2|", "M:4/4\nL:1/8\nQ:120\nK:C"))

  assert.equal(timeline.length, 2)
  assert.deepEqual(timeline[0].pitch, ["C4", "E4", "G4"], "three pitches, one event")
  assert.equal(timeline[0].durationMs, 500, "and one duration")
  assert.equal(timeline[1].startMs, 500)
})

test("a rest occupies time: the note after it starts later by exactly the rest", () => {
  const headers = "M:4/4\nL:1/8\nQ:120\nK:C"
  const without = noteTimeline(tune("CDEF|", headers))
  const withRest = noteTimeline(tune("Cz2DEF|", headers))

  const rest = withRest[1]
  assert.equal(rest.rest, true)
  assert.deepEqual(rest.pitch, [], "a rest sounds nothing")
  assert.equal(rest.durationMs, 500, "and still lasts a quarter note")

  assert.equal(withRest.length, without.length + 1)
  assert.equal(withRest[2].startMs - without[1].startMs, rest.durationMs, "D is delayed by exactly the rest")
  assert.equal(timelineDurationMs(withRest) - timelineDurationMs(without), rest.durationMs)
})

// ---------------------------------------------------------------------------
// Drift. A film indexes frames by millisecond; an error that grows with the
// piece puts the cursor on the wrong note near the end, where the viewer is
// still watching.
// ---------------------------------------------------------------------------

test("no drift accumulates across 240 notes", () => {
  const long = tune(`${"C".repeat(240)}|`, "M:4/4\nL:1/8\nQ:84\nK:C")
  const timeline = noteTimeline(long)
  assert.equal(timeline.length, 240)
  assert.equal(timeline.length, abcBodyToNotes(long).length)

  // Independently computed: an eighth note is 64 ticks, and note n begins at
  // n x 64 ticks. 84 qpm is deliberate — it makes a tick 5.580357142857143 ms,
  // a value with no exact binary representation, which is where drift lives.
  const tick = msPerTick(84)
  const last = timeline.length - 1
  assert.equal(timeline[last].startMs, last * 64 * tick)
  assert.equal(timelineDurationMs(timeline), 240 * 64 * tick)

  // The rejected implementation, run here to show it is not equivalent: summing
  // the previous durations reaches a different number, and asking for the note
  // at that number lands on the note before the one that actually sounds.
  let summed = 0
  for (let i = 0; i < last; i++) summed += timeline[i].durationMs
  assert.notEqual(summed, timeline[last].startMs, "a running sum of durations does drift — that is the hazard")
  assert.equal(noteAtMs(timeline, timeline[last].startMs).index, last, "the exact onset selects its own note")
  assert.equal(noteAtMs(timeline, summed).index, last - 1, "the drifted onset selects the note before it")
})

// ---------------------------------------------------------------------------
// noteAtMs.
// ---------------------------------------------------------------------------

test("noteAtMs returns the note starting at a boundary, not the one ending there", () => {
  const timeline = noteTimeline(tune("CDEF|", "M:4/4\nL:1/4\nQ:120\nK:C"))

  assert.equal(noteAtMs(timeline, 0).index, 0)
  assert.equal(noteAtMs(timeline, 499.999).index, 0)
  assert.equal(noteAtMs(timeline, 500).index, 1, "[startMs, startMs + durationMs) — the interval is half-open")
  assert.equal(noteAtMs(timeline, 1499.5).index, 2)
  assert.equal(noteAtMs(timeline, 1500).index, 3)
  assert.deepEqual(noteAtMs(timeline, 1200).pitch, ["E4"])
})

test("noteAtMs is null before the first onset and at or after the end", () => {
  const timeline = noteTimeline(tune("CDEF|", "M:4/4\nL:1/4\nQ:120\nK:C"))

  assert.equal(noteAtMs(timeline, -1), null)
  assert.equal(noteAtMs(timeline, -0.001), null)
  assert.equal(noteAtMs(timeline, 2000), null, "the end is past the last note, not inside it")
  assert.equal(noteAtMs(timeline, 99999), null)
  assert.equal(noteAtMs([], 0), null, "an empty timeline sounds nothing at any moment")
})

test("noteAtMs inside a rest returns the rest, because that is what is happening", () => {
  const timeline = noteTimeline(tune("Cz2D|", "M:4/4\nL:1/8\nQ:120\nK:C"))

  const found = noteAtMs(timeline, 400)
  assert.equal(found.index, 1)
  assert.equal(found.rest, true)
  assert.deepEqual(found.pitch, [])
  assert.equal(noteAtMs(timeline, 750).index, 2, "and the note after the rest is found at its own onset")
})

test("noteAtMs stays correct on a timeline far too long to scan", () => {
  const timeline = noteTimeline(tune(`${"C".repeat(2000)}|`, "M:4/4\nL:1/8\nQ:120\nK:C"))
  assert.equal(timeline.length, 2000)

  for (const index of [0, 1, 7, 499, 1000, 1998, 1999]) {
    const onset = timeline[index]
    assert.equal(noteAtMs(timeline, onset.startMs).index, index)
    assert.equal(noteAtMs(timeline, onset.startMs + onset.durationMs / 2).index, index)
  }
  assert.equal(noteAtMs(timeline, timelineDurationMs(timeline)), null)
})

// ---------------------------------------------------------------------------
// Failure.
// ---------------------------------------------------------------------------

test("what the transcription refuses, noteTimeline refuses the same way", () => {
  for (const body of ["{ge}C4|", "(3CDE F|", "C>D E2|", "Z4|", "[K:G]CDEF|", "C?D|"]) {
    let thrown
    try {
      noteTimeline(tune(body))
    } catch (error) {
      thrown = error
    }
    assert.ok(thrown instanceof UnsupportedAbcError, `expected UnsupportedAbcError for "${body}"`)
    assert.ok(
      typeof thrown.construct === "string" && thrown.construct.length > 0,
      `the error must still name the construct, got ${JSON.stringify(thrown.construct)}`,
    )
  }

  assert.throws(() => noteTimeline(tune("C,,,,,,,|")), InvalidNoteError, "out of MIDI range, not clamped")
  assert.throws(() => noteTimeline(0), TypeError)
  assert.throws(() => noteTimeline(null), TypeError)
  assert.throws(() => noteTimeline(["C4"]), TypeError)
})

test("noteAtMs and timelineDurationMs refuse arguments that would produce NaN", () => {
  const timeline = noteTimeline(tune("CDEF|"))

  for (const ms of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, "500", null, undefined]) {
    assert.throws(() => noteAtMs(timeline, ms), TypeError, `noteAtMs(${String(ms)})`)
  }
  assert.throws(() => noteAtMs(null, 0), TypeError)
  assert.throws(() => timelineDurationMs(undefined), TypeError)
})

test("a tune with no music has an empty timeline and no duration", () => {
  const empty = noteTimeline("X:1\nT:Silence\nM:4/4\nL:1/8\nK:C\n")

  assert.deepEqual(empty, [])
  assert.equal(timelineDurationMs(empty), 0)
  assert.equal(noteAtMs(empty, 0), null)
})
