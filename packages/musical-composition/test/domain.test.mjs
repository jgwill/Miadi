import assert from "node:assert/strict"
import test from "node:test"

import {
  MUSICAL_COMPOSITION_DOMAIN,
  SONGWRITING_LAYER,
} from "../dist/index.js"

test("the domain carries its ruled name", () => {
  assert.equal(MUSICAL_COMPOSITION_DOMAIN, "musical-composition")
})

test("the songwriting layer is exactly what the vocabulary law names", () => {
  assert.deepEqual(
    [...SONGWRITING_LAYER],
    ["key", "capo", "tempo", "sections", "chords"],
  )
})

test("a file's media kind follows the tables, and .mp3 is audio", async () => {
  const { AUDIO_EXTENSIONS, VOICE_EXTENSIONS, mediaKindOf } = await import("../dist/index.js")
  assert.ok(AUDIO_EXTENSIONS.includes(".mp3"))
  assert.equal(mediaKindOf("opus-020-la-foudre-au-ventre.mp3"), "audio")
  assert.equal(mediaKindOf("260822151611.M4A"), "audio")
  assert.equal(mediaKindOf("take.webm"), "video")
  assert.equal(mediaKindOf("take.mid"), "midi")
  assert.equal(mediaKindOf("img_20260818235812.jpg"), "image")
  assert.equal(mediaKindOf("notes.txt"), null)
  assert.ok(VOICE_EXTENSIONS.includes(".webm") && VOICE_EXTENSIONS.includes(".m4a"))
})
