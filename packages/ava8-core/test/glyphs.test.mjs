import assert from "node:assert/strict"
import test from "node:test"

import {
  UnknownGlyphError,
  getGlyph,
  glyphIds,
  glyphInstrumentSettings,
  glyphs,
  nextGlyph,
} from "../dist/index.js"

const IDS = ["spiral", "puzzle", "feather", "crystal"]

test("the shipped cosmology is the four Ava8 glyphs in declaration order", () => {
  assert.deepEqual(glyphIds(), IDS)
  assert.equal(Object.keys(glyphs()).length, 4)
})

test("getGlyph returns the full record, with the id filled in from the key", () => {
  assert.deepEqual(getGlyph("spiral"), {
    id: "spiral",
    name: "The Spiral Awakens",
    emoji: "🌀",
    color: "#6366f1",
    description: "Curiosity, awakening, emergence",
    notes: ["C4", "E4", "G4", "C5", "G4", "E4", "C4"],
    abcNotation: "X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|",
  })
  assert.equal(getGlyph("crystal").notes.length, 8)
})

test("getGlyph throws a typed error listing what is available", () => {
  assert.throws(() => getGlyph("dragon"), UnknownGlyphError)
  try {
    getGlyph("dragon")
    assert.fail("expected UnknownGlyphError")
  } catch (err) {
    assert.equal(err.name, "UnknownGlyphError")
    assert.equal(err.id, "dragon")
    assert.deepEqual(err.available, IDS)
  }
})

test("nextGlyph advances on 'left' and wraps at the end", () => {
  assert.equal(nextGlyph("spiral", "left"), "puzzle")
  assert.equal(nextGlyph("puzzle", "left"), "feather")
  assert.equal(nextGlyph("feather", "left"), "crystal")
  assert.equal(nextGlyph("crystal", "left"), "spiral", "wraps past the last glyph")
})

test("nextGlyph retreats on 'right' and wraps at the start", () => {
  assert.equal(nextGlyph("crystal", "right"), "feather")
  assert.equal(nextGlyph("feather", "right"), "puzzle")
  assert.equal(nextGlyph("puzzle", "right"), "spiral")
  assert.equal(nextGlyph("spiral", "right"), "crystal", "wraps before the first glyph")
})

test("nextGlyph walks the full cycle in both directions and returns home", () => {
  let forward = "spiral"
  for (let i = 0; i < IDS.length; i++) forward = nextGlyph(forward, "left")
  assert.equal(forward, "spiral")

  let backward = "spiral"
  for (let i = 0; i < IDS.length; i++) backward = nextGlyph(backward, "right")
  assert.equal(backward, "spiral")
})

test("nextGlyph treats an unknown current glyph as the start of the walk", () => {
  assert.equal(nextGlyph("dragon", "left"), "puzzle")
  assert.equal(nextGlyph("dragon", "right"), "crystal")
})

test("glyphInstrumentSettings returns the per-glyph timbre overrides", () => {
  assert.deepEqual(glyphInstrumentSettings("spiral"), {
    oscillatorType: "sine",
    effects: { filter: { type: "lowpass", frequency: 1500, Q: 2 } },
  })
  assert.deepEqual(glyphInstrumentSettings("feather"), {
    oscillatorType: "square",
    effects: { filter: { type: "highpass", frequency: 800, Q: 1 }, distortion: 0.05 },
  })
  assert.equal(glyphInstrumentSettings("crystal").effects.distortion, 0.1)
})

test("glyphInstrumentSettings falls back to a bare sine for an unknown glyph", () => {
  assert.deepEqual(glyphInstrumentSettings("dragon"), { oscillatorType: "sine" })
})

test("glyphs() hands back a live view, not a snapshot taken at module load", () => {
  assert.equal(glyphs(), glyphs(), "same object identity while nothing has been loaded")
  assert.equal(glyphs().spiral.name, "The Spiral Awakens")
})
