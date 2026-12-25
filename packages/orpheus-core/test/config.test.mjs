import assert from "node:assert/strict"
import test from "node:test"

import {
  InvalidMusicDataError,
  UnknownGlyphError,
  ava8Config,
  defaultMusicData,
  getGlyph,
  glyphIds,
  glyphInstrumentSettings,
  glyphs,
  instruments,
  loadMusicData,
  nextGlyph,
  resetMusicData,
  symphonyToAbc,
  buildSymphony,
} from "../dist/index.js"

// A cosmology that has nothing to do with Chaosophia — the point of loadMusicData.
const TIDE = {
  glyphs: {
    ebb: {
      name: "Ebb",
      emoji: "🌊",
      color: "#0ea5e9",
      description: "Water withdrawing",
      notes: ["D4", "A3", "F3"],
      abcNotation: "X:1\nT:Ebb\nM:3/4\nL:1/8\nK:Dm\nD2A,2F,2|",
    },
    flood: {
      name: "Flood",
      emoji: "🌕",
      color: "#f97316",
      description: "Water returning",
      notes: ["F3", "A3", "D4"],
      abcNotation: "X:1\nT:Flood\nM:3/4\nL:1/8\nK:Dm\nF,2A,2D2|",
    },
  },
  instruments: {
    reed: {
      id: "reed",
      name: "Reed",
      icon: "🎋",
      description: "A single reed",
      oscillatorType: "sawtooth",
      envelope: { attack: 0.1, decay: 0.2, sustain: 0.8, release: 0.4 },
    },
  },
  glyphInstrumentSettings: {
    ebb: { oscillatorType: "triangle", effects: { filter: { type: "lowpass", frequency: 700, Q: 2 } } },
  },
}

test.afterEach(() => {
  resetMusicData()
})

test("ava8Config carries Ava8/lib/config.json verbatim", () => {
  assert.equal(ava8Config.app.name, "CHAOSOPHIA")
  assert.equal(ava8Config.app.author, "Guillaume Descoteaux-Isabelle")
  assert.equal(ava8Config.app.license, "CC BY-NC 4.0")
  assert.deepEqual(ava8Config.defaults, {
    tempo: 84,
    instrumentId: "sine",
    volume: 71,
    startingGlyph: "spiral",
  })
  assert.deepEqual(ava8Config.audio.filter, {
    defaultType: "lowpass",
    defaultFrequency: 2000,
    defaultQ: 1,
  })
  assert.deepEqual(ava8Config.audio.tempoRanges.largo, { min: 40, max: 59 })
  assert.deepEqual(ava8Config.audio.tempoRanges.presto, { min: 200, max: 240 })
  assert.equal(ava8Config.ui.mobileBreakpoint, 768)
  assert.equal(ava8Config.ui.maxEchoHistory, 8)
  assert.equal(ava8Config.ui.noteDurationMultiplier, 0.8)
  assert.deepEqual(ava8Config.ui.visualizer, { minScale: 0.5, maxScale: 3, swipeThreshold: 50 })
  assert.equal(ava8Config.fullscreen.overlayDuration, 1500)
})

test("loadMusicData swaps the whole cosmology", () => {
  assert.deepEqual(glyphIds(), ["spiral", "puzzle", "feather", "crystal"])

  loadMusicData(TIDE)

  assert.deepEqual(glyphIds(), ["ebb", "flood"])
  assert.equal(getGlyph("ebb").name, "Ebb")
  assert.equal(getGlyph("ebb").id, "ebb", "id is derived from the record key")
  assert.deepEqual(getGlyph("flood").notes, ["F3", "A3", "D4"])
  assert.throws(() => getGlyph("spiral"), UnknownGlyphError)
})

test("loadMusicData re-points the instruments live binding, not a stale snapshot", () => {
  assert.deepEqual(instruments.map((i) => i.id), ["sine", "triangle", "square", "sawtooth", "custom"])

  loadMusicData(TIDE)

  // `instruments` was imported once, at the top of this file. It must have moved.
  assert.deepEqual(instruments.map((i) => i.id), ["reed"])
  assert.equal(instruments[0].name, "Reed")
})

test("loadMusicData re-points nextGlyph and glyphInstrumentSettings too", () => {
  loadMusicData(TIDE)

  assert.equal(nextGlyph("ebb", "left"), "flood")
  assert.equal(nextGlyph("flood", "left"), "ebb", "wraps within the new cosmology")
  assert.equal(nextGlyph("ebb", "right"), "flood")

  assert.deepEqual(glyphInstrumentSettings("ebb"), {
    oscillatorType: "triangle",
    effects: { filter: { type: "lowpass", frequency: 700, Q: 2 } },
  })
  assert.deepEqual(glyphInstrumentSettings("flood"), { oscillatorType: "sine" })
})

test("a symphony composes over the loaded cosmology", () => {
  loadMusicData(TIDE)

  const abc = symphonyToAbc(buildSymphony({ title: "Tide", tempo: 96 }))
  assert.match(abc, /^X:1\n/)
  assert.match(abc, /X:2\n/)
  assert.match(abc, /T:Tide — Ebb/)
  assert.match(abc, /T:Tide — Flood/)
  assert.equal(abc.includes("Spiral"), false)
})

test("resetMusicData restores the shipped cosmology everywhere", () => {
  loadMusicData(TIDE)
  assert.deepEqual(glyphIds(), ["ebb", "flood"])

  resetMusicData()

  assert.deepEqual(glyphIds(), ["spiral", "puzzle", "feather", "crystal"])
  assert.deepEqual(instruments.map((i) => i.id), ["sine", "triangle", "square", "sawtooth", "custom"])
  assert.equal(getGlyph("spiral").name, "The Spiral Awakens")
  assert.deepEqual(glyphInstrumentSettings("spiral"), {
    oscillatorType: "sine",
    effects: { filter: { type: "lowpass", frequency: 1500, Q: 2 } },
  })
  assert.throws(() => getGlyph("ebb"), UnknownGlyphError)
})

test("loading a cosmology does not mutate the built-in one", () => {
  const shipped = defaultMusicData()
  loadMusicData(TIDE)

  assert.deepEqual(Object.keys(shipped.glyphs), ["spiral", "puzzle", "feather", "crystal"])
  assert.equal(shipped.glyphs.spiral.name, "The Spiral Awakens")
})

test("a loaded cosmology is copied, so later mutation of the caller's object is inert", () => {
  const mutable = JSON.parse(JSON.stringify(TIDE))
  loadMusicData(mutable)
  mutable.glyphs.ebb.name = "Tampered"

  assert.equal(getGlyph("ebb").name, "Ebb")
})

test("loadMusicData rejects data it cannot use", () => {
  assert.throws(() => loadMusicData(null), InvalidMusicDataError)
  assert.throws(() => loadMusicData({}), InvalidMusicDataError)
  assert.throws(() => loadMusicData({ glyphs: "nope" }), InvalidMusicDataError)
  assert.deepEqual(glyphIds(), ["spiral", "puzzle", "feather", "crystal"], "a rejected load changes nothing")
})

test("a partial glyph record is filled with usable defaults rather than undefined", () => {
  loadMusicData({ glyphs: { bare: {} }, instruments: {}, glyphInstrumentSettings: {} })

  assert.deepEqual(getGlyph("bare"), {
    id: "bare",
    name: "bare",
    emoji: "",
    color: "#000000",
    description: "",
    notes: [],
    abcNotation: "",
  })
  assert.deepEqual(glyphs().bare.notes, [])
})
