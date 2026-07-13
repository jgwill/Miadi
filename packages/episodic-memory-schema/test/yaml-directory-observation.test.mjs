import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

import {
  observeEpisodeDirectory,
  observeEpisodeYamlManifest,
} from "../dist/index.js"

async function jsonFixture(name) {
  const url = new URL(`./fixtures/${name}`, import.meta.url)
  return JSON.parse(await readFile(url, "utf8"))
}

const episode076Path = "2026-06-21-episode-076-plan-to-episode-pipeline/episode.yaml"
const episode075Path = "2026-06-21-episode-075-claude-plans-dothome-concepts"

test("observes the parsed Episode 076 manifest deterministically without mutation", async () => {
  const input = await jsonFixture("episode076.yaml-parsed.fixture.json")
  const before = structuredClone(input)

  const first = observeEpisodeYamlManifest(input, { relativePath: episode076Path })
  const second = observeEpisodeYamlManifest(input, { relativePath: episode076Path })

  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
  assert.equal(
    first.id,
    "episode-observation:episode-yaml:2026-06-21-episode-076-plan-to-episode-pipeline%2Fepisode.yaml",
  )
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "episode-number" && value === "76"))
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "path" && value === episode076Path))
})

test("projects Episode 076 metadata and preserves unknown manifest fields", async () => {
  const observation = observeEpisodeYamlManifest(
    await jsonFixture("episode076.yaml-parsed.fixture.json"),
    { relativePath: episode076Path },
  )

  assert.deepEqual(observation.sourceMetadata, {
    title: "Plan-to-Episode Pipeline",
    date: "2026-06-21",
    status: "first-response-produced",
    sessionTitle: "ep076",
    primaryIssue: "miadisabelle/workspace#55",
  })
  assert.equal(
    observation.unmappedFields.promotion_note,
    "Representative parsed fixture; source remains authoritative.",
  )
  assert.deepEqual(observation.unmappedFields.lineage, {
    review_state: "historical-source",
  })
})

test("flattens the nested Episode 076 artifact map into source-relative references", async () => {
  const observation = observeEpisodeYamlManifest(
    await jsonFixture("episode076.yaml-parsed.fixture.json"),
    { relativePath: episode076Path },
  )

  assert.equal(observation.artifacts.length, 5)
  assert.deepEqual(
    new Set(observation.artifacts.map(({ kind }) => kind)),
    new Set(["audio", "text"]),
  )
  assert.ok(
    observation.artifacts.some(
      ({ relativePath, kind }) =>
        kind === "audio" &&
        relativePath === "2026-06-21-episode-076-plan-to-episode-pipeline/episode076-first-response.mp3",
    ),
  )
  assert.ok(
    observation.artifacts.some(
      ({ relativePath, metadata }) =>
        relativePath.endsWith("PDE/initial-intention-decomposition-part-1.md") &&
        metadata.manifestPath === "artifacts.part_1_intention_decomposition.note",
    ),
  )
})

test("projects Episode 076 continuation and related-episode lineage", async () => {
  const observation = observeEpisodeYamlManifest(
    await jsonFixture("episode076.yaml-parsed.fixture.json"),
    { relativePath: episode076Path },
  )

  assert.deepEqual(
    observation.relations.map(({ kind, target }) => [kind, target.kind, target.value]),
    [
      ["continues-from", "episode-number", "75"],
      ["related-to", "episode-number", "74"],
      ["related-to", "episode-number", "68"],
    ],
  )
  assert.equal(
    observation.relations[0].metadata.path,
    "/srv/miadi/episodes/miadi-chronicle/2026-06-21-episode-075-claude-plans-dothome-concepts",
  )
})

test("validates path-only lineage targets and preserves rejected source values", () => {
  const observation = observeEpisodeYamlManifest(
    {
      lineage: {
        relates_to: [
          { path: "episodes/episode-075", role: "relative-target" },
          { path: "/srv/private/episode-074" },
          { path: "../episode-068" },
        ],
      },
    },
    { relativePath: episode076Path },
  )

  assert.deepEqual(observation.relations, [
    {
      id: "relation:related-to:path:episodes%2Fepisode-075:0",
      kind: "related-to",
      target: { kind: "path", value: "episodes/episode-075" },
      metadata: { role: "relative-target" },
    },
  ])
  assert.deepEqual(observation.unmappedFields.lineage, {
    relates_to: [
      { path: "/srv/private/episode-074" },
      { path: "../episode-068" },
    ],
  })
  assert.equal(
    observation.diagnostics.filter(({ code }) => code === "episode-yaml.unsafe-lineage-path").length,
    2,
  )
})

test("accepts a Date produced by a YAML parser and preserves invalid metadata diagnostically", () => {
  const parsedDate = new Date("2026-06-21T00:00:00.000Z")
  const valid = observeEpisodeYamlManifest(
    { episode: 76, date: parsedDate },
    { relativePath: episode076Path },
  )
  assert.equal(valid.sourceMetadata.date, "2026-06-21T00:00:00.000Z")
  assert.equal(parsedDate.toISOString(), "2026-06-21T00:00:00.000Z")

  const invalid = observeEpisodeYamlManifest(
    { episode: { unexpected: true }, status: 76 },
    { relativePath: episode076Path },
  )
  assert.deepEqual(invalid.unmappedFields.episode, { unexpected: true })
  assert.equal(invalid.unmappedFields.status, 76)
  assert.ok(invalid.diagnostics.some(({ code }) => code === "episode-yaml.invalid-episode-identity"))
  assert.ok(invalid.diagnostics.some(({ code }) => code === "episode-yaml.invalid-metadata"))
})

test("rejects unsafe YAML source paths and diagnoses unsafe artifact paths", () => {
  assert.throws(
    () => observeEpisodeYamlManifest({}, { relativePath: "../episode.yaml" }),
    /relativePath/,
  )
  const observation = observeEpisodeYamlManifest(
    { artifacts: { escaped: "../outside.mp3" } },
    { relativePath: episode076Path },
  )
  assert.deepEqual(observation.artifacts, [])
  assert.ok(observation.diagnostics.some(({ code }) => code === "episode-yaml.unsafe-artifact-path"))
})

test("observes the descriptor-light Episode 075 directory deterministically", async () => {
  const input = await jsonFixture("episode075.directory.fixture.json")
  const before = structuredClone(input)

  const first = observeEpisodeDirectory(input, { relativePath: episode075Path })
  const second = observeEpisodeDirectory(input, { relativePath: episode075Path })

  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
  assert.equal(
    first.id,
    "episode-observation:directory-inferred:2026-06-21-episode-075-claude-plans-dothome-concepts",
  )
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "episode-number" && value === "75"))
  assert.ok(first.identityCandidates.some(({ kind, value }) => kind === "path" && value === episode075Path))
  assert.ok(first.diagnostics.some(({ code }) => code === "directory.descriptor-light"))
})

test("projects Episode 075 files without inventing absent local audio", async () => {
  const observation = observeEpisodeDirectory(
    await jsonFixture("episode075.directory.fixture.json"),
    { relativePath: episode075Path },
  )

  assert.equal(observation.artifacts.length, 9)
  assert.ok(observation.artifacts.every(({ kind }) => kind === "text"))
  assert.ok(observation.artifacts.every(({ relativePath }) => relativePath.startsWith(`${episode075Path}/`)))
  assert.equal(observation.artifacts.some(({ kind }) => kind === "audio"), false)
  assert.equal(
    observation.artifacts.find(({ label }) => label === ".claude/settings.local.json").metadata.size,
    171,
  )
  assert.deepEqual(observation.unmappedFields, {
    source: "Episode 075 descriptor-light Chronicle directory",
  })
})

test("diagnoses unsafe and duplicate directory entries", () => {
  const observation = observeEpisodeDirectory(
    ["source-ledger.md", "source-ledger.md", "../outside.md", { relativePath: "/tmp/file.md" }],
    { relativePath: episode075Path },
  )

  assert.equal(observation.artifacts.length, 1)
  assert.ok(observation.diagnostics.some(({ code }) => code === "directory.duplicate-entry"))
  assert.equal(
    observation.diagnostics.filter(({ code }) => code === "directory.unsafe-entry-path").length,
    2,
  )
})

test("returns a deterministic error observation for an invalid directory snapshot", () => {
  const first = observeEpisodeDirectory(null, { relativePath: episode075Path })
  const second = observeEpisodeDirectory(null, { relativePath: episode075Path })

  assert.deepEqual(first, second)
  assert.equal(first.diagnostics[0].level, "error")
  assert.equal(first.diagnostics[0].code, "directory.invalid-snapshot")
})
