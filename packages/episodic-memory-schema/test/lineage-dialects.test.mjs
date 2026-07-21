import assert from "node:assert/strict"
import test from "node:test"

import { observeEpisodeYamlManifest } from "../dist/index.js"

const EP040 = "2026-06-08-episode-040-portal-knowledge-branch-map/episode.yaml"
const EP039 = "2026-06-08-episode-039-twinery-mastery-and-interactive-books/episode.yaml"

test("observes lineage.prior_episode as a path-target continues-from edge", () => {
  const observation = observeEpisodeYamlManifest(
    { episode: 40, lineage: { prior_episode: "2026-06-08-episode-039-twinery" } },
    { relativePath: EP040 },
  )
  assert.deepEqual(
    observation.relations.map((r) => [r.kind, r.target.kind, r.target.value]),
    [["continues-from", "path", "2026-06-08-episode-039-twinery"]],
  )
})

test("dedups prior_episode against a house-style continues_from for the same episode", () => {
  const observation = observeEpisodeYamlManifest(
    {
      episode: 40,
      lineage: {
        continues_from: [
          { episode: 39, path: "2026-06-08-episode-039-twinery", relation: "same-day sibling" },
        ],
        prior_episode: "2026-06-08-episode-039-twinery",
        related_themes: ["tushell-portal", "ironsilk"],
      },
    },
    { relativePath: EP040 },
  )
  // house-style edge kept; prior_episode deduped away (same resolved episode 39)
  assert.equal(observation.relations.length, 1)
  assert.equal(observation.relations[0].target.kind, "episode-number")
  assert.equal(observation.relations[0].target.value, "39")
  // related_themes is not an episode edge — preserved verbatim under lineage
  assert.deepEqual(observation.unmappedFields.lineage, {
    related_themes: ["tushell-portal", "ironsilk"],
  })
})

test("observes top-level related_episodes (voice-episode-workspace/v1) as related-to edges", () => {
  const observation = observeEpisodeYamlManifest(
    {
      episode: 39,
      schema: "voice-episode-workspace/v1",
      related_episodes: [
        { episode: 140, relation: "sibling resource path" },
        { episode: 103, relation: "film preproduction arc" },
      ],
    },
    { relativePath: EP039 },
  )
  assert.deepEqual(
    observation.relations.map((r) => [r.kind, r.target.value]),
    [["related-to", "140"], ["related-to", "103"]],
  )
  assert.equal(observation.relations[0].metadata.relation, "sibling resource path")
  // consumed, not dumped in unmapped; the sibling schema field is preserved
  assert.equal("related_episodes" in observation.unmappedFields, false)
  assert.equal(observation.unmappedFields.schema, "voice-episode-workspace/v1")
})

test("dedups related_episodes against a house-style relates_to for the same episode", () => {
  const observation = observeEpisodeYamlManifest(
    {
      episode: 39,
      lineage: { relates_to: [{ episode: 40, path: "2026-06-08-episode-040-portal", relation: "sib" }] },
      related_episodes: [
        { episode: 40, relation: "duplicate of the house-style edge" },
        { episode: 14, relation: "the pilot book build" },
      ],
    },
    { relativePath: EP039 },
  )
  assert.deepEqual(
    observation.relations.map((r) => [r.kind, r.target.value]),
    [["related-to", "40"], ["related-to", "14"]],
  )
})

test("preserves an invalid related_episodes and warns", () => {
  const observation = observeEpisodeYamlManifest(
    { related_episodes: "nope" },
    { relativePath: EP039 },
  )
  assert.equal(observation.relations.length, 0)
  assert.equal(observation.unmappedFields.related_episodes, "nope")
  assert.ok(observation.diagnostics.some((d) => d.code === "episode-yaml.invalid-related-episodes"))
})

test("is deterministic and non-mutating across the mixed dialect", () => {
  const input = {
    episode: 40,
    lineage: {
      continues_from: [{ episode: 39, path: "2026-06-08-episode-039-twinery", relation: "x" }],
      prior_episode: "2026-06-08-episode-039-twinery",
      related_themes: ["a"],
    },
    related_episodes: [{ episode: 44, relation: "y" }],
  }
  const before = structuredClone(input)
  const first = observeEpisodeYamlManifest(input, { relativePath: EP040 })
  const second = observeEpisodeYamlManifest(input, { relativePath: EP040 })
  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
  // continues-from 39 (house), related-to 44 (top-level) — two distinct edges
  assert.deepEqual(
    first.relations.map((r) => [r.kind, r.target.value]),
    [["continues-from", "39"], ["related-to", "44"]],
  )
})
