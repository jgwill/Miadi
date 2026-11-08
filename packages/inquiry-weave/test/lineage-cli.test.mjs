import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"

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

async function twoEpisodes(roots) {
  await makeEpisode(roots.chronicleRoot, "2026-06-10-episode-044-teaching", {
    episodeYaml: "episode: 44\ntitle: Teaching\n",
  })
  await makeEpisode(roots.chronicleRoot, "2026-05-04-episode-001-portal", {
    episodeYaml: "episode: 1\ntitle: Portal\n",
  })
}

test("lineage authors a forward edge and a reverse edge", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await twoEpisodes(roots)

  const result = await run(
    [
      "lineage",
      "--from", "44",
      "--to", "1",
      "--kind", "continues-from",
      "--relation", "ep001 plants the tree; ep044 grounds it",
      "--reverse",
      "--reverse-relation", "the room ep044 will teach beneath",
    ],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /authored: lineage\.continues_from -> episode 1/)
  assert.match(result.stdout, /authored: lineage\.relates_to -> episode 44/)

  const from = parse(await readFile(join(roots.chronicleRoot, "2026-06-10-episode-044-teaching", "episode.yaml"), "utf8"))
  assert.deepEqual(from.lineage.continues_from[0], {
    episode: 1,
    path: "2026-05-04-episode-001-portal",
    relation: "ep001 plants the tree; ep044 grounds it",
  })

  const to = parse(await readFile(join(roots.chronicleRoot, "2026-05-04-episode-001-portal", "episode.yaml"), "utf8"))
  assert.deepEqual(to.lineage.relates_to[0], {
    episode: 44,
    path: "2026-06-10-episode-044-teaching",
    relation: "the room ep044 will teach beneath",
  })
})

test("lineage --dry-run writes nothing and previews both sides", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await twoEpisodes(roots)

  const result = await run(
    ["lineage", "--from", "44", "--to", "1", "--relation", "x", "--reverse", "--dry-run"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /would author/)
  assert.match(result.stdout, /dry-run — no file written/)

  const from = await readFile(join(roots.chronicleRoot, "2026-06-10-episode-044-teaching", "episode.yaml"), "utf8")
  assert.equal(from.includes("lineage"), false)
})

test("lineage --json emits both edge results", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await twoEpisodes(roots)

  const result = await run(
    ["lineage", "--from", "44", "--to", "1", "--relation", "x", "--json"],
    { roots },
  )
  assert.equal(result.code, 0, result.stderr)
  const payload = JSON.parse(result.stdout)
  assert.equal(Array.isArray(payload), true)
  assert.equal(payload.length, 1)
  assert.equal(payload[0].field, "relates_to")
})

test("lineage refuses an episode without an episode.yaml (exit 1)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  // 044 has no episode.yaml; 001 does.
  await makeEpisode(roots.chronicleRoot, "2026-06-10-episode-044-teaching")
  await makeEpisode(roots.chronicleRoot, "2026-05-04-episode-001-portal", {
    episodeYaml: "episode: 1\n",
  })
  const result = await run(["lineage", "--from", "44", "--to", "1", "--relation", "x"], { roots })
  assert.equal(result.code, 1)
  assert.match(result.stderr, /is missing/)
  // The dead end is the defect: a resolvable directory with no manifest must
  // send the operator to the repair, not merely report the absence.
  assert.match(result.stderr, /mkepisode --adopt/)
})

test("lineage rejects a bad --kind (exit 2) and missing flags (exit 2)", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await twoEpisodes(roots)

  const badKind = await run(
    ["lineage", "--from", "44", "--to", "1", "--relation", "x", "--kind", "sideways"],
    { roots },
  )
  assert.equal(badKind.code, 2)
  assert.match(badKind.stderr, /--kind must be/)

  const missing = await run(["lineage", "--from", "44"], { roots })
  assert.equal(missing.code, 2)
  assert.match(missing.stderr, /--relation is required|--to is required/)
})
