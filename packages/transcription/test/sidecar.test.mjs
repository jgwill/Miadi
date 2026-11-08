import assert from "node:assert/strict"
import { test } from "node:test"

import { parseSidecar, sidecarPathFor, readSidecar } from "../dist/sidecar.js"

test("sidecarPathFor swaps the extension the way the recorder does", () => {
  assert.equal(sidecarPathFor("/lib/260715154139.m4a"), "/lib/260715154139.json")
  assert.equal(sidecarPathFor("/lib/take.mp4"), "/lib/take.json")
})

test("a take with no sidecar has no words — an absence, not an error", async () => {
  assert.equal(await readSidecar("/nonexistent/take.m4a"), undefined)
})

test("the recorder's on-disk shape reads into the neutral shape", () => {
  const sidecar = parseSidecar({
    filename: "260715154139.m4a",
    timestamp: "2026-07-15T21:27:15.000Z",
    french: "Texte français",
    english: "English text",
  })
  assert.equal(sidecar.spoken, "Texte français")
  assert.equal(sidecar.english, "English text")
  assert.equal(sidecar.spokenLang, "fr")
  assert.equal(sidecar.raw.french, "Texte français")
})

test("a forward-looking sidecar with an explicit spoken language also reads", () => {
  const sidecar = parseSidecar({
    filename: "t.m4a", timestamp: "x", spoken: "Hola", spokenLang: "es", english: "Hello",
  })
  assert.equal(sidecar.spoken, "Hola")
  assert.equal(sidecar.spokenLang, "es")
})

test("a malformed advisory is dropped rather than failing the whole read", () => {
  const sidecar = parseSidecar({
    filename: "t.m4a", timestamp: "x", french: "a", english: "b",
    corrections: [{ nope: true }, { term: "Niro", suggestion: "Nyro" }],
  })
  assert.equal(sidecar.corrections.length, 1)
  assert.equal(sidecar.corrections[0].suggestion, "Nyro")
})

test("capture-service's own keys read, whatever the language was spoken", () => {
  // @miadi/capture-service writes { language, transcription, translation } and
  // adds the ancestor `french` key only when the language IS French. Read
  // through the ancestor keys alone, every other language came back empty.
  const es = parseSidecar({
    filename: "take.m4a", timestamp: "x", language: "es", model: "whisper-large-v3",
    transcription: "Hola, esto es una prueba", translation: "Hello, this is a test",
  })
  assert.equal(es.spoken, "Hola, esto es una prueba")
  assert.equal(es.spokenLang, "es")
  assert.equal(es.english, "Hello, this is a test")
})

test("the ancestor's french key still wins nothing it should not", () => {
  // Both generations present: the neutral keys are believed first.
  const both = parseSidecar({
    filename: "t.m4a", timestamp: "x", language: "fr",
    spoken: "neutre", transcription: "service", french: "ancêtre",
    english: "english", translation: "service english",
  })
  assert.equal(both.spoken, "neutre")
  assert.equal(both.english, "english")
})
