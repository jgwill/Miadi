import assert from "node:assert/strict"
import test from "node:test"

import { observeEpisodeYamlManifest } from "../dist/index.js"

const EP044 = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco/episode.yaml"
const prefix = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco/"

test("observes list-shaped artifacts (ep044 dialect) with per-entry kind inference", () => {
  const observation = observeEpisodeYamlManifest(
    {
      episode: 44,
      artifacts: [
        "README.md",
        "episode.yaml",
        "media/mietta--miaco-01.mp4",
        "context-setting.md",
        ".pde/2606101709--uuid/",
      ],
    },
    { relativePath: EP044 },
  )

  assert.equal(observation.artifacts.length, 5)
  const byPath = new Map(observation.artifacts.map((a) => [a.relativePath, a]))
  assert.equal(byPath.get(`${prefix}README.md`).kind, "text")
  assert.equal(byPath.get(`${prefix}media/mietta--miaco-01.mp4`).kind, "video")
  assert.equal(byPath.get(`${prefix}README.md`).label, "README.md")
  assert.equal(byPath.get(`${prefix}README.md`).metadata.manifestPath, "artifacts[0]")

  // trailing-slash directory entry normalizes and infers "other"
  const pde = observation.artifacts.find((a) => a.relativePath.endsWith(".pde/2606101709--uuid"))
  assert.ok(pde)
  assert.equal(pde.kind, "other")

  // list artifacts are consumed, not dumped into unmappedFields
  assert.equal("artifacts" in observation.unmappedFields, false)
  assert.equal(
    observation.diagnostics.some((d) => d.code === "episode-yaml.invalid-artifact-map"),
    false,
  )
})

test("infers video kind for .mp4/.mov/.webm/.mkv entries", () => {
  const observation = observeEpisodeYamlManifest(
    { artifacts: ["clip.mp4", "b.mov", "c.webm", "d.mkv"] },
    { relativePath: EP044 },
  )
  assert.deepEqual(
    observation.artifacts.map((a) => a.kind),
    ["video", "video", "video", "video"],
  )
})

test("warns on unsafe or non-string list entries but keeps the safe ones", () => {
  const observation = observeEpisodeYamlManifest(
    { artifacts: ["ok.md", "../escape.mp3", 42] },
    { relativePath: EP044 },
  )
  assert.equal(observation.artifacts.length, 1)
  assert.ok(observation.artifacts[0].relativePath.endsWith("/ok.md"))
  assert.ok(observation.diagnostics.some((d) => d.code === "episode-yaml.unsafe-artifact-path"))
  assert.ok(observation.diagnostics.some((d) => d.code === "episode-yaml.invalid-artifact-entry"))
})

test("still observes object-map artifacts unchanged", () => {
  const observation = observeEpisodeYamlManifest(
    { artifacts: { audio: "ep.mp3", notes: { a: "x.md" } } },
    { relativePath: EP044 },
  )
  assert.equal(observation.artifacts.length, 2)
  assert.ok(observation.artifacts.some((a) => a.kind === "audio"))
  assert.ok(observation.artifacts.some((a) => a.kind === "text"))
})

test("is deterministic and non-mutating on list-shaped input", () => {
  const input = { episode: 44, artifacts: ["README.md", "clip.mp4"] }
  const before = structuredClone(input)
  const first = observeEpisodeYamlManifest(input, { relativePath: EP044 })
  const second = observeEpisodeYamlManifest(input, { relativePath: EP044 })
  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
})
