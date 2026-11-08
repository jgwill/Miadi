// `midi[].notes` is two things in William's compositions: the notes of a take,
// or a sentence about an ABC render (jamai/op003-la-bifurcation-ep333 entries
// 1 and 3). The fixtures are those entries as they are on disk in
// /srv/miadi/episodes/miadi-studio, with each note list cut to two and the
// composition note cut to its first line. A reader gets one shape; nothing is
// rewritten.
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"

import { CompositionStore, readManifestTakes, readMidiTake } from "../dist/index.js"

const fixture = (name) => fs.readFileSync(new URL(`./fixtures/${name}.composition.json`, import.meta.url), "utf8")

function stage(name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "composition-shapes-"))
  const slug = JSON.parse(fixture(name)).slug
  fs.mkdirSync(path.join(root, slug))
  const file = path.join(root, slug, "composition.json")
  fs.writeFileSync(file, fixture(name))
  return { store: new CompositionStore({ root }), slug, file, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) }
}

test("a sentence where the notes go is read as a comment; notes are always notes", async (t) => {
  const { store, slug, cleanup } = stage("op003-la-bifurcation-ep333")
  t.after(cleanup)
  const composition = await store.get(slug)
  const [render, sung, variation] = composition.midi

  assert.deepEqual(render.notes, [])
  assert.match(render.comment, /^rendu ABC→MIDI ; le changement de programme voix 2 au tick/)
  assert.equal(render.noteCount, null, "an ABC render's notes were never counted")
  assert.equal("songbird" in render, false, "songbird: false is absent, not false")
  assert.equal(render.key, "Dm")
  assert.equal(render.voice, "2 voix (V:1 alto · V:2 flûte)")

  assert.equal(sung.notes.length, 2)
  assert.deepEqual(Object.keys(sung.notes[0]).sort(), ["dur", "hz", "midi", "note", "start", "vel"])
  assert.equal(sung.comment, undefined)
  assert.equal(sung.noteCount, 119, "the stored count is kept")
  assert.equal(sung.songbird.notes.length, 2)

  assert.deepEqual(variation.notes, [])
  assert.match(variation.comment, /^rendu ABC→MIDI · 66 mesures en 4\/4 à 144/)

  // Every host's first move is the one that failed: slice and map.
  for (const take of composition.midi) assert.ok(Array.isArray(take.notes.slice(0, 8).map((n) => n.note)))
  assert.equal(typeof composition.notes, "string", "the composition's own notes stay prose")
})

test("arrays everywhere read as they are", async (t) => {
  const { store, slug, cleanup } = stage("op001-songbird-spark-rel-ep317")
  t.after(cleanup)
  const composition = await store.get(slug)
  const stored = JSON.parse(fixture("op001-songbird-spark-rel-ep317")).midi
  assert.equal(composition.midi.length, 3)
  for (const [i, take] of composition.midi.entries()) {
    assert.deepEqual(take.notes, stored[i].notes)
    assert.equal(take.comment, undefined)
    assert.equal(take.source, stored[i].source)
  }
})

test("reading never rewrites the file, and a write keeps every take as it was stored", async (t) => {
  const { store, slug, file, cleanup } = stage("op003-la-bifurcation-ep333")
  t.after(cleanup)
  const before = fs.readFileSync(file, "utf8")
  await store.get(slug)
  await store.list()
  assert.equal(fs.readFileSync(file, "utf8"), before)

  const result = await store.update(slug, { key: "D minor" })
  assert.equal(result.success, true)
  assert.match(result.composition.midi[0].comment, /^rendu ABC→MIDI/, "the answer reads like get()")
  const after = JSON.parse(fs.readFileSync(file, "utf8"))
  assert.equal(after.key, "D minor")
  assert.deepEqual(after.midi, JSON.parse(before).midi, "notes stay a sentence on disk, songbird stays false")
})

test("readMidiTake: a section's take, a non-object, and notes without a usable pitch", () => {
  assert.equal(readMidiTake(null), null)
  assert.equal(readMidiTake("x.mid"), null)
  const take = readMidiTake({
    source: "x.mid",
    notes: [{ midi: 60, start: 0, dur: 0.5 }, { midi: 300 }, null, "C4", { midi: "61.5" }],
    extra: "kept",
  })
  assert.deepEqual(take.notes, [{ note: "C4", midi: 60, hz: 261.63, vel: 100, start: 0, dur: 0.5 }])
  assert.equal(take.noteCount, 1, "an uncounted list is counted")
  assert.equal(take.extra, "kept")
  assert.equal(take.recordedAt, "")

  const view = readManifestTakes({ title: "t", slug: "t", sections: [{ name: "A", midi: { source: "a.mid", notes: "hummed" } }, { name: "B", midi: 7 }, "odd"] })
  assert.equal(view.sections[0].midi.comment, "hummed")
  assert.deepEqual(view.sections[0].midi.notes, [])
  assert.equal("midi" in view.sections[1], false)
  assert.equal(view.sections[2], "odd")
})
