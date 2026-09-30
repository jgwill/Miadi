import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

import { hasRipgrep, listEpisodeFiles, loadVesselIgnore, searchVessels } from "../dist/index.js"

const EP_A = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"
const EP_B = "2026-09-26-episode-352-the-annotator-leaves-the-cockpit"

function write(root, rel, content) {
  const file = path.join(root, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

/** A chronicle root with noise to hide, noise to skip, and real hits. */
function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "episode-vessel-search-"))
  write(root, `${EP_A}/episode.yaml`, "episode: 349\ntitle: Miadi conducts a ceremony its circle can enter\n")
  write(root, `${EP_A}/script.md`, "# Script\nOpen a talking circle for the episode.\nnothing here\n")
  write(root, `${EP_A}/ceremonies/603bfaa1/notes.md`, "# Ceremony 603bfaa1 — Talking Circle, east\r\n")
  write(root, `${EP_A}/_sessiondata/run/coordination.md`, "a talking circle inside session data\n")
  write(root, `${EP_A}/captures/1/transcription.txt`, "we opened the talking circle at noon\n")
  write(root, `${EP_A}/sensor.jsonl`, '{"talking circle": true}\n')
  write(root, `${EP_A}/README.MD`, "Upper-case extension, talking circle included\n")
  write(root, `${EP_A}/.hidden/notes.md`, "hidden talking circle\n")
  write(root, `${EP_A}/big.md`, `talking circle\n${"x".repeat(512 * 1024)}\n`)
  write(root, `${EP_B}/episode.yaml`, "episode: 352\ntitle: The annotator leaves the cockpit\n")
  write(root, `${EP_B}/status.md`, "no circle words here\n")
  write(root, `${EP_B}/drafts/old.md`, "a talking circle in a draft the vessel hides\n")
  write(root, `${EP_B}/drafts/keep.md`, "a talking circle the vessel keeps\n")
  write(root, `not-an-episode/notes.md`, "talking circle outside any vessel\n")
  write(root, ".miadiignore", "_sessiondata/\n")
  write(root, `${EP_B}/.miadiignore`, "drafts/*\n!drafts/keep.md\n")
  return root
}

const EXPECTED = [
  [EP_A, "README.MD", 1],
  [EP_A, "captures/1/transcription.txt", 1],
  [EP_A, "ceremonies/603bfaa1/notes.md", 1],
  [EP_A, "script.md", 2],
  [EP_B, "drafts/keep.md", 1],
]

const shape = (result) => result.hits.map((hit) => [hit.episodePath, hit.file, hit.line])

test("the Node engine reads text files only, skips hidden, oversized and ignored paths", async () => {
  const root = makeRoot()
  const result = await searchVessels("TALKING circle", { root, engine: "node" })
  assert.equal(result.engine, "node")
  assert.deepEqual(shape(result), EXPECTED)
  assert.equal(result.truncated, false)
  assert.equal(result.hits[2].text, "# Ceremony 603bfaa1 — Talking Circle, east")
})

test("rg and the Node engine return the same hits, and the same first N under a limit", { skip: !hasRipgrep() }, async () => {
  const root = makeRoot()
  const rg = await searchVessels("talking circle", { root, engine: "rg" })
  const node = await searchVessels("talking circle", { root, engine: "node" })
  assert.equal(rg.engine, "rg")
  assert.deepEqual(rg.hits, node.hits)

  const rgCapped = await searchVessels("talking circle", { root, engine: "rg", limit: 2 })
  const nodeCapped = await searchVessels("talking circle", { root, engine: "node", limit: 2 })
  assert.deepEqual(rgCapped.hits, nodeCapped.hits)
  assert.deepEqual(shape(rgCapped), EXPECTED.slice(0, 2))
  assert.equal(rgCapped.truncated, true)
  assert.equal(nodeCapped.truncated, true)
})

test("rg absent from PATH still searches, through the Node engine", async () => {
  const root = makeRoot()
  const saved = process.env.PATH
  try {
    process.env.PATH = "/nonexistent"
    const result = await searchVessels("talking circle", { root, engine: "node" })
    assert.deepEqual(shape(result), EXPECTED)
  } finally {
    process.env.PATH = saved
  }
})

test("a search can be held to named vessels, and an empty query finds nothing", async () => {
  const root = makeRoot()
  const only = await searchVessels("talking circle", { root, engine: "node", episodes: [EP_B] })
  assert.deepEqual(shape(only), [[EP_B, "drafts/keep.md", 1]])
  const empty = await searchVessels("   ", { root, engine: "node" })
  assert.deepEqual(empty.hits, [])
  await assert.rejects(searchVessels("x", { root, episodes: ["not-an-episode"] }), /Not an episode folder/)
})

test("listEpisodeFiles hides what .miadiignore names, at the root and in the vessel", () => {
  const root = makeRoot()
  const a = listEpisodeFiles(EP_A, { root }).map((file) => file.relativePath)
  assert.ok(!a.some((p) => p.startsWith("_sessiondata/")), a.join(","))
  assert.ok(a.includes("script.md"))
  const b = listEpisodeFiles(EP_B, { root }).map((file) => file.relativePath)
  assert.ok(b.includes("drafts/keep.md"))
  assert.ok(!b.includes("drafts/old.md"))
  const all = listEpisodeFiles(EP_A, { root, respectIgnore: false }).map((file) => file.relativePath)
  assert.ok(all.includes("_sessiondata/run/coordination.md"))
})

test("a vessel without any .miadiignore hides nothing", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "episode-vessel-noignore-"))
  write(root, `${EP_A}/a.md`, "x\n")
  const ignored = loadVesselIgnore(root, path.join(root, EP_A))
  assert.equal(ignored("a.md"), false)
  assert.equal(ignored("_sessiondata/"), false)
})
