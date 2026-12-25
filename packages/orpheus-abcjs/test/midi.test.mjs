import assert from "node:assert/strict"
import test from "node:test"

import { getGlyph } from "@miadi/orpheus-core"

import { abcToMidiBlob, abcToMidiBytes } from "../dist/index.js"

const spiral = getGlyph("spiral").abcNotation

/** Find `needle` inside `haystack`, returning its offset or -1. */
function indexOfBytes(haystack, needle) {
  outer: for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer
    }
    return i
  }
  return -1
}

test("abcToMidiBytes emits a real standard MIDI file, not a Blob", async () => {
  const bytes = await abcToMidiBytes(spiral)

  assert.ok(bytes instanceof Uint8Array, `expected Uint8Array, got ${bytes?.constructor?.name}`)
  assert.deepEqual([...bytes.slice(0, 4)], [0x4d, 0x54, 0x68, 0x64], "MThd")
  assert.deepEqual([...bytes.slice(4, 8)], [0, 0, 0, 6], "header chunk length")
  assert.ok(indexOfBytes(bytes, [0x4d, 0x54, 0x72, 0x6b]) > 0, "at least one MTrk track chunk")
  assert.ok(bytes.length > 100, `a two-bar tune should be more than ${bytes.length} bytes`)

  // The tune's title travels into the file as a MIDI text meta event.
  const title = [...new TextEncoder().encode("The Spiral Awakens")]
  assert.ok(indexOfBytes(bytes, title) > 0, "the T: header reached the MIDI file")
})

test("instrumentId becomes a GM program change in the bytes, resolved through core", async () => {
  const expected = { sine: 10, triangle: 73, square: 46, sawtooth: 48, custom: 11 }

  for (const [instrumentId, program] of Object.entries(expected)) {
    const bytes = await abcToMidiBytes(spiral, { instrumentId })
    // 0xC0 is "program change, channel 0"; the byte after it is the instrument.
    assert.ok(
      indexOfBytes(bytes, [0xc0, program]) > 0,
      `${instrumentId} should write program change 0xC0 ${program}`,
    )
  }

  const explicit = await abcToMidiBytes(spiral, { instrumentId: "triangle", program: 4 })
  assert.ok(indexOfBytes(explicit, [0xc0, 4]) > 0, "an explicit program wins")
  assert.equal(indexOfBytes(explicit, [0xc0, 73]), -1)
})

test("tempo reaches the file as a set-tempo meta event, clamped by core", async () => {
  // FF 51 03 tttttt, where tttttt is microseconds per quarter note.
  const microsecondsFor = (bpm) => Math.round(60000000 / bpm)
  const metaFor = (bpm) => {
    const us = microsecondsFor(bpm)
    return [0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff]
  }

  const at90 = await abcToMidiBytes(spiral, { tempo: 90 })
  assert.ok(indexOfBytes(at90, metaFor(90)) > 0, "90 bpm")

  const clamped = await abcToMidiBytes(spiral, { tempo: 9999 })
  assert.ok(indexOfBytes(clamped, metaFor(240)) > 0, "core clamps 9999 bpm to 240")

  const slowed = await abcToMidiBytes(spiral, { tempo: 1 })
  assert.ok(indexOfBytes(slowed, metaFor(40)) > 0, "and 1 bpm up to 40")
})

test("a Q: header in the tune sets the tempo when no tempo is given", async () => {
  const withQ = spiral.replace("K:Cmin", "Q:1/4=132\nK:Cmin")
  const bytes = await abcToMidiBytes(withQ)
  const us = Math.round(60000000 / 132)
  assert.ok(
    indexOfBytes(bytes, [0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff]) > 0,
    "the tune's own Q: was honoured",
  )
})

test("abcToMidiBlob wraps the same bytes for a browser download", async () => {
  const bytes = await abcToMidiBytes(spiral, { instrumentId: "sawtooth" })
  const blob = await abcToMidiBlob(spiral, { instrumentId: "sawtooth" })

  assert.equal(blob.type, "audio/midi")
  assert.equal(blob.size, bytes.length)
  assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), bytes)
})
