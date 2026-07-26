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

/**
 * Enough of a Standard MIDI File reader to assert on what was written: chunk
 * layout, division, and every event with its delta time.
 */
function parseMidi(bytes) {
  assert.deepEqual(Array.from(bytes.slice(0, 4)), MTHD, "expected an MThd chunk")
  const division = (bytes[12] << 8) | bytes[13]

  const tracks = []
  let at = 14
  while (at < bytes.length) {
    assert.deepEqual(Array.from(bytes.slice(at, at + 4)), MTRK, `expected MTrk at byte ${at}`)
    const length = (bytes[at + 4] << 24) | (bytes[at + 5] << 16) | (bytes[at + 6] << 8) | bytes[at + 7]
    tracks.push(parseTrack(bytes.subarray(at + 8, at + 8 + length)))
    at += 8 + length
  }
  return { division, tracks }
}

function parseTrack(buffer) {
  const events = []
  let at = 0
  let running = null

  const variableLength = () => {
    let value = 0
    for (;;) {
      const byte = buffer[at++]
      value = (value << 7) | (byte & 0x7f)
      if ((byte & 0x80) === 0) return value
    }
  }

  while (at < buffer.length) {
    const delta = variableLength()
    let status = buffer[at]
    if ((status & 0x80) !== 0) at++
    else status = running

    if (status === 0xff) {
      const type = buffer[at++]
      const length = variableLength()
      events.push({ delta, kind: "meta", type, data: Array.from(buffer.subarray(at, at + length)) })
      at += length
      running = null
      continue
    }

    running = status
    const kind = { 0x80: "noteOff", 0x90: "noteOn", 0xc0: "programChange" }[status & 0xf0] ?? "channel"
    const dataBytes = (status & 0xf0) === 0xc0 || (status & 0xf0) === 0xd0 ? 1 : 2
    events.push({ delta, kind, channel: status & 0x0f, data: Array.from(buffer.subarray(at, at + dataBytes)) })
    at += dataBytes
  }
  return events
}

const only = (bytes) => parseMidi(bytes).tracks[0]
const of = (events, kind) => events.filter((event) => event.kind === kind)

test("notesToMidiBytes emits a Standard MIDI File starting with MThd", async () => {
  const bytes = await notesToMidiBytes(getGlyph("spiral").notes, { tempo: 84 })

  assert.ok(bytes instanceof Uint8Array, "returns Uint8Array, never a Blob")
  assert.deepEqual(Array.from(bytes.slice(0, 4)), MTHD)
  // MThd chunk length is always 6.
  assert.deepEqual(Array.from(bytes.slice(4, 8)), [0x00, 0x00, 0x00, 0x06])
  assert.equal(indexOfSequence(bytes, MTRK), 14, "MTrk follows the 14-byte header chunk")
  assert.ok(bytes.length > 60, `expected a non-trivial file, got ${bytes.length} bytes`)
})

test("notesToMidiBytes returns a promise, never bytes directly", () => {
  const pending = notesToMidiBytes(["C4"])
  assert.ok(pending instanceof Promise, "0.2.0 made the CommonJS dependency lazy, so the call is async")
  return pending
})

test("notesToMidiBytes grows with the number of notes", async () => {
  const short = await notesToMidiBytes(["C4"])
  const long = await notesToMidiBytes(["C4", "E4", "G4", "C5", "G4", "E4", "C4"])

  assert.ok(long.length > short.length, `${long.length} should exceed ${short.length}`)
})

test("notesToMidiBytes writes a program change only when asked", async () => {
  const withProgram = await notesToMidiBytes(["C4"], { program: instrumentMidiProgram("triangle") })
  const without = await notesToMidiBytes(["C4"])

  // 0xC0 is the program-change status byte; 73 (0x49) is GM Flute.
  assert.notEqual(indexOfSequence(withProgram, [0xc0, 73]), -1)
  assert.equal(indexOfSequence(without, [0xc0, 73]), -1)
  assert.ok(withProgram.length > without.length)
})

test("notesToMidiBytes encodes tempo as a microseconds-per-quarter meta event", async () => {
  // FF 51 03 <3 bytes>, 60_000_000 / 120 = 500_000 = 0x07A120
  const bytes = await notesToMidiBytes(["C4"], { tempo: 120 })
  assert.notEqual(indexOfSequence(bytes, [0xff, 0x51, 0x03, 0x07, 0xa1, 0x20]), -1)

  // 60_000_000 / 60 = 1_000_000 = 0x0F4240
  const slow = await notesToMidiBytes(["C4"], { tempo: 60 })
  assert.notEqual(indexOfSequence(slow, [0xff, 0x51, 0x03, 0x0f, 0x42, 0x40]), -1)
})

test("notesToMidiBytes rejects an unparseable note instead of writing NaN", async () => {
  await assert.rejects(() => notesToMidiBytes(["C4", "H9", "E4"]), InvalidNoteError)
  await assert.rejects(() => notesToMidiBytes("C4"), TypeError)
  await assert.rejects(() => notesToMidiBytes([{ pitch: [] }]), TypeError)
  await assert.rejects(() => notesToMidiBytes([42]), TypeError)
})

test("every shipped glyph melody renders to valid MIDI", async () => {
  for (const id of ["spiral", "puzzle", "feather", "crystal"]) {
    const bytes = await notesToMidiBytes(getGlyph(id).notes, { tempo: 84 })
    assert.deepEqual(Array.from(bytes.slice(0, 4)), MTHD, `${id} lacks an MThd header`)
    assert.ok(bytes.length > 60, `${id} produced only ${bytes.length} bytes`)
  }
})

test("the file declares 128 ticks per quarter note, so delta times are readable", async () => {
  assert.equal(parseMidi(await notesToMidiBytes(["C4"])).division, 128)
})

test("a string[] and the equivalent NoteSpec[] produce identical bytes", async () => {
  const plain = await notesToMidiBytes(["C4", "E4", "G4"])
  const spelled = await notesToMidiBytes([{ pitch: "C4" }, { pitch: "E4" }, { pitch: "G4" }])

  assert.deepEqual(Array.from(spelled), Array.from(plain), "the string form must stay a shorthand, not a dialect")
})

test("a pitch array is one chord, not three notes in a row", async () => {
  const chord = only(await notesToMidiBytes([{ pitch: ["C4", "E4", "G4"], duration: "4" }]))
  const noteOn = of(chord, "noteOn")
  const noteOff = of(chord, "noteOff")

  assert.equal(noteOn.length, 3)
  assert.equal(noteOff.length, 3)
  assert.deepEqual(noteOn.map((event) => event.data[0]), [60, 64, 67])
  // Every pitch starts together, and every pitch stops together one quarter later.
  assert.deepEqual(noteOn.map((event) => event.delta), [0, 0, 0])
  assert.deepEqual(noteOff.map((event) => event.delta), [128, 0, 0])
})

test("three notes in a row are three events, spaced by their durations", async () => {
  const track = only(await notesToMidiBytes(["C4", "E4", "G4"], { duration: "4" }))
  assert.equal(of(track, "noteOn").length, 3)
  assert.equal(of(track, "noteOff").length, 3)
  assert.deepEqual(of(track, "noteOn").map((event) => event.delta), [0, 0, 0])
  assert.deepEqual(of(track, "noteOff").map((event) => event.delta), [128, 128, 128])
})

test("a rest delays the next note by its own duration", async () => {
  const track = only(
    await notesToMidiBytes([
      { pitch: "C4", duration: "4" },
      { pitch: [], duration: "4", rest: true },
      { pitch: "E4", duration: "4" },
    ]),
  )

  const noteOn = of(track, "noteOn")
  assert.equal(noteOn.length, 2, "a rest is silence, not a note")
  assert.deepEqual(noteOn.map((event) => event.data[0]), [60, 64])
  // The second note-on waits a quarter note beyond the first note's note-off.
  assert.equal(noteOn[1].delta, 128)
})

test("consecutive rests accumulate into one wait", async () => {
  const track = only(
    await notesToMidiBytes([
      { pitch: "C4", duration: "4" },
      { pitch: [], duration: "8", rest: true },
      { pitch: [], duration: "16", rest: true },
      { pitch: "E4", duration: "4" },
    ]),
  )

  assert.equal(of(track, "noteOn")[1].delta, 64 + 32)
})

test("a trailing rest has no note left to delay", async () => {
  const withTrailing = await notesToMidiBytes([{ pitch: "C4" }, { pitch: [], duration: "1", rest: true }])
  const without = await notesToMidiBytes([{ pitch: "C4" }])

  assert.deepEqual(Array.from(withTrailing), Array.from(without))
})

test("per-note durations override the global one", async () => {
  const track = only(
    await notesToMidiBytes(
      [
        { pitch: "C4", duration: "8" },
        { pitch: "E4" }, // falls back to opts.duration
        { pitch: "G4", duration: "d2" },
        { pitch: "C5", duration: "T96" },
      ],
      { duration: "2" },
    ),
  )

  // eighth = 64, half = 256, dotted half = 384, explicit ticks = 96.
  assert.deepEqual(of(track, "noteOff").map((event) => event.delta), [64, 256, 384, 96])
})

test("per-note velocity overrides the global one", async () => {
  const track = only(
    await notesToMidiBytes([{ pitch: "C4" }, { pitch: "E4", velocity: 20 }], { velocity: 100 }),
  )

  const velocities = of(track, "noteOn").map((event) => event.data[1])
  assert.equal(velocities.length, 2)
  assert.ok(velocities[0] > velocities[1], `${velocities[0]} should be louder than ${velocities[1]}`)
})

test("chords, rests and mixed durations survive together in one sequence", async () => {
  const track = only(
    await notesToMidiBytes([
      { pitch: ["C4", "E4", "G4"], duration: "2" },
      { pitch: [], duration: "4", rest: true },
      "A4",
      { pitch: ["D4", "F4"], duration: "8", velocity: 40 },
    ]),
  )

  assert.deepEqual(of(track, "noteOn").map((event) => event.data[0]), [60, 64, 67, 69, 62, 65])
  assert.deepEqual(of(track, "noteOn").map((event) => event.delta), [0, 0, 0, 128, 0, 0])
  assert.deepEqual(of(track, "noteOff").map((event) => event.delta), [256, 0, 0, 128, 64, 0])
})
