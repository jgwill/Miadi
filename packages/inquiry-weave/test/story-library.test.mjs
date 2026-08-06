import { test } from "node:test"
import assert from "node:assert/strict"

import {
  DEFAULT_MIADI_STORIES_ROOT,
  buildStoryLibraryCatalog,
  resolveStoriesRoot,
} from "../dist/story-library.js"

function fakeFs(entries) {
  return {
    readdir: async () =>
      entries.map(([name, isDir]) => ({ name, isDirectory: () => isDir })),
  }
}

test("buildStoryLibraryCatalog walks an injected fs into a StoryLibraryManifest", async () => {
  const fs = fakeFs([
    ["Episode_040___Portal_of_Knowledge_Branch_Map.html", false],
    ["Episode_044__Decompose__Begin_Again.html", false],
    ["Episode-044-Decompose-and-Begin-Again", true],
    ["The_Room_Lent_It_Ears.html", false],
    ["dummy1.html", false],
  ])
  const manifest = await buildStoryLibraryCatalog("/home/mia/Documents/Twine/Stories", { fs })

  assert.equal(manifest.zone, "story-library")
  assert.equal(manifest.root, "Stories")
  assert.equal(manifest.stories.length, 5)

  const byName = new Map(manifest.stories.map((s) => [s.name, s]))
  assert.equal(byName.get("Episode_040___Portal_of_Knowledge_Branch_Map.html").episodeNumber, 40)
  assert.equal(byName.get("Episode_040___Portal_of_Knowledge_Branch_Map.html").kind, "html")
  assert.equal(byName.get("Episode-044-Decompose-and-Begin-Again").kind, "directory")
  assert.equal(byName.get("Episode-044-Decompose-and-Begin-Again").episodeNumber, 44)
  assert.equal(byName.get("The_Room_Lent_It_Ears.html").episodeNumber, undefined)
  assert.equal(byName.get("dummy1.html").episodeNumber, undefined)
})

test("resolveStoriesRoot honors explicit flag, then env, then the default", () => {
  assert.equal(resolveStoriesRoot("/explicit", {}), "/explicit")
  assert.equal(resolveStoriesRoot(undefined, { MIADI_STORIES_ROOT: "/env/stories" }), "/env/stories")
  assert.equal(resolveStoriesRoot(undefined, {}), DEFAULT_MIADI_STORIES_ROOT)
})

test("an empty stories root yields an empty manifest with a diagnostic", async () => {
  const manifest = await buildStoryLibraryCatalog("/tmp/Stories", { fs: fakeFs([]) })
  assert.equal(manifest.stories.length, 0)
  assert.ok(manifest.diagnostics.some((d) => d.code === "story-library.empty"))
})
