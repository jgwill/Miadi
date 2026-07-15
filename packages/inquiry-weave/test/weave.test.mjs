import { test } from "node:test"
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import {
  episodeWeavePath,
  newArtefactWeave,
  newEpisodeWeave,
  readArtefactWeave,
  readEpisodeWeave,
  toWeaveRecords,
  upsertEpisodeLink,
  upsertInquiry,
  WeaveError,
  writeArtefactWeave,
  writeEpisodeWeave,
} from "../dist/index.js"
import { makeArtefact, makeEpisode, makeRoots } from "./fixtures.mjs"

test("episode weave write/read roundtrip", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const weave = newEpisodeWeave({ number: 126, slug: "mila", path: "2026-07-13-episode-126-mila" })
  upsertInquiry(weave, {
    artefact: "ep126-x",
    issue: "o/r#245",
    issue_url: "https://github.com/o/r/issues/245",
    related_at: "2026-07-15T00:00:00.000Z",
  })
  await writeEpisodeWeave(episodeDir, weave)
  const read = await readEpisodeWeave(episodeDir)
  assert.equal(read.weave, 1)
  assert.equal(read.inquiries.length, 1)
  assert.equal(read.inquiries[0].issue, "o/r#245")
})

test("upsertInquiry merges by artefact and preserves last_sync", () => {
  const weave = newEpisodeWeave({ path: "p" })
  upsertInquiry(weave, { artefact: "a", related_at: "t1" })
  weave.inquiries[0].last_sync = {
    at: "t2",
    tree_sha256: "h",
    file_count: 1,
    bytes_total: 2,
  }
  const merged = upsertInquiry(weave, { artefact: "a", issue: "o/r#1", related_at: "t3" })
  assert.equal(weave.inquiries.length, 1)
  assert.equal(merged.issue, "o/r#1")
  assert.equal(merged.last_sync.tree_sha256, "h")
  assert.equal(merged.related_at, "t1")
})

test("upsertEpisodeLink merges by path preserving related_at", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const artefactDir = await makeArtefact(roots.inquiryRoot, "a1")
  const weave = newArtefactWeave(artefactDir)
  upsertEpisodeLink(weave, { path: "p1", number: 1, related_at: "t1" })
  upsertEpisodeLink(weave, { path: "p1", number: 1, related_at: "t9" })
  assert.equal(weave.episodes.length, 1)
  assert.equal(weave.episodes[0].related_at, "t1")
  await writeArtefactWeave(artefactDir, weave)
  const read = await readArtefactWeave(artefactDir)
  assert.equal(read.artefact, "a1")
  assert.equal(read.episodes[0].path, "p1")
})

test("unsupported weave version is a WeaveError", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const episodeDir = await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-001-x")
  const weave = newEpisodeWeave({ path: "x" })
  await writeEpisodeWeave(episodeDir, weave)
  await writeFile(episodeWeavePath(episodeDir), "weave: 99\nepisode:\n  path: x\ninquiries: []\n")
  await assert.rejects(() => readEpisodeWeave(episodeDir), WeaveError)
})

test("toWeaveRecords projects the three identities", () => {
  const weave = newEpisodeWeave({ number: 126, slug: "mila", path: "ep-dir" })
  upsertInquiry(weave, {
    artefact: "ep126-x",
    issue: "o/r#245",
    issue_url: "https://github.com/o/r/issues/245",
    related_at: "t",
  })
  const records = toWeaveRecords(weave, "/roots/inquiry")
  assert.equal(records.length, 1)
  assert.equal(records[0].artefact.path, "/roots/inquiry/ep126-x")
  assert.equal(records[0].issue.ref, "o/r#245")
  assert.equal(records[0].episode.number, 126)
})
