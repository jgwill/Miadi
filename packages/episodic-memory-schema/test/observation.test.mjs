import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import {
  SCHEMA_VERSION,
  observeCompositionManifest,
} from "../dist/index.js"

const fixtureUrl = new URL("./fixtures/episode097.composition.fixture.json", import.meta.url)

async function fixture() {
  return JSON.parse(await readFile(fixtureUrl, "utf8"))
}

const relativePath = "ep097-ceremony-agent-skills/composition.json"

test("observes Episode 097 deterministically without mutating the source", async () => {
  const input = await fixture()
  const before = structuredClone(input)

  const first = observeCompositionManifest(input, { relativePath })
  const second = observeCompositionManifest(input, { relativePath })

  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
  assert.equal(
    first.id,
    "episode-observation:composition-json:ep097-ceremony-agent-skills%2Fcomposition.json",
  )
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "episode-number" && value === "97"))
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "slug" && value === "ep097-ceremony-agent-skills"))
})

test("recognizes source metadata while preserving unknown fields", async () => {
  const observation = observeCompositionManifest(await fixture(), { relativePath })

  assert.deepEqual(observation.unmappedFields, {
    futureConsumerHint: { readOnly: true },
  })
  assert.deepEqual(observation.sourceMetadata.skillSeeds, [
    "miadi-episode-intake",
    "miadi-relational-routing",
  ])
  assert.equal(observation.sourceMetadata.created, "2026-06-26T11:53:16-04:00")
  assert.equal(observation.sourceMetadata.notes, "Develops reusable agent capabilities from a ceremony recording.")
})

test("diagnoses and preserves invalid known metadata", () => {
  const observation = observeCompositionManifest(
    { created: 97, skillSeeds: ["valid", 1] },
    { relativePath },
  )

  assert.deepEqual(observation.sourceMetadata, {})
  assert.deepEqual(observation.unmappedFields, { created: 97, skillSeeds: ["valid", 1] })
  assert.equal(
    observation.diagnostics.filter(({ code }) => code === "composition.invalid-metadata").length,
    2,
  )
})

test("projects clips, texts, and images into source-relative artifact references", async () => {
  const observation = observeCompositionManifest(await fixture(), { relativePath })

  assert.deepEqual(
    observation.artifacts.map(({ kind, relativePath: path }) => [kind, path]),
    [
      ["audio", "ep097-ceremony-agent-skills/260626115316.m4a"],
      ["transcript", "ep097-ceremony-agent-skills/transcription_20260628212702_EN.txt"],
      ["image", "ep097-ceremony-agent-skills/ceremony-map.png"],
    ],
  )
  assert.equal(observation.artifacts[1].sourceArtifact, "260626115316.m4a")
  assert.equal(observation.artifacts[0].metadata.sourcePath, "/sdcard/Recordings-nyro/260626115316.m4a")
})

test("projects relatedEpisodes and branchOf as distinct relations", async () => {
  const observation = observeCompositionManifest(await fixture(), { relativePath })

  assert.deepEqual(
    observation.relations.map(({ kind, target }) => [kind, target.value]),
    [
      ["related-to", "ep090-networking-ceremony"],
      ["branch-of", "ep090-networking-ceremony"],
    ],
  )
})

test("reports absent optional arrays instead of failing", () => {
  const observation = observeCompositionManifest(
    { title: "Descriptor-light episode", extra: 1 },
    { relativePath: "episode-075/composition.json" },
  )

  assert.deepEqual(observation.artifacts, [])
  assert.equal(observation.unmappedFields.extra, 1)
  assert.ok(observation.diagnostics.some(({ path }) => path === "clips"))
  assert.ok(observation.diagnostics.some(({ path }) => path === "texts"))
  assert.ok(observation.diagnostics.some(({ path }) => path === "images"))
})

test("returns a deterministic error observation for invalid manifest input", () => {
  const first = observeCompositionManifest(null, { relativePath })
  const second = observeCompositionManifest(null, { relativePath })

  assert.deepEqual(first, second)
  assert.equal(first.diagnostics[0].level, "error")
  assert.equal(first.diagnostics[0].code, "composition.invalid-object")
})

test("diagnoses unsafe artifact filenames instead of emitting non-relative references", () => {
  const observation = observeCompositionManifest(
    { clips: [{ filename: "../outside.m4a" }] },
    { relativePath },
  )

  assert.deepEqual(observation.artifacts, [])
  assert.ok(observation.diagnostics.some(({ code }) => code === "composition.unsafe-artifact-path"))
})

test("rejects absolute and traversal source paths", async (t) => {
  const input = await fixture()
  const rejected = [
    "/tmp/composition.json",
    "../composition.json",
    "episode/../composition.json",
    "C:\\tmp\\composition.json",
  ]

  for (const path of rejected) {
    await t.test(path, () => {
      assert.throws(
        () => observeCompositionManifest(input, { relativePath: path }),
        /relativePath/,
      )
    })
  }
})

test("keeps the existing authored EpisodicMemory exports compatible", () => {
  assert.equal(SCHEMA_VERSION, "episodic-memory.v1.0")
})
