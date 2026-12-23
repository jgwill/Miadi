import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import {
  BundlePathError,
  bundlePathsFor,
  bundleStem,
  listEpisodeBundles,
  outputFilenameFor,
  priorRecordId,
  readBundle,
  recordsFromAnswer,
  storeCaptureBundle,
  unbindBundle,
  updateBundleRegistration,
  verifyBundle,
} from "../dist/index.js"

const TLID = "260825114010"
const AUDIO = `${TLID}.m4a`
const FR = " Ok, donc c'est un test drive. C'est destiné à ma relation avec Mia."
const EN = " Okay, so this is a test drive. This is dedicated to my relationship with Mia."

async function stage() {
  const root = await mkdtemp(join(tmpdir(), "miadi-ep-capture-"))
  const episodeDir = join(root, "2026-08-25-episode-339-relation-to-mia-on-mobile-devops")
  const inbox = join(root, "inbox")
  await mkdir(episodeDir, { recursive: true })
  await mkdir(inbox, { recursive: true })
  const takePath = join(inbox, AUDIO)
  await writeFile(takePath, Buffer.alloc(44_075, 9))

  return {
    root, episodeDir, inbox, takePath,
    episode: { dir: episodeDir, path: "2026-08-25-episode-339-relation-to-mia-on-mobile-devops", number: 339, title: "relation-to-mia-on-mobile-devops" },
    opts: {
      inbox: "Recordings-episodes",
      transcribedAt: "2026-08-25T15:40:36.883Z",
      sidecar: { filename: AUDIO, timestamp: "2026-08-25T15:40:36.883Z", french: FR, english: EN },
      outputs: [
        { language: "fr", label: "French transcription", content: FR },
        { language: "en", label: "English translation", content: EN },
      ],
      now: () => new Date("2026-08-25T15:40:39.079Z"),
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  }
}

test("the bundle it writes has the shape the chronicle already holds", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const d = stored.descriptor

    assert.equal(d.schema, "miadi.episode-capture.v1")
    assert.equal(d.episode.number, 339)
    assert.equal(d.source.filename, AUDIO)
    assert.equal(d.source.inbox, "Recordings-episodes")
    assert.equal(d.audio.relativePath, `captures/${TLID}/${AUDIO}`)
    assert.equal(d.audio.bytes, 44_075)
    assert.equal(d.audio.mimetype, "audio/mp4")
    assert.match(d.audio.sha256, /^[0-9a-f]{64}$/)
    assert.equal(d.transcription.sidecar, `captures/${TLID}/transcription.json`)
    assert.deepEqual(d.transcription.outputs.map((o) => o.filename), [
      `transcription_${TLID}_FR.txt`,
      `transcription_${TLID}_EN.txt`,
    ])
    assert.equal(d.medicineWheel.status, "pending")

    assert.deepEqual((await readdir(stored.bundleDir)).sort(), [
      "capture.json",
      `${TLID}.m4a`,
      `transcription_${TLID}_EN.txt`,
      `transcription_${TLID}_FR.txt`,
      "transcription.json",
    ].sort())
  } finally { await s.cleanup() }
})

test("the take is copied, never moved — the library keeps its resident", async () => {
  const s = await stage()
  try {
    await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    assert.deepEqual(await readdir(s.inbox), [AUDIO], "the inbox still holds the take")
  } finally { await s.cleanup() }
})

test("every recorded path is relative to the episode — #622 cannot re-enter", async () => {
  const s = await stage()
  try {
    const { descriptor } = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const paths = [
      descriptor.audio.relativePath,
      descriptor.transcription.sidecar,
      ...descriptor.transcription.outputs.map((o) => o.relativePath),
    ]
    for (const p of paths) {
      assert.ok(!p.startsWith("/"), p)
      assert.ok(!p.includes(".."), p)
      assert.ok(p.startsWith(`captures/${TLID}/`), p)
    }
  } finally { await s.cleanup() }
})

test("digests describe the bytes that landed, and verify clean", async () => {
  const s = await stage()
  try {
    await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const verdict = await verifyBundle(await readBundle(s.episodeDir, AUDIO))
    assert.equal(verdict.intact, true)
    assert.equal(verdict.files.length, 3, "audio + two outputs")
    assert.ok(verdict.files.every((f) => f.status === "ok"))
  } finally { await s.cleanup() }
})

test("verify catches a file edited after it was recorded", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    await writeFile(join(stored.bundleDir, `transcription_${TLID}_FR.txt`), "someone edited this")

    const verdict = await verifyBundle(await readBundle(s.episodeDir, AUDIO))
    assert.equal(verdict.intact, false)
    assert.equal(verdict.files.find((f) => f.filename.endsWith("_FR.txt")).status, "modified")
  } finally { await s.cleanup() }
})

test("verify reports a missing file rather than claiming intact", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    await rm(join(stored.bundleDir, `transcription_${TLID}_EN.txt`))
    const verdict = await verifyBundle(await readBundle(s.episodeDir, AUDIO))
    assert.equal(verdict.files.find((f) => f.filename.endsWith("_EN.txt")).status, "missing")
    assert.equal(verdict.intact, false)
  } finally { await s.cleanup() }
})

test("re-storing updates the bundle and keeps storedAt and the wheel's ids", async () => {
  const s = await stage()
  try {
    const first = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    await updateBundleRegistration(first.descriptorPath, {
      registered: true,
      records: [{ id: `capture:${AUDIO}`, filename: AUDIO, kind: "audio" }],
    })

    const second = await storeCaptureBundle(s.episode, s.takePath, AUDIO, {
      ...s.opts, now: () => new Date("2026-09-01T00:00:00.000Z"),
    })

    assert.equal(second.descriptor.storedAt, "2026-08-25T15:40:39.079Z", "the first binding's instant")
    assert.equal(second.descriptor.updatedAt, "2026-09-01T00:00:00.000Z")
    assert.equal(second.descriptor.medicineWheel.records[0].id, `capture:${AUDIO}`,
      "the id the wheel already made permanent survives a re-store")
    assert.equal((await listEpisodeBundles(s.episodeDir)).length, 1, "updated, not duplicated")
  } finally { await s.cleanup() }
})

test("a take recorded for a ceremony names it, and keeps it when stored again without one", async () => {
  const s = await stage()
  try {
    const ceremony = { id: "3ebb6644-0000-4000-8000-a75b3831ccb3", participation_id: "3ebb6644-0000-4000-8000-a75b3831ccb3/p1" }
    const first = await storeCaptureBundle(s.episode, s.takePath, AUDIO, { ...s.opts, ceremony })
    assert.deepEqual(first.descriptor.ceremony, ceremony)
    const again = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    assert.deepEqual(again.descriptor.ceremony, ceremony)
    const moved = await storeCaptureBundle(s.episode, s.takePath, AUDIO, { ...s.opts, ceremony: { id: "44444444-0000-4000-8000-a75b3831ccb3" } })
    assert.deepEqual(moved.descriptor.ceremony, { id: "44444444-0000-4000-8000-a75b3831ccb3" })
  } finally { await s.cleanup() }
})

test("an id already minted is offered back rather than re-minted", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const registered = await updateBundleRegistration(stored.descriptorPath, {
      registered: true,
      records: [{ id: "artifact:audio:permanent-one", filename: AUDIO, artifact_role: "audio" }],
    })
    assert.equal(priorRecordId(registered, AUDIO), "artifact:audio:permanent-one")
    assert.equal(priorRecordId(registered, "never-seen.m4a"), undefined)
  } finally { await s.cleanup() }
})

test("a failed registration keeps its reason instead of forgetting", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const d = await updateBundleRegistration(stored.descriptorPath, {
      registered: false, error: "ECONNREFUSED 127.0.0.1:8040",
    })
    assert.equal(d.medicineWheel.status, "pending")
    assert.match(d.medicineWheel.error, /ECONNREFUSED/)
  } finally { await s.cleanup() }
})

test("the artifacts carry the lineage a registry needs", async () => {
  const s = await stage()
  try {
    const { artifacts } = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const audio = artifacts.find((a) => a.kind === "audio")
    const transcripts = artifacts.filter((a) => a.kind === "transcript")

    assert.equal(audio.origin, "captured")
    assert.equal(transcripts.length, 2)
    for (const t of transcripts) {
      assert.equal(t.origin, "derived")
      assert.equal(t.sourceArtifact, audio.id)
    }
    assert.deepEqual(transcripts.map((t) => t.metadata.language), ["fr", "en"])
  } finally { await s.cleanup() }
})

test("a take with no words yet is a complete bundle", async () => {
  const s = await stage()
  try {
    const { descriptor } = await storeCaptureBundle(s.episode, s.takePath, AUDIO, { now: s.opts.now })
    assert.equal(descriptor.transcription, undefined)
    assert.match(descriptor.audio.sha256, /^[0-9a-f]{64}$/)
    assert.equal((await verifyBundle(await readBundle(s.episodeDir, AUDIO))).intact, true)
  } finally { await s.cleanup() }
})

test("a digest the caller did not expect aborts before anything is written", async () => {
  const s = await stage()
  try {
    await assert.rejects(
      () => storeCaptureBundle(s.episode, s.takePath, AUDIO, { ...s.opts, expectedSha256: "0".repeat(64) }),
      /Digest mismatch/,
    )
    assert.equal(await readBundle(s.episodeDir, AUDIO), undefined, "no descriptor was written")
  } finally { await s.cleanup() }
})

test("a filename that would escape the episode is refused", async () => {
  const s = await stage()
  try {
    for (const bad of ["../../etc/passwd", "a/b.m4a", ".hidden", ""]) {
      assert.throws(() => bundlePathsFor(s.episodeDir, bad), BundlePathError, bad)
    }
  } finally { await s.cleanup() }
})

test("unbinding removes the copy and refuses a registered bundle unforced", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    await updateBundleRegistration(stored.descriptorPath, { registered: true, records: [] })

    await assert.rejects(() => unbindBundle(s.episodeDir, AUDIO), /registered with the medicine wheel/)

    const { removed } = await unbindBundle(s.episodeDir, AUDIO, { force: true })
    assert.equal(removed.length, 1)
    assert.equal(await readBundle(s.episodeDir, AUDIO), undefined)
    assert.deepEqual(await readdir(s.inbox), [AUDIO], "the take in its library is untouched")
  } finally { await s.cleanup() }
})

test("the descriptor is written only after every file it names exists", async () => {
  const s = await stage()
  try {
    const stored = await storeCaptureBundle(s.episode, s.takePath, AUDIO, s.opts)
    const written = JSON.parse(await readFile(stored.descriptorPath, "utf8"))
    for (const name of [written.audio.filename, ...written.transcription.outputs.map((o) => o.filename)]) {
      await readFile(join(stored.bundleDir, name))
    }
    assert.deepEqual((await readdir(stored.bundleDir)).filter((f) => f.includes(".tmp-")), [],
      "no temp files survive the ceremony")
  } finally { await s.cleanup() }
})

test("naming rules match the recorder's", () => {
  assert.equal(bundleStem("260825114010.m4a"), "260825114010")
  assert.equal(outputFilenameFor("260825114010", "fr"), "transcription_260825114010_FR.txt")
  assert.equal(outputFilenameFor("260825114010", "en"), "transcription_260825114010_EN.txt")
})

test("records normalize from either role key the wheel might answer with", () => {
  assert.deepEqual(recordsFromAnswer([
    { id: "a", filename: "x.m4a", kind: "audio" },
    { id: "b", filename: "t.txt", artifact_role: "transcript", language: "fr" },
    { id: "c", filename: "u.txt", role: "transcript", language: "en" },
  ]), [
    { id: "a", filename: "x.m4a", role: "audio" },
    { id: "b", filename: "t.txt", role: "transcript", language: "fr" },
    { id: "c", filename: "u.txt", role: "transcript", language: "en" },
  ])
})
