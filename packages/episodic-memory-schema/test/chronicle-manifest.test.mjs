import { test } from "node:test"
import assert from "node:assert/strict"

import {
  observeChronicleManifest,
  observeEpisodeYamlManifest,
  chronicleEpisodeNodeId,
  CHRONICLE_PARENT_NODE_ID,
} from "../dist/index.js"

test("observeChronicleManifest assembles entries, derives ids, tolerates name-only", () => {
  const structured = observeEpisodeYamlManifest(
    {
      episode: 130,
      title: "IAIP Inquiry Relational Sync",
      status: "released",
      type: "chronicle-episode",
      lineage: { continues_from: [{ episode: 126 }], relates_to: [{ episode: 99 }] },
    },
    { relativePath: "2026-07-13-episode-130-iaip/episode.yaml" },
  )

  const manifest = observeChronicleManifest([
    {
      name: "2026-07-13-episode-130-iaip",
      number: 130,
      slug: "iaip",
      date: "2026-07-13",
      observation: structured,
    },
    { name: "2026-05-04-episode-001-portal", number: 1, slug: "portal", date: "2026-05-04" },
  ])

  assert.equal(manifest.zone, "chronicle")
  assert.equal(manifest.series, "miadi-chronicle")
  assert.equal(manifest.parentNodeId, CHRONICLE_PARENT_NODE_ID)
  assert.equal(manifest.episodes.length, 2)
  // stable order by folder name
  assert.equal(manifest.episodes[0].name, "2026-05-04-episode-001-portal")

  const ep130 = manifest.episodes.find((e) => e.number === 130)
  assert.equal(ep130.nodeId, chronicleEpisodeNodeId("2026-07-13-episode-130-iaip"))
  assert.equal(ep130.relativePath, "2026-07-13-episode-130-iaip/episode.yaml")
  assert.equal(ep130.title, "IAIP Inquiry Relational Sync")
  assert.equal(ep130.status, "released")
  assert.equal(ep130.type, "chronicle-episode")
  assert.equal(ep130.structured, true)
  assert.ok(Array.isArray(ep130.relations))

  const ep1 = manifest.episodes.find((e) => e.number === 1)
  assert.equal(ep1.structured, false)
  assert.deepEqual(ep1.relations, [])
  assert.equal(ep1.nodeId, "chronicle:2026-05-04-episode-001-portal")
})

test("observeChronicleManifest flags episode-number collisions as info", () => {
  const manifest = observeChronicleManifest([
    { name: "2026-06-09-episode-043-a", number: 43 },
    { name: "2026-07-18-episode-043-b", number: 43 },
  ])
  const collision = manifest.diagnostics.find(
    (d) => d.code === "chronicle.episode-number-collision",
  )
  assert.ok(collision, "expected a collision diagnostic")
  assert.equal(collision.level, "info")
})

test("an episode's cover comes from episode.yaml cover:", () => {
  const observation = { sourceMetadata: { title: "T" }, unmappedFields: { cover: "images/cover.webp" }, relations: [], diagnostics: [] }
  const manifest = observeChronicleManifest([
    { name: "2026-10-01-episode-550-x", number: 550, observation },
    { name: "2026-10-02-episode-551-y", number: 551, observation: { ...observation, unmappedFields: {} } },
  ])
  assert.equal(manifest.episodes[0].cover, "images/cover.webp")
  assert.equal("cover" in manifest.episodes[1], false)
})
