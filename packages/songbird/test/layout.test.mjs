// Ported from miadisabelle/gmtermux tests/songbird-take-card.test.js (#52):
// the take card's geometry. The pixel views that mount it stay in gmtermux.
import test from "node:test"
import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"

import { centsOff, layoutTake, noteNameOf } from "../dist/index.js"

const sung = (midi, start, duration, hzMean) => ({ midi, start, duration, hzMean })

test("noteNameOf folds midi into name and octave", () => {
  assert.equal(noteNameOf(60), "C4")
  assert.equal(noteNameOf(69), "A4")
  assert.equal(noteNameOf(57), "A3")
})

test("centsOff measures distance from the equal-tempered center", () => {
  assert.equal(centsOff({ midi: 69, hzMean: 440 }), 0)
  assert.equal(centsOff({ midi: 69, hzMean: 445 }), 20)
  assert.equal(centsOff({ midi: 69 }), 0) // no hzMean — no claim
})

test("rows are the distinct pitches sung, highest on top", () => {
  const layout = layoutTake([sung(60, 0, 0.5), sung(64, 0.5, 0.5), sung(60, 1, 0.5)])
  assert.deepEqual(layout.rows.map((r) => r.midi), [64, 60])
  assert.deepEqual(layout.rows.map((r) => r.name), ["E4", "C4"])
  assert.ok(layout.rows[0].y < layout.rows[1].y)
})

test("blocks land at their time positions", () => {
  const layout = layoutTake([sung(60, 0, 1), sung(62, 1, 1)], { width: 560 })
  const px = (560 - layout.labelPad) / 2
  assert.equal(layout.blocks[0].x, layout.labelPad)
  assert.equal(layout.blocks[1].x, layout.labelPad + px)
  assert.equal(Math.round(layout.blocks[0].w), Math.round(px))
})

test("intonation flag: within 15 cents is in tune", () => {
  const layout = layoutTake([sung(69, 0, 1, 440), sung(69, 1, 1, 447)])
  assert.equal(layout.blocks[0].inTune, true)
  assert.equal(layout.blocks[1].inTune, false) // ~27 cents sharp
})

test("ghosts appear only where alignment moved a note", () => {
  const raw = [sung(60, 0.03, 0.4), sung(62, 0.52, 0.4)]
  const aligned = [sung(60, 0, 0.5), sung(62, 0.5, 0.5)]
  const layout = layoutTake(aligned, { rawNotes: raw, aligned: true, bpm: 120 })
  assert.equal(layout.ghosts.length, 2)
  const none = layoutTake(aligned, { rawNotes: aligned, aligned: true, bpm: 120 })
  assert.equal(none.ghosts.length, 0)
  const off = layoutTake(aligned, { rawNotes: raw, aligned: false })
  assert.equal(off.ghosts.length, 0)
})

test("beat lines only when a grid applied, one per beat", () => {
  const notes = [sung(60, 0, 2)]
  const gridded = layoutTake(notes, { aligned: true, bpm: 120 })
  assert.equal(gridded.beats.length, 5) // 0, 0.5, 1, 1.5, 2 at 120 BPM
  assert.equal(gridded.beats[0].label, "1")
  const free = layoutTake(notes, { aligned: false, bpm: 120 })
  assert.equal(free.beats.length, 0)
})

test("unusable pitches are left out of rows and blocks", () => {
  const layout = layoutTake([sung(60, 0, 1), { midi: 300, start: 1, duration: 1 }])
  assert.equal(layout.rows.length, 1)
  assert.equal(layout.blocks.length, 1)
})

test("the package runs in a browser: no Node built-in anywhere in dist", async () => {
  const files = (await readdir(new URL("../dist/", import.meta.url))).filter((f) => f.endsWith(".js"))
  assert.ok(files.length >= 5)
  for (const file of files) {
    const source = await readFile(new URL(`../dist/${file}`, import.meta.url), "utf8")
    assert.doesNotMatch(source, /from "node:|require\(|\bprocess\.|\bBuffer\b/, file)
  }
})
