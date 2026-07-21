import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import { inferArtifactKind, observeCompositionManifest } from "../dist/index.js"

const fixtureUrl = new URL("./fixtures/composition-musical.fixture.json", import.meta.url)

async function fixture() {
  return JSON.parse(await readFile(fixtureUrl, "utf8"))
}

const relativePath = "ep131-every-device-one-song/composition.json"

function observe(input) {
  return observeCompositionManifest(input, { relativePath })
}

test("observes a musical manifest deterministically without mutating the source", async () => {
  const input = await fixture()
  const before = structuredClone(input)

  const first = observe(input)
  const second = observe(input)

  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
})

test("projects the songwriting layer instead of sweeping it into unmappedFields", async () => {
  const observation = observe(await fixture())

  assert.deepEqual(observation.musical.chords, ["Am", "F", "C", "G"])
  assert.equal(observation.musical.rhythm, "4/4 fingerpick")
  assert.equal(observation.musical.bpm, 96)
  assert.equal(observation.musical.bpmDetected, true)
  assert.equal(observation.musical.key, "A minor")
  assert.equal(observation.musical.capo, "2")

  // The whole point of the 0.3.0 extension: none of these leak through.
  for (const field of ["chords", "sections", "rhythm", "bpm", "bpmDetected", "key", "capo", "midi"]) {
    assert.equal(observation.unmappedFields[field], undefined, `${field} must be projected`)
  }
  assert.deepEqual(observation.unmappedFields, { futureConsumerHint: { readOnly: true } })
})

test("keeps both chord shapes rather than normalizing one away", async () => {
  const observation = observe(await fixture())
  const [verse, chorus] = observation.musical.sections

  assert.deepEqual(verse.chords, ["Am", "F", "C", "G"])
  assert.equal(chorus.chords, "C, G, Am, F")
})

test("summarizes section MIDI while preserving the raw note array", async () => {
  const observation = observe(await fixture())
  const [verse] = observation.musical.sections

  assert.deepEqual(verse.midi, {
    source: "260715091204.mid",
    duration: 12.482,
    noteCount: 3,
  })
  assert.equal(verse.unmappedFields.midi.notes.length, 3)
  assert.equal(verse.unmappedFields.midi.notes[0].note, "A3")
})

test("preserves unrecognized section fields rather than dropping them", async () => {
  const observation = observe(await fixture())
  const [, chorus] = observation.musical.sections

  assert.equal(chorus.unmappedFields.wobble, "unknown-section-field")
})

test("classifies MIDI and video clips as themselves, not as audio", async () => {
  const observation = observe(await fixture())
  const kindOf = (name) =>
    observation.artifacts.find((artifact) => artifact.relativePath.endsWith(name))?.kind

  assert.equal(kindOf("260715091204.m4a"), "audio")
  assert.equal(kindOf("260715093311.mp4"), "video")
  assert.equal(kindOf("260715102200.mid"), "midi")
  assert.equal(kindOf("transcription_20260715094102_FR.txt"), "transcript")
})

test("resolves top-level MIDI entries by their source field", async () => {
  const observation = observe(await fixture())
  const midi = observation.artifacts.find((artifact) => artifact.kind === "midi")

  assert.equal(midi.relativePath, "ep131-every-device-one-song/260715102200.mid")
  assert.equal(midi.metadata.noteCount, 1)
  assert.equal(midi.metadata.source, undefined, "source becomes relativePath, not metadata")
})

test("omits the musical layer entirely when the manifest carries no musical field", () => {
  const observation = observeCompositionManifest(
    { title: "Hand authored", slug: "ep097-ceremony-agent-skills", clips: [] },
    { relativePath: "ep097-ceremony-agent-skills/composition.json" },
  )

  assert.equal(observation.musical, undefined)
})

test("diagnoses malformed musical metadata without discarding the manifest", () => {
  const observation = observeCompositionManifest(
    { slug: "ep200-x", bpm: "fast", key: 12, chords: "Am F", sections: {} },
    { relativePath: "ep200-x/composition.json" },
  )

  const codes = observation.diagnostics
    .filter((diagnostic) => diagnostic.code === "composition.invalid-musical-metadata")
    .map((diagnostic) => diagnostic.path)
    .sort()

  assert.deepEqual(codes, ["bpm", "chords", "key", "sections"])
  assert.deepEqual(observation.musical, {})
})

test("exports the shared helpers downstream packages need", () => {
  assert.equal(inferArtifactKind("take.mid"), "midi")
  assert.equal(inferArtifactKind("take.mp4"), "video")
  assert.equal(inferArtifactKind("take.opus"), "audio")
})
