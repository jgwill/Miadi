import test from "node:test"
import assert from "node:assert/strict"
import {
  CANONICAL_ROUTES,
  PIXEL_ROUTES,
  routesFor,
  normalizeStatus,
  normalizeStart,
  normalizeStop,
  normalizeRegister,
  normalizeTakeList,
  pixelCompositionsOf,
} from "../dist/index.js"

test("route tables: both dialects, audio filename encoded", () => {
  assert.equal(routesFor("pixel"), PIXEL_ROUTES)
  assert.equal(routesFor("canonical"), CANONICAL_ROUTES)
  assert.equal(PIXEL_ROUTES.audio("a b.m4a"), "/audio/a%20b.m4a")
  assert.equal(
    CANONICAL_ROUTES.audio("260704152457.m4a"),
    "/api/recordings/audio/260704152457.m4a",
  )
})

test("normalizeStatus reads the pixel shape", () => {
  const status = normalizeStatus({
    isRecording: true,
    isPaused: false,
    currentFile: "/sdcard/Recordings/260704152457.m4a",
    startTime: Date.UTC(2026, 6, 4, 19, 24, 57),
    segments: 2,
  })
  assert.equal(status.state, "recording")
  assert.equal(status.filename, "260704152457.m4a")
  assert.equal(status.startedAt, "2026-07-04T19:24:57.000Z")
  assert.equal(status.segments, 2)
})

test("normalizeStatus reads the canonical shape and refuses garbage as idle", () => {
  const status = normalizeStatus({
    state: "paused",
    filename: "260704152457.m4a",
    startedAt: "2026-07-04T19:24:57.000Z",
    segments: 1,
  })
  assert.equal(status.state, "paused")
  assert.equal(status.segments, 1)
  assert.deepEqual(normalizeStatus("nonsense"), {
    state: "idle",
    filename: null,
    startedAt: null,
    segments: 0,
  })
})

test("normalizeStart and normalizeStop keep the service's refusal words", () => {
  const refused = normalizeStart({ success: false, error: "Already recording" })
  assert.equal(refused.ok, false)
  assert.equal(refused.error, "Already recording")

  const stopped = normalizeStop({
    success: true,
    filepath: "/sdcard/Recordings/260704152457.m4a",
    filename: "260704152457.m4a",
    duration: 42,
  })
  assert.equal(stopped.ok, true)
  assert.equal(stopped.filename, "260704152457.m4a")
  assert.equal(stopped.durationSeconds, 42)
})

test("normalizeStop reads canonical provenance when present", () => {
  const stopped = normalizeStop({
    ok: true,
    filename: "260704152457.m4a",
    capture: { device: "larix", durationSeconds: 7 },
  })
  assert.equal(stopped.durationSeconds, 7)
  assert.equal(stopped.capture.device, "larix")
})

test("normalizeRegister reads ok, id, and refusal words", () => {
  const confirmed = normalizeRegister({ ok: true, id: "artifact:audio:a.m4a" })
  assert.equal(confirmed.ok, true)
  assert.equal(confirmed.id, "artifact:audio:a.m4a")

  const nested = normalizeRegister({
    success: true,
    record: { id: "artifact:audio:b.m4a" },
  })
  assert.equal(nested.id, "artifact:audio:b.m4a")

  const refused = normalizeRegister({ ok: false, error: "id already registered" })
  assert.equal(refused.ok, false)
  assert.equal(refused.error, "id already registered")

  assert.deepEqual(normalizeRegister("garbage"), {
    ok: false,
    error: "unreadable answer",
  })
})

test("normalizeTakeList: pixel array, dropped entries counted, dialect-independent shape", () => {
  const result = normalizeTakeList([
    {
      filename: "260704152457.m4a",
      size: 12345,
      created: "2026-07-04T19:25:39.000Z",
      hasTranscription: true,
      isVideo: false,
      isMidi: false,
      compositions: [{ slug: "ep097-ceremony", title: "Ceremony" }],
    },
    { filename: "260705090000.mid", isMidi: true },
    { notAFilename: true },
    "garbage",
  ])
  assert.equal(result.takes.length, 2)
  assert.equal(result.ignoredCount, 2)
  const [audio, midi] = result.takes
  assert.equal(audio.kind, "audio")
  assert.equal(audio.sizeBytes, 12345)
  assert.equal(audio.hasTranscription, true)
  // Association is a pixel-dialect concept — it never rides TakeSummary.
  assert.equal("compositions" in audio, false)
  assert.equal(midi.kind, "midi")
})

test("pixelCompositionsOf reads association from a raw pixel entry, explicitly", () => {
  const entry = {
    filename: "260704152457.m4a",
    compositions: [{ slug: "ep097-ceremony", title: "Ceremony" }, { bogus: true }],
  }
  assert.deepEqual(pixelCompositionsOf(entry), [
    { slug: "ep097-ceremony", title: "Ceremony" },
  ])
  assert.deepEqual(pixelCompositionsOf({ filename: "a.m4a" }), [])
  assert.deepEqual(pixelCompositionsOf("garbage"), [])
})

test("normalizeTakeList: canonical {takes} and {recordings} wrappers", () => {
  const canonical = normalizeTakeList({
    takes: [{ filename: "a.m4a", kind: "audio", sizeBytes: 1 }],
  })
  assert.equal(canonical.takes.length, 1)
  const registry = normalizeTakeList({
    recordings: [{ filename: "b.wav" }],
  })
  assert.equal(registry.takes[0].filename, "b.wav")
  assert.deepEqual(normalizeTakeList({ nothing: true }), { takes: [], ignoredCount: 0 })
})
