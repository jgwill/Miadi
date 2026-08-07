import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { runCli } from "../dist/cli.js"
import { captureStream, makeEpisode, makeRoots } from "./fixtures.mjs"

function run(argv, { roots, env = {} } = {}) {
  const stdout = captureStream()
  const stderr = captureStream()
  const fullEnv = {
    MIADI_INQUIRY_ROOT: roots.inquiryRoot,
    MIADI_CHRONICLE_ROOT: roots.chronicleRoot,
    MIADI_INQUIRY_REPO: "fake/repo",
    ...env,
  }
  return runCli(argv, { env: fullEnv, stdout, stderr }).then((code) => ({
    code,
    stdout: stdout.text,
    stderr: stderr.text,
  }))
}

/** A shelf mirroring the real one: two spellings per episode, plus unnumbered stories. */
async function makeShelf(roots) {
  const storiesRoot = join(roots.base, "Stories")
  await mkdir(storiesRoot, { recursive: true })
  await mkdir(join(storiesRoot, "Episode-044-Decompose-and-Begin-Again"), { recursive: true })
  for (const name of [
    "Episode_044__Decompose__Begin_Again.html",
    "episode-131-every-device-one-song.html",
    "Episode 131 _ Every Device_ One Song.html",
    "the-room-lent-it-ears.html",
  ]) {
    await writeFile(join(storiesRoot, name), "<html></html>")
  }
  return storiesRoot
}

test("stories enumerates the shelf with episode number, kind and name", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const storiesRoot = await makeShelf(roots)

  const result = await run(["stories", "--stories-root", storiesRoot], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, new RegExp(`stories: ${storiesRoot}`))
  assert.match(result.stdout, /5 on the shelf · 2 episode\(s\) indexed · 1 carrying no episode number/)
  assert.match(result.stdout, / {2}44 directory Episode-044-Decompose-and-Begin-Again/)
  assert.match(result.stdout, / 131 html {6}episode-131-every-device-one-song\.html/)
  assert.match(result.stdout, / {2}-- html {6}the-room-lent-it-ears\.html/)
  assert.match(result.stdout, /episodes: 44\(2\) 131\(2\)/)
})

test("stories --json emits the resolved root beside the manifest", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const storiesRoot = await makeShelf(roots)

  const result = await run(["stories", "--stories-root", storiesRoot, "--json"], { roots })
  assert.equal(result.code, 0, result.stderr)
  const payload = JSON.parse(result.stdout)
  assert.equal(payload.storiesRoot, storiesRoot)
  assert.equal(payload.manifest.zone, "story-library")
  assert.equal(payload.manifest.stories.length, 5)
  assert.ok(Array.isArray(payload.manifest.diagnostics))
})

test("stories falls back to MIADI_STORIES_ROOT when no flag is passed", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const storiesRoot = await makeShelf(roots)

  const result = await run(["stories", "--json"], {
    roots,
    env: { MIADI_STORIES_ROOT: storiesRoot },
  })
  assert.equal(result.code, 0, result.stderr)
  assert.equal(JSON.parse(result.stdout).storiesRoot, storiesRoot)
})

test("stories reports an unreadable shelf by name rather than a stack", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)

  const result = await run(["stories", "--stories-root", join(roots.base, "absent")], { roots })
  assert.equal(result.code, 1)
  assert.match(result.stderr, /stories root unreadable/)
  assert.match(result.stderr, /ENOENT/)
})

test("catalog enumerates the chronicle root, structured and name-only alike", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-06-10-episode-044-teaching", {
    episodeYaml: "episode: 44\ntitle: Teaching\n",
  })
  await makeEpisode(roots.chronicleRoot, "2026-05-04-episode-001-portal")

  const result = await run(["catalog"], { roots })
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /2 episode\(s\) · series miadi-chronicle · parent chronicle:miadi-chronicle/)
  assert.match(result.stdout, / {3}1 name {6}2026-05-04-episode-001-portal/)
  assert.match(result.stdout, / {2}44 yaml {6}2026-06-10-episode-044-teaching — Teaching/)
})

test("catalog --json carries the manifest the /chronicle surface reads", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-06-10-episode-044-teaching", {
    episodeYaml: "episode: 44\ntitle: Teaching\n",
  })

  const result = await run(["catalog", "--json", "--series", "test-series"], { roots })
  assert.equal(result.code, 0, result.stderr)
  const payload = JSON.parse(result.stdout)
  assert.equal(payload.chronicleRoot, roots.chronicleRoot)
  assert.equal(payload.manifest.series, "test-series")
  assert.equal(payload.manifest.episodes[0].nodeId, "chronicle:2026-06-10-episode-044-teaching")
})

test("--help lists both catalog read-models", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)

  const result = await run(["--help"], { roots })
  assert.equal(result.code, 0)
  assert.match(result.stdout, /catalog {2}\[--chronicle-root <dir>\]/)
  assert.match(result.stdout, /stories {2}\[--stories-root <dir>\]/)
})
