import { test } from "node:test"
import assert from "node:assert/strict"
import { readdir, rm, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join } from "node:path"
import {
  classifyFreshness,
  readEpisodeWeave,
  relate,
  resolveEpisode,
  syncArtefact,
  WeaveError,
} from "../dist/index.js"
import { makeArtefact, makeEpisode, makeRoots } from "./fixtures.mjs"

async function relatedFixture(t) {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "ep126-x", {
    files: { "00-explore.md": "notes", "deep/data.txt": "data" },
    hch: { "issue_245.env": "issue_id=245\nissue_url=https://github.com/o/r/issues/245\n" },
  })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const episode = await resolveEpisode(roots.chronicleRoot, "126")
  await relate({
    artefact: { name: "ep126-x", dir: artefactDir },
    episode,
    fallbackRepo: "o/r",
  })
  return { roots, artefactDir, episodeDir, episode }
}

test("sync requires an existing relation", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "loner", { files: { "a.md": "x" } })
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-002-y")
  await assert.rejects(() => syncArtefact(artefactDir, episodeDir), WeaveError)
})

test("sync mirrors the artefact (incl. .hch and .weave.yaml) and is idempotent", async (t) => {
  const { artefactDir, episodeDir } = await relatedFixture(t)
  const first = await syncArtefact(artefactDir, episodeDir)
  assert.equal(first.status, "synced")
  const copyDir = join(episodeDir, "inquiry", "ep126-x")
  assert.ok(existsSync(join(copyDir, "00-explore.md")))
  assert.ok(existsSync(join(copyDir, "deep/data.txt")))
  assert.ok(existsSync(join(copyDir, ".hch/issue_245.env")))
  assert.ok(existsSync(join(copyDir, ".weave.yaml")))

  const weaveBefore = await readEpisodeWeave(episodeDir)
  const second = await syncArtefact(artefactDir, episodeDir)
  assert.equal(second.status, "up-to-date")
  const weaveAfter = await readEpisodeWeave(episodeDir)
  assert.equal(
    weaveAfter.inquiries[0].last_sync.at,
    weaveBefore.inquiries[0].last_sync.at,
  )

  const inquiryEntries = await readdir(join(episodeDir, "inquiry"))
  assert.ok(!inquiryEntries.some((name) => name.includes(".tmp-")))
})

test("deletions propagate on re-sync (mirror semantics)", async (t) => {
  const { artefactDir, episodeDir } = await relatedFixture(t)
  await syncArtefact(artefactDir, episodeDir)
  await rm(join(artefactDir, "deep"), { recursive: true })
  await writeFile(join(artefactDir, "01-new.md"), "more")
  const result = await syncArtefact(artefactDir, episodeDir)
  assert.equal(result.status, "synced")
  const copyDir = join(episodeDir, "inquiry", "ep126-x")
  assert.ok(!existsSync(join(copyDir, "deep")))
  assert.ok(existsSync(join(copyDir, "01-new.md")))
})

test("freshness classification: never-synced, stale, diverged, in-sync", async (t) => {
  const { artefactDir, episodeDir } = await relatedFixture(t)
  const entryOf = async () => (await readEpisodeWeave(episodeDir)).inquiries[0]

  assert.equal((await classifyFreshness(artefactDir, episodeDir, await entryOf())).state, "never-synced")

  await syncArtefact(artefactDir, episodeDir)
  assert.equal((await classifyFreshness(artefactDir, episodeDir, await entryOf())).state, "in-sync")

  const copyDir = join(episodeDir, "inquiry", "ep126-x")
  await writeFile(join(copyDir, "00-explore.md"), "locally edited")
  const diverged = await classifyFreshness(artefactDir, episodeDir, await entryOf())
  assert.equal(diverged.state, "episode-copy-diverged")
  assert.ok(diverged.diagnostics.some((d) => d.includes("overwrite")))

  await syncArtefact(artefactDir, episodeDir)
  await writeFile(join(artefactDir, "00-explore.md"), "source moved on")
  assert.equal((await classifyFreshness(artefactDir, episodeDir, await entryOf())).state, "stale")
})

test("dry-run does not write anything", async (t) => {
  const { artefactDir, episodeDir } = await relatedFixture(t)
  const result = await syncArtefact(artefactDir, episodeDir, { dryRun: true })
  assert.equal(result.status, "dry-run")
  assert.ok(!existsSync(join(episodeDir, "inquiry", "ep126-x")))
  const weave = await readEpisodeWeave(episodeDir)
  assert.equal(weave.inquiries[0].last_sync, undefined)
})
