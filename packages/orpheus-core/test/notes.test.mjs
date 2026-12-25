import assert from "node:assert/strict"
import test from "node:test"

import {
  InvalidNoteError,
  midiNumberToNote,
  midiRange,
  noteToFrequency,
  noteToMidiNumber,
  transposeNote,
} from "../dist/index.js"

test("noteToMidiNumber maps the anchors the contract names", () => {
  assert.equal(noteToMidiNumber("C4"), 60)
  assert.equal(noteToMidiNumber("C#4"), 61)
  assert.equal(noteToMidiNumber("Bb3"), 58)
})

test("noteToMidiNumber accepts every accidental spelling of the same pitch", () => {
  assert.equal(noteToMidiNumber("A#3"), 58)
  assert.equal(noteToMidiNumber("B♭3"), 58)
  assert.equal(noteToMidiNumber("A♯3"), 58)
  assert.equal(noteToMidiNumber("Cb4"), 59)
  assert.equal(noteToMidiNumber("Cx4"), 62)
  assert.equal(noteToMidiNumber("c4"), 60, "lower-case letters name the same pitch")
})

test("noteToMidiNumber covers the whole MIDI range including negative octaves", () => {
  assert.equal(noteToMidiNumber("C-1"), midiRange.min)
  assert.equal(noteToMidiNumber("G9"), midiRange.max)
})

test("noteToMidiNumber throws on garbage instead of returning NaN", () => {
  // The prototype (Ava8/lib/midi-export.ts) returned NaN here and wrote it into the track.
  assert.throws(() => noteToMidiNumber("H9"), InvalidNoteError)
  assert.throws(() => noteToMidiNumber(""), InvalidNoteError)
  assert.throws(() => noteToMidiNumber("C"), InvalidNoteError)
  assert.throws(() => noteToMidiNumber("4C"), InvalidNoteError)

  try {
    noteToMidiNumber("H9")
    assert.fail("expected InvalidNoteError")
  } catch (err) {
    assert.equal(err.name, "InvalidNoteError")
    assert.equal(err.value, "H9")
    assert.match(err.message, /"H9"/)
  }
})

test("noteToMidiNumber rejects pitches outside MIDI 0..127", () => {
  assert.throws(() => noteToMidiNumber("C-2"), InvalidNoteError)
  assert.throws(() => noteToMidiNumber("C10"), InvalidNoteError)
})

test("midiNumberToNote uses sharps spelling", () => {
  assert.equal(midiNumberToNote(60), "C4")
  assert.equal(midiNumberToNote(61), "C#4")
  assert.equal(midiNumberToNote(58), "A#3")
  assert.equal(midiNumberToNote(0), "C-1")
  assert.equal(midiNumberToNote(127), "G9")
})

test("midiNumberToNote round-trips every MIDI number", () => {
  for (let midi = midiRange.min; midi <= midiRange.max; midi++) {
    assert.equal(noteToMidiNumber(midiNumberToNote(midi)), midi)
  }
})

test("midiNumberToNote rejects non-integers and out-of-range numbers", () => {
  assert.throws(() => midiNumberToNote(60.5), InvalidNoteError)
  assert.throws(() => midiNumberToNote(-1), InvalidNoteError)
  assert.throws(() => midiNumberToNote(128), InvalidNoteError)
})

test("noteToFrequency anchors A4 at 440 Hz", () => {
  assert.equal(noteToFrequency("A4"), 440)
  assert.equal(Math.round(noteToFrequency("A3")), 220)
  assert.equal(Math.round(noteToFrequency("A5")), 880)
  assert.equal(noteToFrequency("C4").toFixed(2), "261.63")
})

test("transposeNote shifts and re-spells with sharps", () => {
  assert.equal(transposeNote("Bb3", 2), "C4")
  assert.equal(transposeNote("C4", 12), "C5")
  assert.equal(transposeNote("C4", -1), "B3")
  assert.equal(transposeNote("C4", 0), "C4")
  assert.throws(() => transposeNote("C4", 1.5), InvalidNoteError)
  assert.throws(() => transposeNote("C4", 200), InvalidNoteError)
})
