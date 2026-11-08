import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import {
  CAPTURE_SCHEMA,
  captureSidecarPathFor,
  captureTextEntries,
  isEpisodeCaptureDir,
  readCaptureSidecar,
  readCaptureTranscriptions,
  readEpisodeCapture,
} from "../dist/capture.js"
import { readCompositionTexts } from "../dist/reading.js"

const FR = " Alors, on commence par le test. Donc, il faut vérifier que ça marche."
const EN = " So, we start with the test. So, we have to check that it works."

/** A capture folder in the exact shape the recorder writes. */
async function makeCapture(overrides = {}) {
  const root = await mkdtemp(join(tmpdir(), "miadi-capture-"))
  const tlid = "260825114010"
  const dir = join(root, tlid)
  await mkdir(dir, { recursive: true })

  const manifest = {
    schema: CAPTURE_SCHEMA,
    episode: { path: "2026-08-25-episode-339-x", number: 339, title: "x" },
    source: { filename: `${tlid}.m4a`, inbox: "Recordings-episodes" },
    audio: { filename: `${tlid}.m4a`, bytes: 44075, mimetype: "audio/mp4" },
    transcription: {
      sourceFilename: `${tlid}.m4a`,
      sidecar: `captures/${tlid}/transcription.json`,
      timestamp: "2026-08-25T15:40:36.883Z",
      outputs: [
        { language: "fr", label: "French transcription", filename: `transcription_${tlid}_FR.txt` },
        { language: "en", label: "English translation", filename: `transcription_${tlid}_EN.txt` },
      ],
    },
    ...overrides.manifest,
  }

  if (overrides.manifest !== null) {
    await writeFile(join(dir, "capture.json"), JSON.stringify(manifest, null, 2))
  }
  if (overrides.sidecar !== null) {
    await writeFile(join(dir, "transcription.json"), JSON.stringify(
      overrides.sidecar ?? { filename: `${tlid}.m4a`, timestamp: manifest.transcription.timestamp, french: FR, english: EN },
      null, 2))
  }
  if (overrides.texts !== null) {
    await writeFile(join(dir, `transcription_${tlid}_FR.txt`), FR)
    await writeFile(join(dir, `transcription_${tlid}_EN.txt`), EN)
  }

  return { dir, tlid, root, cleanup: () => rm(root, { recursive: true, force: true }) }
}

test("the era-1 reader finds nothing in an era-2 capture — the reason this module exists", async () => {
  const c = await makeCapture()
  try {
    const { manifest } = await readEpisodeCapture(c.dir)
    // Silent zero: capture.json has no texts[], which is a truthful "nothing
    // here" for that reader and the exact blindness this module resolves.
    assert.deepEqual(readCompositionTexts(manifest), [])
  } finally {
    await c.cleanup()
  }
})

test("a capture folder reads into one reading per output, in manifest order", async () => {
  const c = await makeCapture()
  try {
    const readings = await readCaptureTranscriptions(c.dir)
    assert.equal(readings.length, 2)
    assert.deepEqual(readings.map((r) => r.lang), ["fr", "en"])
    assert.deepEqual(readings.map((r) => r.label), ["French transcription", "English translation"])
    for (const r of readings) {
      assert.ok(r.stats.charCount > 0, "words were found")
      assert.ok(r.segments.length > 0, "the blob divided into addressable units")
      assert.equal(r.mutated, false)
    }
  } finally {
    await c.cleanup()
  }
})

test("`language` is translated to `lang`, and the take is carried as the source", async () => {
  const c = await makeCapture()
  try {
    const capture = await readEpisodeCapture(c.dir)
    const [fr] = await captureTextEntries(capture)
    assert.equal(fr.lang, "fr")
    assert.equal(fr.source, `${c.tlid}.m4a`)
    assert.equal(fr.addedAt, "2026-08-25T15:40:36.883Z")
    assert.equal(fr.generatedBy, "episode-capture")
    assert.equal(fr.content, FR)
  } finally {
    await c.cleanup()
  }
})

test("the sidecar lives at transcription.json, not at <stem>.json", async () => {
  const c = await makeCapture()
  try {
    assert.equal(captureSidecarPathFor(c.dir), join(c.dir, "transcription.json"))
    const sidecar = await readCaptureSidecar(c.dir)
    assert.equal(sidecar.spoken, FR)
    assert.equal(sidecar.english, EN)
    assert.equal(sidecar.spokenLang, "fr")
  } finally {
    await c.cleanup()
  }
})

test("a missing text file costs provenance, not content — the sidecar answers", async () => {
  const c = await makeCapture({ texts: null })
  try {
    const readings = await readCaptureTranscriptions(c.dir)
    assert.equal(readings.length, 2)
    assert.ok(readings[0].stats.charCount > 0, "fr recovered from the sidecar")
    assert.ok(readings[1].stats.charCount > 0, "en recovered from the sidecar")
  } finally {
    await c.cleanup()
  }
})

test("a capture with no manifest still reads — the sidecar alone is honest", async () => {
  const c = await makeCapture({ manifest: null, texts: null })
  try {
    const capture = await readEpisodeCapture(c.dir)
    assert.equal(capture.state, "virtual")
    const readings = await readCaptureTranscriptions(c.dir)
    assert.deepEqual(readings.map((r) => r.lang), ["fr", "en"])
  } finally {
    await c.cleanup()
  }
})

test("no manifest and no sidecar is an absence, not an error", async () => {
  const c = await makeCapture({ manifest: null, sidecar: null, texts: null })
  try {
    assert.deepEqual(await readCaptureTranscriptions(c.dir), [])
    assert.equal(await isEpisodeCaptureDir(c.dir), false)
  } finally {
    await c.cleanup()
  }
})

test("a malformed manifest degrades to the sidecar rather than throwing", async () => {
  const c = await makeCapture()
  try {
    await writeFile(join(c.dir, "capture.json"), "{ this is not json")
    const capture = await readEpisodeCapture(c.dir)
    assert.equal(capture.state, "virtual")
    const readings = await readCaptureTranscriptions(c.dir)
    assert.equal(readings.length, 2)
  } finally {
    await c.cleanup()
  }
})

test("a capture folder is recognizable without guessing from its name", async () => {
  const c = await makeCapture()
  try {
    assert.equal(await isEpisodeCaptureDir(c.dir), true)
  } finally {
    await c.cleanup()
  }
})

test("a folder that is not there is the one thing that throws", async () => {
  await assert.rejects(
    () => readEpisodeCapture(join(tmpdir(), "miadi-capture-does-not-exist-260909")),
    /Capture folder not found/,
  )
})

test("reading writes nothing into the capture folder", async () => {
  const c = await makeCapture()
  try {
    const { readdir } = await import("node:fs/promises")
    const before = (await readdir(c.dir)).sort()
    await readCaptureTranscriptions(c.dir)
    assert.deepEqual((await readdir(c.dir)).sort(), before)
  } finally {
    await c.cleanup()
  }
})
