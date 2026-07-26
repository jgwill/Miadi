import assert from "node:assert/strict"
import test from "node:test"

import {
  InvalidNoteError,
  getGlyph,
  instrumentMidiProgram,
  notesToMidiBytes,
} from "../dist/index.js"

const MTHD = [0x4d, 0x54, 0x68, 0x64] // "MThd"
const MTRK = [0x4d, 0x54, 0x72, 0x6b] // "MTrk"

function indexOfSequence(bytes, sequence) {
  outer: for (let i = 0; i <= bytes.length - sequence.length; i++) {
    for (let j = 0; j < sequence.length; j++) {
      if (bytes[i + j] !== sequence[j]) continue outer
    }
    return i
  }
  return -1
}

test("notesToMidiBytes emits a Standard MIDI File starting with MThd", () => {
  const bytes = notesToMidiBytes(getGlyph("spiral").notes, { tempo: 84 })

  assert.ok(bytes instanceof Uint8Array, "returns Uint8Array, never a Blob")
  assert.deepEqual(Array.from(bytes.slice(0, 4)), MTHD)
  // MThd chunk length is always 6.
  assert.deepEqual(Array.from(bytes.slice(4, 8)), [0x00, 0x00, 0x00, 0x06])
  assert.equal(indexOfSequence(bytes, MTRK), 14, "MTrk follows the 14-byte header chunk")
  assert.ok(bytes.length > 60, `expected a non-trivial file, got ${bytes.length} bytes`)
})

test("notesToMidiBytes grows with the number of notes", () => {
  const short = notesToMidiBytes(["C4"])
  const long = notesToMidiBytes(["C4", "E4", "G4", "C5", "G4", "E4", "C4"])

  assert.ok(long.length > short.length, `${long.length} should exceed ${short.length}`)
})

test("notesToMidiBytes writes a program change only when asked", () => {
  const withProgram = notesToMidiBytes(["C4"], { program: instrumentMidiProgram("triangle") })
  const without = notesToMidiBytes(["C4"])

  // 0xC0 is the program-change status byte; 73 (0x49) is GM Flute.
  assert.notEqual(indexOfSequence(withProgram, [0xc0, 73]), -1)
  assert.equal(indexOfSequence(without, [0xc0, 73]), -1)
  assert.ok(withProgram.length > without.length)
})

test("notesToMidiBytes encodes tempo as a microseconds-per-quarter meta event", () => {
  // FF 51 03 <3 bytes>, 60_000_000 / 120 = 500_000 = 0x07A120
  const bytes = notesToMidiBytes(["C4"], { tempo: 120 })
  assert.notEqual(indexOfSequence(bytes, [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20]), -1)

  // 60_000_000 / 60 = 1_000_000 = 0x0F4240
  const slow = notesToMidiBytes(["C4"], { tempo: 60 })
  assert.notEqual(indexOfSequence(slow, [0xff, 0x51, 0x03, 0x0f, 0x42, 0x40]), -1)
})

test("notesToMidiBytes rejects an unparseable note instead of writing NaN", () => {
  assert.throws(() => notesToMidiBytes(["C4", "H9", "E4"]), InvalidNoteError)
  assert.throws(() => notesToMidiBytes("C4"), TypeError)
})

test("every shipped glyph melody renders to valid MIDI", () => {
  for (const id of ["spiral", "puzzle", "feather", "crystal"]) {
    const bytes = notesToMidiBytes(getGlyph(id).notes, { tempo: 84 })
    assert.deepEqual(Array.from(bytes.slice(0, 4)), MTHD, `${id} lacks an MThd header`)
    assert.ok(bytes.length > 60, `${id} produced only ${bytes.length} bytes`)
  }
})
