import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { symlink } from "node:fs/promises"
import { join } from "node:path"
import {
  allocateEpisodeNumber,
  AmbiguousEpisodeError,
  parseEpisodeName,
  resolveEpisode,
  scaffoldEpisode,
  episodeManifestPath,
  hasEpisodeManifest,
  missingManifestRemedy,
} from "../dist/index.js"
import { makeEpisode, makeRoots } from "./fixtures.mjs"

test("parseEpisodeName handles full and partial shapes", () => {
  assert.deepEqual(parseEpisodeName("2026-07-13-episode-126-mila-ai-indigenous-gathering"), {
    date: "2026-07-13",
    number: 126,
    slug: "mila-ai-indigenous-gathering",
  })
  assert.deepEqual(parseEpisodeName("_incoming-episode-083-osc"), { number: 83 })
  assert.deepEqual(parseEpisodeName("no-episode-here"), {})
})

test("resolveEpisode by number, name and path", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const dir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const byNumber = await resolveEpisode(roots.chronicleRoot, "126")
  assert.equal(byNumber.dir, dir)
  assert.equal(byNumber.number, 126)
  assert.equal(byNumber.path, "2026-07-13-episode-126-mila")
  const byName = await resolveEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  assert.equal(byName.dir, dir)
  const byPath = await resolveEpisode(roots.chronicleRoot, dir)
  assert.equal(byPath.dir, dir)
})

test("duplicate episode numbers are an explicit ambiguity error", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-01-01-episode-042-first")
  await makeEpisode(roots.chronicleRoot, "2026-02-02-episode-042-second")
  await assert.rejects(
    () => resolveEpisode(roots.chronicleRoot, "42"),
    (error) => error instanceof AmbiguousEpisodeError && error.candidates.length === 2,
  )
})

test("missing episode is a resolution error", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await assert.rejects(() => resolveEpisode(roots.chronicleRoot, "999"))
})

test("allocateEpisodeNumber is max+1 including _incoming entries", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  await makeEpisode(roots.chronicleRoot, "_incoming-episode-130-x")
  await makeEpisode(roots.chronicleRoot, "some-notes")
  assert.equal(await allocateEpisodeNumber(roots.chronicleRoot), 131)
})

test("scaffoldEpisode creates dir, minimal episode.yaml, inquiry/, padded number", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-006-prior")
  const episode = await scaffoldEpisode(roots.chronicleRoot, {
    slug: "honcho-eval",
    title: "Honcho Eval",
    date: "2026-07-15",
  })
  assert.equal(episode.number, 7)
  assert.equal(episode.name, "2026-07-15-episode-007-honcho-eval")
  assert.ok(existsSync(join(episode.dir, "inquiry")))
  const yaml = readFileSync(join(episode.dir, "episode.yaml"), "utf8")
  assert.match(yaml, /episode: 7/)
  assert.match(yaml, /series: miadi-chronicle/)
  assert.match(yaml, /status: scaffold/)
  assert.match(yaml, /^audience: community$/m)
})

test("resolution and the manifest are two different questions", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  // A folder made by hand: it resolves by name and holds the number, and it
  // carries no manifest — which is exactly how episodes went invisible.
  const dir = await makeEpisode(roots.chronicleRoot, "2026-06-19-episode-067-renaud-meeting")
  const identity = await resolveEpisode(roots.chronicleRoot, "67")
  assert.equal(identity.number, 67)
  assert.equal(hasEpisodeManifest(identity.dir), false)
  assert.equal(episodeManifestPath(dir), join(dir, "episode.yaml"))

  const withManifest = await makeEpisode(roots.chronicleRoot, "2026-05-04-episode-001-portal", {
    episodeYaml: "episode: 1\n",
  })
  assert.equal(hasEpisodeManifest(withManifest), true)
})

test("the missing-manifest remedy names the repair, not just the absence", () => {
  const message = missingManifestRemedy("/chronicle/2026-06-19-episode-067-renaud-meeting")
  assert.match(message, /episode\.yaml is missing/)
  assert.match(message, /mkepisode --adopt/)
})

test("a symlinked episode directory resolves instead of minting a duplicate", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const real = await makeEpisode(roots.chronicleRoot, "storage-target-no-number")
  await symlink(real, join(roots.chronicleRoot, "2026-06-19-episode-106-linked"))
  // isDirectory() is false for a symlink; before this, resolution missed it and
  // scaffoldEpisode created a SECOND directory carrying 106.
  const identity = await resolveEpisode(roots.chronicleRoot, "106")
  assert.equal(identity.number, 106)
  assert.equal(identity.name, "2026-06-19-episode-106-linked")
  assert.ok((await allocateEpisodeNumber(roots.chronicleRoot)) > 106)
})
