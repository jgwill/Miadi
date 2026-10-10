import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import { readEpisodeTakes, storeCaptureBundle } from "../dist/index.js"

const EPISODE = "2026-08-25-episode-339-relation-to-mia-on-mobile-devops"
const EN = "Okay, so this is a test drive."
const FR = "Ok, donc c'est un test drive."

/** An episode with two stored takes, newest last on disk. */
async function stage() {
  const root = await mkdtemp(join(tmpdir(), "miadi-ep-takes-"))
  const episodeDir = join(root, EPISODE)
  const inbox = join(root, "inbox")
  await mkdir(episodeDir, { recursive: true })
  await mkdir(inbox, { recursive: true })
  const episode = { dir: episodeDir, path: EPISODE, number: 339 }

  const store = async (tlid, options = {}) => {
    const take = join(inbox, `${tlid}.m4a`)
    await writeFile(take, Buffer.alloc(2048, Number(tlid.slice(-1))))
    return storeCaptureBundle(episode, take, `${tlid}.m4a`, {
      outputs: [
        { language: "fr", label: "French transcription", content: FR },
        { language: "en", label: "English translation", content: EN },
      ],
      now: () => new Date("2026-10-03T22:56:44.967Z"),
      ...options,
    })
  }
  return { root, episodeDir, store, cleanup: () => rm(root, { recursive: true, force: true }) }
}

test("each take comes with its audio, its duration and the words of each transcript, newest first", async () => {
  const s = await stage()
  try {
    await s.store("261003185641")
    await s.store("261003185642", { durationSeconds: 112.556 })

    const takes = await readEpisodeTakes(s.episodeDir)
    assert.deepEqual(takes.map((take) => take.tlid), ["261003185642", "261003185641"])

    const [latest] = takes
    assert.equal(latest.storedAt, "2026-10-03T22:56:44.967Z")
    assert.equal(latest.registration, "pending")
    assert.equal(latest.audio.present, true)
    assert.equal(latest.audio.relativePath, "captures/261003185642/261003185642.m4a")
    assert.equal(latest.audio.path, join(s.episodeDir, "captures/261003185642/261003185642.m4a"))
    assert.equal(latest.audio.bytes, 2048)
    assert.equal(latest.audio.mimetype, "audio/mp4")
    assert.equal(latest.audio.durationSeconds, 112.556)
    assert.deepEqual(
      latest.transcripts.map(({ language, label, text, missing }) => ({ language, label, text, missing })),
      [
        { language: "fr", label: "French transcription", text: FR, missing: undefined },
        { language: "en", label: "English translation", text: EN, missing: undefined },
      ],
    )
    assert.equal(takes[1].audio.durationSeconds, undefined, "nobody measured it")

    assert.deepEqual((await readEpisodeTakes(s.episodeDir, { order: "oldest" })).map((take) => take.tlid), ["261003185641", "261003185642"])
  } finally {
    await s.cleanup()
  }
})

test("audio this host does not hold is named and marked absent, and its transcripts still read", async () => {
  const s = await stage()
  try {
    await s.store("261003185641")
    await rm(join(s.episodeDir, "captures/261003185641/261003185641.m4a"))
    await rm(join(s.episodeDir, "captures/261003185641/transcription_261003185641_EN.txt"))
    const measured = []
    const [take] = await readEpisodeTakes(s.episodeDir, { durationOf: (path) => (measured.push(path), 9) })

    assert.equal(take.audio.present, false)
    assert.equal(take.audio.path, undefined)
    assert.equal(take.audio.filename, "261003185641.m4a")
    assert.equal(take.audio.durationSeconds, undefined)
    assert.deepEqual(measured, [], "absent audio is never measured")
    assert.equal(take.transcripts[0].text, FR)
    assert.equal(take.transcripts[1].missing, "absent")
    assert.equal(take.transcripts[1].text, undefined)
  } finally {
    await s.cleanup()
  }
})

test("durationOf measures present audio only when the descriptor records no duration", async () => {
  const s = await stage()
  try {
    await s.store("261003185641")
    await s.store("261003185642", { durationSeconds: 3 })
    const measured = []
    const takes = await readEpisodeTakes(s.episodeDir, { durationOf: async (path) => (measured.push(path), 41.5) })
    assert.equal(takes[0].audio.durationSeconds, 3)
    assert.equal(takes[1].audio.durationSeconds, 41.5)
    assert.equal(measured.length, 1)
    const unmeasurable = await readEpisodeTakes(s.episodeDir, { durationOf: () => Number.NaN })
    assert.equal(unmeasurable[1].audio.durationSeconds, undefined)
  } finally {
    await s.cleanup()
  }
})

test("a transcript too large to hold is reported, not read", async () => {
  const s = await stage()
  try {
    await s.store("261003185641")
    const [take] = await readEpisodeTakes(s.episodeDir, { maxTranscriptBytes: 10 })
    assert.deepEqual(take.transcripts.map((t) => t.missing), ["too-large", "too-large"])
  } finally {
    await s.cleanup()
  }
})

test("the default resolver follows no symlink and never leaves the episode", async () => {
  const s = await stage()
  try {
    const stored = await s.store("261003185641")
    const outside = join(s.root, "secret.txt")
    await writeFile(outside, "not this episode's")
    const bundle = join(s.episodeDir, "captures/261003185641")

    // A transcript replaced by a link out of the episode.
    await rm(join(bundle, "transcription_261003185641_FR.txt"))
    await symlink(outside, join(bundle, "transcription_261003185641_FR.txt"))
    // A descriptor whose relative path walks out, and one that goes through a linked folder.
    const descriptor = JSON.parse(await readFile(stored.descriptorPath, "utf8"))
    descriptor.transcription.outputs[1].relativePath = "../secret.txt"
    await mkdir(join(s.episodeDir, "notes"))
    await writeFile(join(s.episodeDir, "notes", "audio.m4a"), "x")
    await symlink(join(s.episodeDir, "notes"), join(s.episodeDir, "linked"))
    descriptor.audio.relativePath = "linked/audio.m4a"
    await writeFile(stored.descriptorPath, JSON.stringify(descriptor))

    const [take] = await readEpisodeTakes(s.episodeDir)
    assert.equal(take.transcripts[0].missing, "absent", "a symlinked file is not read")
    assert.equal(take.transcripts[1].relativePath, "captures/261003185641/transcription_261003185641_EN.txt", "an unsafe path falls back to the bundle")
    assert.equal(take.transcripts[1].text, EN)
    assert.equal(take.audio.relativePath, "linked/audio.m4a")
    assert.equal(take.audio.present, false, "a symlinked folder is not followed")
  } finally {
    await s.cleanup()
  }
})

test("a host's own resolver decides presence", async () => {
  const s = await stage()
  try {
    await s.store("261003185641")
    const asked = []
    const [take] = await readEpisodeTakes(s.episodeDir, {
      resolve: (relativePath) => (asked.push(relativePath), relativePath.endsWith(".m4a") ? undefined : join(s.episodeDir, relativePath)),
    })
    assert.equal(take.audio.present, false)
    assert.equal(take.transcripts[0].text, FR)
    assert.deepEqual(asked.sort(), [
      "captures/261003185641/261003185641.m4a",
      "captures/261003185641/transcription_261003185641_EN.txt",
      "captures/261003185641/transcription_261003185641_FR.txt",
    ])
  } finally {
    await s.cleanup()
  }
})

test("an episode with no captures, or only bundles that are not takes, has no takes", async () => {
  const s = await stage()
  try {
    assert.deepEqual(await readEpisodeTakes(s.episodeDir), [])
    await mkdir(join(s.episodeDir, "captures/screenwalk-1"), { recursive: true })
    await writeFile(join(s.episodeDir, "captures/screenwalk-1/capture.json"), JSON.stringify({ stem: "x", video: "y.mp4" }))
    await mkdir(join(s.episodeDir, "captures/broken"), { recursive: true })
    await writeFile(join(s.episodeDir, "captures/broken/capture.json"), "{")
    assert.deepEqual(await readEpisodeTakes(s.episodeDir), [])
  } finally {
    await s.cleanup()
  }
})

test("a stored duration is kept when the same audio is stored again, and dropped when the audio changes", async () => {
  const s = await stage()
  try {
    await s.store("261003185641", { durationSeconds: 12.5 })
    const again = await s.store("261003185641")
    assert.equal(again.descriptor.audio.durationSeconds, 12.5)

    await writeFile(join(s.root, "inbox", "261003185641.m4a"), Buffer.alloc(4096, 7))
    const changed = await storeCaptureBundle(
      { dir: s.episodeDir, path: EPISODE },
      join(s.root, "inbox", "261003185641.m4a"),
      "261003185641.m4a",
    )
    assert.equal(changed.descriptor.audio.durationSeconds, undefined)

    for (const durationSeconds of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const odd = await s.store("261003185649", { durationSeconds })
      assert.equal("durationSeconds" in odd.descriptor.audio, false, String(durationSeconds))
    }
  } finally {
    await s.cleanup()
  }
})
