import assert from "node:assert/strict"
import test from "node:test"

import {
  indexStoriesByEpisode,
  linkStoryForms,
  observeChronicleManifest,
  observeStoryLibrary,
} from "../dist/index.js"

test("observes the twine stories snapshot, parsing episode numbers and tolerating non-episode stories", () => {
  const manifest = observeStoryLibrary([
    "Episode_040___Portal_of_Knowledge_Branch_Map.html",
    "Episode_044__Decompose__Begin_Again.html",
    { name: "Episode-044-Decompose-and-Begin-Again", type: "directory" },
    { name: "Portal-Branch-Map", type: "directory" },
    "The_Room_Lent_It_Ears.html",
    "dummy1.html",
  ])

  assert.equal(manifest.zone, "story-library")
  const byName = new Map(manifest.stories.map((s) => [s.name, s]))

  const ep040 = byName.get("Episode_040___Portal_of_Knowledge_Branch_Map.html")
  assert.equal(ep040.episodeNumber, 40)
  assert.equal(ep040.kind, "html")
  assert.equal(ep040.storyId, "story:Episode_040___Portal_of_Knowledge_Branch_Map.html")
  assert.equal(ep040.title, "Episode 040 Portal of Knowledge Branch Map")

  const ep044dir = byName.get("Episode-044-Decompose-and-Begin-Again")
  assert.equal(ep044dir.kind, "directory")
  assert.equal(ep044dir.episodeNumber, 44)

  assert.equal(byName.get("Portal-Branch-Map").episodeNumber, undefined)
  assert.equal(byName.get("The_Room_Lent_It_Ears.html").episodeNumber, undefined)
  assert.equal(byName.get("dummy1.html").episodeNumber, undefined)

  // deterministic order (sorted by name)
  const names = manifest.stories.map((s) => s.name)
  assert.deepEqual(names, [...names].sort())
})

test("indexes stories by episode and links them onto chronicle entries", () => {
  const library = observeStoryLibrary([
    "Episode_040___Portal.html",
    "Episode-044-Decompose", // no type + no .html => kind "other", still episode 44
    "The_Room_Lent_It_Ears.html",
  ])

  const byEpisode = indexStoriesByEpisode(library)
  assert.equal(byEpisode.get(40).length, 1)
  assert.equal(byEpisode.get(44).length, 1)
  assert.equal(byEpisode.has(14), false)

  const chronicle = observeChronicleManifest([
    { name: "2026-06-08-episode-040-portal", number: 40 },
    { name: "2026-06-10-episode-044-teaching", number: 44 },
    { name: "2026-05-19-episode-014-remote", number: 14 },
  ])
  const linked = linkStoryForms(chronicle.episodes, library)

  const ep40 = linked.find((e) => e.number === 40)
  assert.equal(ep40.stories.length, 1)
  assert.equal(ep40.stories[0].episodeNumber, 40)

  const ep44 = linked.find((e) => e.number === 44)
  assert.equal(ep44.stories.length, 1)

  // ep014's pilot book is title-only in the library, so no number-based link
  const ep14 = linked.find((e) => e.number === 14)
  assert.equal(ep14.stories, undefined)
})

test("empty library reports an info diagnostic; invalid entries warn", () => {
  const empty = observeStoryLibrary([])
  assert.equal(empty.stories.length, 0)
  assert.ok(empty.diagnostics.some((d) => d.code === "story-library.empty"))

  const dirty = observeStoryLibrary(["ok.html", "", { name: "" }, "ok.html"])
  assert.equal(dirty.stories.length, 1)
  assert.ok(dirty.diagnostics.some((d) => d.code === "story-library.invalid-entry"))
  assert.ok(dirty.diagnostics.some((d) => d.code === "story-library.duplicate-entry"))
})
