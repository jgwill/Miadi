import assert from "node:assert/strict"
import { readFileSync, globSync } from "node:fs"
import { basename, dirname, relative } from "node:path"
import { test } from "node:test"

import {
  EPISODE_CAPTURE_SCHEMA,
  episodeCaptureRecords,
  isEpisodeCaptureDescriptor,
  observeEpisodeCapture,
  SCREENWALK_FOLDER_PREFIX,
} from "../dist/index.js"

const TLID = "260825114010"
const REL = `captures/${TLID}/capture.json`

function descriptor(overrides = {}) {
  return {
    schema: EPISODE_CAPTURE_SCHEMA,
    episode: { path: "2026-08-25-episode-339-x", number: 339, title: "x" },
    source: { filename: `${TLID}.m4a`, inbox: "Recordings-episodes" },
    audio: {
      filename: `${TLID}.m4a`,
      relativePath: `captures/${TLID}/${TLID}.m4a`,
      bytes: 44075,
      sha256: "17f57dcca0f8a1bc5f59865728751eba3ccc57921a4c47ab2c1fe012531d4720",
      mimetype: "audio/mp4",
    },
    transcription: {
      sourceFilename: `${TLID}.m4a`,
      sidecar: `captures/${TLID}/transcription.json`,
      timestamp: "2026-08-25T15:40:36.883Z",
      outputs: [
        { language: "fr", label: "French transcription", filename: `transcription_${TLID}_FR.txt`, relativePath: `captures/${TLID}/transcription_${TLID}_FR.txt`, bytes: 258, sha256: "4f5f" },
        { language: "en", label: "English translation", filename: `transcription_${TLID}_EN.txt`, relativePath: `captures/${TLID}/transcription_${TLID}_EN.txt`, bytes: 255, sha256: "6b92" },
      ],
    },
    storedAt: "2026-08-25T15:40:39.079Z",
    updatedAt: "2026-08-25T15:40:39.167Z",
    medicineWheel: {
      status: "registered",
      registeredAt: "2026-08-25T15:40:39.167Z",
      records: [
        { id: `capture:${TLID}.m4a`, filename: `${TLID}.m4a`, role: "audio" },
        { id: `capture:transcription_${TLID}_FR.txt`, filename: `transcription_${TLID}_FR.txt`, role: "transcript", language: "fr" },
      ],
    },
    ...overrides,
  }
}

test("the audio is captured and the transcripts derive from it", () => {
  const o = observeEpisodeCapture(descriptor(), { relativePath: REL })
  const audio = o.artifacts.find((a) => a.kind === "audio")
  const transcripts = o.artifacts.filter((a) => a.kind === "transcript")

  assert.equal(audio.origin, "captured")
  assert.equal(audio.sourceArtifact, undefined, "a capture is made from a moment, not an artifact")
  assert.equal(transcripts.length, 2)
  for (const t of transcripts) {
    assert.equal(t.origin, "derived")
    assert.equal(t.sourceArtifact, audio.id, "each transcript points at the audio it came from")
  }
})

test("sha256 rides in metadata — ArtifactReference is not adjusted", () => {
  const o = observeEpisodeCapture(descriptor(), { relativePath: REL })
  const audio = o.artifacts.find((a) => a.kind === "audio")
  assert.equal(audio.metadata.sha256, "17f57dcca0f8a1bc5f59865728751eba3ccc57921a4c47ab2c1fe012531d4720")
  assert.equal(audio.metadata.bytes, 44075)
  assert.equal("sha256" in audio, false, "the schema field itself is held for the human")
})

test("language travels with each transcript", () => {
  const o = observeEpisodeCapture(descriptor(), { relativePath: REL })
  const langs = o.artifacts.filter((a) => a.kind === "transcript").map((a) => a.metadata.language)
  assert.deepEqual(langs, ["fr", "en"])
})

test("an absolute path is refused and rebuilt relative to the episode", () => {
  const d = descriptor()
  d.audio.relativePath = `/data/data/com.termux/files/home/captures/${TLID}/${TLID}.m4a`
  const o = observeEpisodeCapture(d, { relativePath: REL })
  const audio = o.artifacts.find((a) => a.kind === "audio")

  assert.equal(audio.relativePath, `captures/${TLID}/${TLID}.m4a`)
  assert.ok(o.diagnostics.some((g) => g.code === "episode-capture.absolute-path-refused"))
})

test("a traversal path is refused the same way", () => {
  const d = descriptor()
  d.audio.relativePath = `../../../etc/passwd`
  const o = observeEpisodeCapture(d, { relativePath: REL })
  assert.equal(o.artifacts.find((a) => a.kind === "audio").relativePath, `captures/${TLID}/${TLID}.m4a`)
})

test("the episode is offered as an identity candidate, path and number", () => {
  const o = observeEpisodeCapture(descriptor(), { relativePath: REL })
  assert.ok(o.identityCandidates.some((c) => c.kind === "path" && c.value === "2026-08-25-episode-339-x"))
  assert.ok(o.identityCandidates.some((c) => c.kind === "episode-number" && c.value === "339"))
})

test("a descriptor with no schema key is still read, with an info diagnostic", () => {
  const d = descriptor()
  delete d.schema
  const o = observeEpisodeCapture(d, { relativePath: REL })
  assert.equal(o.artifacts.length, 4)
  assert.ok(o.diagnostics.some((g) => g.code === "episode-capture.schema-absent" && g.level === "info"))
})

test("a foreign schema warns rather than refusing", () => {
  const o = observeEpisodeCapture(descriptor({ schema: "something.else.v9" }), { relativePath: REL })
  assert.ok(o.diagnostics.some((g) => g.code === "episode-capture.schema-unrecognized" && g.level === "warning"))
  assert.ok(o.artifacts.length > 0, "it still reads what it can")
})

test("a non-object is an error diagnostic, not a throw", () => {
  for (const value of [null, 42, "x", []]) {
    const o = observeEpisodeCapture(value, { relativePath: REL })
    assert.deepEqual(o.artifacts, [])
    assert.ok(o.diagnostics.some((g) => g.level === "error"))
  }
})

test("unprojected fields are preserved verbatim", () => {
  const o = observeEpisodeCapture(descriptor({ somethingNew: { a: 1 } }), { relativePath: REL })
  assert.deepEqual(o.unmappedFields.somethingNew, { a: 1 })
  assert.ok("medicineWheel" in o.unmappedFields, "the receipt is kept, not consumed into artifacts")
})

test("the wheel receipt reads back, and absence is not failure", () => {
  assert.equal(episodeCaptureRecords(descriptor()).length, 2)
  assert.deepEqual(episodeCaptureRecords(descriptor({ medicineWheel: undefined })), [])
  assert.deepEqual(episodeCaptureRecords({}), [])
})

test("recognition works by schema and by shape", () => {
  assert.equal(isEpisodeCaptureDescriptor(descriptor()), true)
  const noSchema = descriptor(); delete noSchema.schema
  assert.equal(isEpisodeCaptureDescriptor(noSchema), true, "shape fallback — the key postdates some bundles")
  assert.equal(isEpisodeCaptureDescriptor({ texts: [] }), false, "a composition manifest is not a capture")
})

test("every capture bundle in the live chronicle observes without a diagnostic", (t) => {
  // A `captures/screenwalk-<id>/` folder holds a screenwalk record, not a capture bundle; the
  // capture.json files written there by hand before screenwalk.json existed are read by
  // toScreenwalkRecord (screenwalk.test.mjs).
  const files = globSync("/srv/miadi/episodes/miadi-chronicle/*/captures/*/capture.json").filter(
    (f) => !basename(dirname(f)).startsWith(SCREENWALK_FOLDER_PREFIX),
  )
  if (files.length === 0) return t.skip("no chronicle on this host")

  for (const f of files) {
    const episodeDir = dirname(dirname(dirname(f)))
    const o = observeEpisodeCapture(JSON.parse(readFileSync(f, "utf8")), {
      relativePath: relative(episodeDir, f),
    })
    assert.deepEqual(o.diagnostics, [], f)
    for (const a of o.artifacts) {
      assert.ok(!a.relativePath.startsWith("/"), `absolute path in ${f}`)
    }
    // How many outputs a take has varies (2026-10-06: 43 bundles with four artifacts, 63 with
    // three, one with its audio alone), so the live check is that the audio is always there.
    assert.ok(o.artifacts.some((a) => a.kind === "audio"), `no audio artifact in ${f}`)
  }
})

test("a manifest entry summarizes without carrying the whole descriptor", async () => {
  const { captureManifestEntry, linkEpisodeCaptures } = await import("../dist/index.js")
  const entry = captureManifestEntry(descriptor(), { stem: TLID })

  assert.equal(entry.stem, TLID)
  assert.equal(entry.relativePath, `captures/${TLID}/capture.json`)
  assert.deepEqual(entry.languages, ["fr", "en"])
  assert.equal(entry.registration, "registered")
  assert.equal(entry.bytes, 44075)
  assert.equal(entry.storedAt, "2026-08-25T15:40:39.079Z")

  const episodes = [
    { name: "2026-08-25-episode-339-x", nodeId: "chronicle:x", relativePath: "x/episode.yaml", relations: [], structured: true },
    { name: "2026-01-01-episode-001-y", nodeId: "chronicle:y", relativePath: "y/episode.yaml", relations: [], structured: true },
  ]
  const linked = linkEpisodeCaptures(episodes, new Map([
    ["2026-08-25-episode-339-x", [entry]],
    ["an-episode-not-in-the-manifest", [entry]],
  ]))

  assert.equal(linked[0].captures.length, 1)
  assert.equal(linked[1].captures, undefined, "an episode with no captures gains no key")
  assert.equal(episodes[0].captures, undefined, "the input is not mutated")
})

test("a bundle with no words yet has empty languages, not missing ones", async () => {
  const { captureManifestEntry } = await import("../dist/index.js")
  const entry = captureManifestEntry(descriptor({ transcription: undefined }), { stem: TLID })
  assert.deepEqual(entry.languages, [])
  assert.equal(entry.transcribedAt, undefined)
})

test("a measured duration rides with the audio, and anything that is not one is left out", async () => {
  const { captureManifestEntry } = await import("../dist/index.js")
  const timed = descriptor({ audio: { ...descriptor().audio, durationSeconds: 112.556 } })
  assert.equal(observeEpisodeCapture(timed, { relativePath: REL }).artifacts.find((a) => a.kind === "audio").metadata.durationSeconds, 112.556)
  assert.equal(captureManifestEntry(timed, { stem: TLID }).durationSeconds, 112.556)

  for (const durationSeconds of [undefined, -1, Number.NaN, "112", null]) {
    const odd = descriptor({ audio: { ...descriptor().audio, durationSeconds } })
    assert.equal(observeEpisodeCapture(odd, { relativePath: REL }).artifacts.find((a) => a.kind === "audio").metadata.durationSeconds, undefined, String(durationSeconds))
    assert.equal("durationSeconds" in captureManifestEntry(odd, { stem: TLID }), false, String(durationSeconds))
  }
})
