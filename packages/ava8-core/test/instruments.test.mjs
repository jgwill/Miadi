import assert from "node:assert/strict"
import test from "node:test"

import { getInstrumentById, instrumentMidiProgram, instruments } from "../dist/index.js"

test("the shipped registry holds the five Ava8 instruments in declaration order", () => {
  assert.deepEqual(
    instruments.map((i) => i.id),
    ["sine", "triangle", "square", "sawtooth", "custom"],
  )
  assert.deepEqual(
    instruments.map((i) => i.name),
    ["Crystal Bell", "Wooden Flute", "Digital Harp", "Cosmic Strings", "Glyph Resonator"],
  )
})

test("an instrument carries its envelope and effects verbatim", () => {
  assert.deepEqual(getInstrumentById("sine"), {
    id: "sine",
    name: "Crystal Bell",
    icon: "✨",
    description: "Pure, clear tones with a gentle shimmer",
    oscillatorType: "sine",
    envelope: { attack: 0.02, decay: 0.1, sustain: 0.6, release: 0.5 },
    effects: { filter: { type: "lowpass", frequency: 2000, Q: 1 } },
  })
  assert.equal(getInstrumentById("custom").effects.distortion, 0.1)
  assert.equal(getInstrumentById("custom").oscillatorType, "sine", "the Resonator is a sine at rest")
})

test("getInstrumentById falls back to the first instrument, as the prototype did", () => {
  assert.equal(getInstrumentById("no-such-instrument").id, "sine")
  assert.equal(getInstrumentById("").id, "sine")
})

test("instrumentMidiProgram reproduces the General MIDI table lifted from echo-composer.tsx", () => {
  assert.equal(instrumentMidiProgram("sine"), 10) // Music Box
  assert.equal(instrumentMidiProgram("triangle"), 73) // Flute
  assert.equal(instrumentMidiProgram("square"), 46) // Harp
  assert.equal(instrumentMidiProgram("sawtooth"), 48) // String Ensemble
  assert.equal(instrumentMidiProgram("custom"), 11) // Vibraphone
  assert.equal(instrumentMidiProgram("anything-else"), 0) // Acoustic Grand Piano
  assert.equal(instrumentMidiProgram(""), 0)
})

test("every shipped instrument id maps to a legal GM program number", () => {
  for (const instrument of instruments) {
    const program = instrumentMidiProgram(instrument.id)
    assert.ok(Number.isInteger(program) && program >= 0 && program <= 127, `${instrument.id} -> ${program}`)
  }
})
