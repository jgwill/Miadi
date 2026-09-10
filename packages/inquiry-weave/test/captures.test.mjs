import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import { buildEpisodeCaptureIndex, readEpisodeCaptures } from "../dist/captures.js"
import { buildChronicleCatalog } from "../dist/catalog.js"

const SCHEMA = "miadi.episode-capture.v1"

function descriptor(tlid, extra = {}) {
  return {
    schema: SCHEMA,
    episode: { path: "2026-08-25-episode-339-x", number: 339, title: "x" },
    source: { filename: `${tlid}.m4a` },
    audio: { filename: `${tlid}.m4a`, relativePath: `captures/${tlid}/${tlid}.m4a`, bytes: 1024, sha256: "a".repeat(64), mimetype: "audio/mp4" },
    transcription: {
      sourceFilename: `${tlid}.m4a`,
      sidecar: `captures/${tlid}/transcription.json`,
      timestamp: "2026-08-25T15:40:36.883Z",
      outputs: [
        { language: "fr", label: "French transcription", filename: `transcription_${tlid}_FR.txt` },
        { language: "en", label: "English translation", filename: `transcription_${tlid}_EN.txt` },
      ],
    },
    storedAt: "2026-08-25T15:40:39.079Z",
    updatedAt: "2026-08-25T15:40:39.167Z",
    medicineWheel: { status: "registered", records: [] },
    ...extra,
  }
}

async function chronicle() {
  const root = await mkdtemp(join(tmpdir(), "miadi-cap-index-"))
  const ep = join(root, "2026-08-25-episode-339-x")
  for (const tlid of ["260825114010", "260825115145"]) {
    const dir = join(ep, "captures", tlid)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "capture.json"), JSON.stringify(descriptor(tlid), null, 2))
  }
  await mkdir(join(root, "2026-01-01-episode-001-quiet"), { recursive: true })
  return { root, ep, cleanup: () => rm(root, { recursive: true, force: true }) }
}

test("an episode's bundles enumerate in folder order", async () => {
  const c = await chronicle()
  try {
    const captures = await readEpisodeCaptures(c.ep)
    assert.deepEqual(captures.map((x) => x.stem), ["260825114010", "260825115145"])
    assert.deepEqual(captures[0].languages, ["fr", "en"])
    assert.equal(captures[0].registration, "registered")
    assert.equal(captures[0].relativePath, "captures/260825114010/capture.json")
  } finally { await c.cleanup() }
})

test("an episode with no captures folder yields none, not an error", async () => {
  const c = await chronicle()
  try {
    assert.deepEqual(await readEpisodeCaptures(join(c.root, "2026-01-01-episode-001-quiet")), [])
  } finally { await c.cleanup() }
})

test("the index keys on the episode folder and skips empty episodes", async () => {
  const c = await chronicle()
  try {
    const index = await buildEpisodeCaptureIndex(c.root)
    assert.deepEqual([...index.keys()], ["2026-08-25-episode-339-x"])
    assert.equal(index.get("2026-08-25-episode-339-x").length, 2)
  } finally { await c.cleanup() }
})

test("one unreadable descriptor is reported and does not cost the others", async () => {
  const c = await chronicle()
  try {
    const bad = join(c.ep, "captures", "260826000000")
    await mkdir(bad, { recursive: true })
    await writeFile(join(bad, "capture.json"), "{ not json")

    const diagnostics = []
    const captures = await readEpisodeCaptures(c.ep, { diagnostics })
    assert.equal(captures.length, 2, "the readable bundles still list")
    assert.ok(diagnostics.some((d) => d.code === "chronicle.capture-descriptor-unreadable"))
  } finally { await c.cleanup() }
})

test("a capture.json that is not a capture descriptor is refused by name", async () => {
  const c = await chronicle()
  try {
    const odd = join(c.ep, "captures", "260826111111")
    await mkdir(odd, { recursive: true })
    await writeFile(join(odd, "capture.json"), JSON.stringify({ texts: [], chords: [] }))

    const diagnostics = []
    const captures = await readEpisodeCaptures(c.ep, { diagnostics })
    assert.equal(captures.length, 2)
    assert.ok(diagnostics.some((d) => d.code === "chronicle.capture-descriptor-unrecognized"))
  } finally { await c.cleanup() }
})

test("the catalog attaches captures only when asked", async () => {
  const c = await chronicle()
  try {
    const without = await buildChronicleCatalog(c.root)
    assert.equal(without.episodes.find((e) => e.number === 339).captures, undefined,
      "a caller listing titles pays for no capture walk")

    const withCaptures = await buildChronicleCatalog(c.root, { captures: true })
    const episode = withCaptures.episodes.find((e) => e.number === 339)
    assert.equal(episode.captures.length, 2)
    assert.equal(withCaptures.episodes.find((e) => e.number === 1).captures, undefined)
  } finally { await c.cleanup() }
})

test("the live chronicle catalogs its captures", async (t) => {
  const root = process.env.MIADI_CHRONICLE_ROOT ?? "/srv/miadi/episodes/miadi-chronicle"
  let manifest
  try {
    manifest = await buildChronicleCatalog(root, { captures: true })
  } catch {
    return t.skip("no chronicle on this host")
  }
  const withCaptures = manifest.episodes.filter((e) => e.captures !== undefined)
  if (withCaptures.length === 0) return t.skip("no captures in this chronicle")

  const total = withCaptures.reduce((n, e) => n + e.captures.length, 0)
  t.diagnostic(`${withCaptures.length} episode(s), ${total} bundle(s)`)
  for (const episode of withCaptures) {
    for (const capture of episode.captures) {
      assert.ok(capture.relativePath.startsWith("captures/"), capture.relativePath)
      assert.ok(!capture.relativePath.startsWith("/"))
    }
  }
})
