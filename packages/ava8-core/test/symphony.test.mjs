import assert from "node:assert/strict"
import test from "node:test"

import {
  UnknownGlyphError,
  abcTitle,
  buildSymphony,
  getGlyph,
  parseAbcHeaders,
  splitAbcTunes,
  symphonyDurationBeats,
  symphonyToAbc,
  validateAbc,
} from "../dist/index.js"

test("buildSymphony defaults to every glyph of the loaded cosmology", () => {
  const symphony = buildSymphony()

  assert.equal(symphony.title, "CHAOSOPHIA Symphony")
  assert.deepEqual(symphony.movements.map((m) => m.glyph), ["spiral", "puzzle", "feather", "crystal"])
  assert.deepEqual(symphony.movements.map((m) => m.tempo), [84, 84, 84, 84])
  assert.deepEqual(symphony.movements.map((m) => m.instrumentId), ["sine", "sine", "sine", "sine"])
  assert.deepEqual(symphony.movements.map((m) => m.repeats), [1, 1, 1, 1])
})

test("buildSymphony honours an explicit spec and clamps the tempo", () => {
  const symphony = buildSymphony({
    title: "Two Movements",
    glyphs: ["crystal", "spiral"],
    tempo: 5000,
    instrumentId: "triangle",
  })

  assert.equal(symphony.title, "Two Movements")
  assert.deepEqual(symphony.movements.map((m) => m.glyph), ["crystal", "spiral"])
  assert.equal(symphony.movements[0].tempo, 240, "clamped to tempoLimits.max")
  assert.equal(symphony.movements[0].instrumentId, "triangle")
})

test("symphonyToAbc numbers X: sequentially even though every glyph declares X:1", () => {
  const abc = symphonyToAbc(buildSymphony())
  const tunes = splitAbcTunes(abc)

  assert.equal(tunes.length, 4)
  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).index), ["1", "2", "3", "4"])

  for (const id of ["spiral", "puzzle", "feather", "crystal"]) {
    assert.equal(parseAbcHeaders(getGlyph(id).abcNotation).index, "1", "the source really does collide")
  }
})

test("symphonyToAbc titles each movement and stamps the tempo", () => {
  const abc = symphonyToAbc(buildSymphony({ title: "Ava8", tempo: 108 }))
  const tunes = splitAbcTunes(abc)

  assert.deepEqual(tunes.map((t) => abcTitle(t)), [
    "Ava8 — The Spiral Awakens",
    "Ava8 — The Puzzle Connects",
    "Ava8 — The Feather Flies",
    "Ava8 — The Crystal Preserves",
  ])
  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).tempo), [108, 108, 108, 108])
})

test("symphonyToAbc keeps each movement's own key and meter", () => {
  const tunes = splitAbcTunes(symphonyToAbc(buildSymphony()))

  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).key), ["Cmin", "G", "A", "D"])
  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).meter), ["4/4", "4/4", "4/4", "4/4"])
  assert.deepEqual(tunes.map((t) => parseAbcHeaders(t).unitNoteLength), ["1/8", "1/8", "1/8", "1/8"])
})

test("every movement of a rendered symphony validates", () => {
  for (const tune of splitAbcTunes(symphonyToAbc(buildSymphony()))) {
    const report = validateAbc(tune)
    assert.equal(report.valid, true, `${abcTitle(tune)}: ${report.errors.join("; ")}`)
  }
})

test("symphonyToAbc repeats a movement body without adding tunes", () => {
  const single = symphonyToAbc({ title: "R", movements: [{ glyph: "spiral", tempo: 84 }] })
  const tripled = symphonyToAbc({ title: "R", movements: [{ glyph: "spiral", tempo: 84, repeats: 3 }] })

  assert.equal(splitAbcTunes(single).length, 1)
  assert.equal(splitAbcTunes(tripled).length, 1, "repeats stay inside one tune")

  const bodyOf = (abc) => abc.split("\n").slice(abc.split("\n").findIndex((l) => l.startsWith("K:")) + 1)
  assert.equal(bodyOf(single).length, 1)
  assert.equal(bodyOf(tripled).length, 3)
  assert.deepEqual(bodyOf(tripled), ["C2E2G2c2|G2E2C4|", "C2E2G2c2|G2E2C4|", "C2E2G2c2|G2E2C4|"])
})

test("symphonyToAbc rejects a movement naming a glyph that is not loaded", () => {
  assert.throws(
    () => symphonyToAbc({ title: "Broken", movements: [{ glyph: "dragon" }] }),
    UnknownGlyphError,
  )
})

test("symphonyToAbc of an empty symphony is an empty string", () => {
  assert.equal(symphonyToAbc({ title: "Silence", movements: [] }), "")
})

test("symphonyDurationBeats sums one beat per note, times repeats", () => {
  // spiral 7 + puzzle 7 + feather 7 + crystal 8
  assert.equal(symphonyDurationBeats(buildSymphony()), 29)

  assert.equal(symphonyDurationBeats({ title: "x", movements: [{ glyph: "crystal" }] }), 8)
  assert.equal(symphonyDurationBeats({ title: "x", movements: [{ glyph: "crystal", repeats: 3 }] }), 24)
  assert.equal(symphonyDurationBeats({ title: "x", movements: [] }), 0)
  assert.equal(
    symphonyDurationBeats({ title: "x", movements: [{ glyph: "spiral", repeats: 0 }] }),
    7,
    "repeats below 1 still play the movement once",
  )
})
