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

test("a story number shared by two episode folders links to neither and names both candidates", () => {
  const library = observeStoryLibrary([
    "Episode_011___Doubled.html",
    "Episode_040___Portal.html",
  ])
  const chronicle = observeChronicleManifest([
    { name: "2026-03-01-episode-011-first", number: 11 },
    { name: "2026-05-02-episode-011-second", number: 11 },
    { name: "2026-06-08-episode-040-portal", number: 40 },
  ])

  const diagnostics = []
  const linked = linkStoryForms(chronicle.episodes, library, { diagnostics })

  // the ambiguous number links to NO episode — never a silent first match
  for (const episode of linked.filter((e) => e.number === 11)) {
    assert.equal(episode.stories, undefined)
  }
  // the unambiguous link is unaffected
  assert.equal(linked.find((e) => e.number === 40).stories.length, 1)

  const ambiguity = diagnostics.filter((d) => d.code === "story-library.episode-link-ambiguous")
  assert.equal(ambiguity.length, 1)
  assert.equal(ambiguity[0].level, "warning")
  assert.equal(ambiguity[0].path, "Episode_011___Doubled.html")
  assert.match(ambiguity[0].message, /2026-03-01-episode-011-first/)
  assert.match(ambiguity[0].message, /2026-05-02-episode-011-second/)
})

test("ambiguity refuses the link even without a diagnostics sink (fail-open, no throw)", () => {
  const library = observeStoryLibrary(["Episode_011___Doubled.html"])
  const chronicle = observeChronicleManifest([
    { name: "2026-03-01-episode-011-first", number: 11 },
    { name: "2026-05-02-episode-011-second", number: 11 },
  ])

  const linked = linkStoryForms(chronicle.episodes, library)
  for (const episode of linked) {
    assert.equal(episode.stories, undefined)
  }
})

test("one ambiguity diagnostic per ambiguous story on the same number", () => {
  const library = observeStoryLibrary([
    "Episode_011___Doubled.html",
    "episode-011-doubled-build.html",
  ])
  const chronicle = observeChronicleManifest([
    { name: "2026-03-01-episode-011-first", number: 11 },
    { name: "2026-05-02-episode-011-second", number: 11 },
  ])

  const diagnostics = []
  linkStoryForms(chronicle.episodes, library, { diagnostics })
  const ambiguity = diagnostics.filter((d) => d.code === "story-library.episode-link-ambiguous")
  assert.equal(ambiguity.length, 2)
  const paths = ambiguity.map((d) => d.path).sort()
  assert.deepEqual(paths, ["Episode_011___Doubled.html", "episode-011-doubled-build.html"])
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
