import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import {
  CaptureService,
  ConcatSegmentJoiner,
  FileImportDriver,
  resolveConfig,
} from "../dist/index.js"

const AUDIO = "260909120000.m4a"
const EPISODE = "2026-09-09-episode-344-assign"

async function bootWithChronicle(overrides = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-assign-"))
  const takesDir = path.join(dir, "inbox")
  const chronicleRoot = path.join(dir, "chronicle")
  await mkdir(takesDir, { recursive: true })
  await mkdir(path.join(chronicleRoot, EPISODE), { recursive: true })
  await writeFile(path.join(takesDir, AUDIO), Buffer.alloc(2048, 5))

  const registered = []
  const service = new CaptureService({
    config: resolveConfig({}, {
      takesDir,
      device: "gaia-test",
      publicBaseUrl: "http://gaia-test:8770",
      ...("chronicleRoot" in overrides ? { chronicleRoot } : { chronicleRoot }),
      ...overrides.config,
    }),
    driver: new FileImportDriver(),
    joiner: new ConcatSegmentJoiner(),
    ...(overrides.probeDuration ? { probeDuration: overrides.probeDuration } : {}),
    registryClient: overrides.registryClient ?? {
      register: async (record) => { registered.push(record); return { ok: true, id: `capture:${record.filename}` } },
    },
  })

  return {
    dir, takesDir, chronicleRoot, service, registered,
    bundleDir: path.join(chronicleRoot, EPISODE, "captures", "260909120000"),
    cleanup: () => rm(dir, { recursive: true, force: true }),
  }
}

test("assign binds a take into the episode as a bundle", async () => {
  const s = await bootWithChronicle()
  try {
    const result = await s.service.assign({ filename: AUDIO, episode_path: EPISODE })

    assert.equal(result.success, true)
    assert.equal(result.registered, true)
    assert.equal(result.episode, EPISODE)

    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal(descriptor.schema, "miadi.episode-capture.v1")
    assert.equal(descriptor.audio.relativePath, `captures/260909120000/${AUDIO}`)
    assert.match(descriptor.audio.sha256, /^[0-9a-f]{64}$/)
    assert.equal(descriptor.medicineWheel.status, "registered")

    assert.deepEqual(await readdir(s.takesDir), [AUDIO], "the take stays in the library")
  } finally { await s.cleanup() }
})

test("the transcription a take already carries rides into the bundle", async () => {
  const s = await bootWithChronicle()
  try {
    await writeFile(path.join(s.takesDir, "260909120000.json"), JSON.stringify({
      filename: AUDIO, timestamp: "2026-09-09T12:00:30.000Z",
      language: "fr", transcription: "bonjour le monde", translation: "hello world",
    }))

    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))

    assert.deepEqual(descriptor.transcription.outputs.map((o) => o.language), ["fr", "en"])
    assert.equal(descriptor.transcription.timestamp, "2026-09-09T12:00:30.000Z")
    const files = await readdir(s.bundleDir)
    assert.ok(files.includes("transcription_260909120000_FR.txt"))
    assert.ok(files.includes("transcription_260909120000_EN.txt"))
  } finally { await s.cleanup() }
})

test("the ceremony a take was recorded for rides into the bundle, and a malformed one is refused", async () => {
  const s = await bootWithChronicle()
  try {
    const ceremony = { id: "3ebb6644-0000-4000-8000-a75b3831ccb3", participation_id: "3ebb6644-0000-4000-8000-a75b3831ccb3/p1" }
    for (const wrong of ["3ebb6644", {}, { id: "../up" }, { id: ceremony.id, participation_id: "p1" }, { id: ceremony.id, participation_id: "44444444-0000-4000-8000-a75b3831ccb3/p1" }]) {
      await assert.rejects(s.service.assign({ filename: AUDIO, episode_path: EPISODE, ceremony: wrong }), (e) => e.status === 400)
    }
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE, ceremony })
    const read = async () => JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.deepEqual((await read()).ceremony, ceremony)
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    assert.deepEqual((await read()).ceremony, ceremony, "a later assign without one keeps it")
  } finally { await s.cleanup() }
})

test("a take with no words yet still binds", async () => {
  const s = await bootWithChronicle()
  try {
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal(descriptor.transcription, undefined)
    assert.match(descriptor.audio.sha256, /^[0-9a-f]{64}$/)
  } finally { await s.cleanup() }
})

test("the bundle is durable before the registry hears of it", async () => {
  const s = await bootWithChronicle({
    registryClient: { register: async () => ({ ok: false, error: "ECONNREFUSED 127.0.0.1:8040" }) },
  })
  try {
    const result = await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    assert.equal(result.registered, false)

    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal(descriptor.medicineWheel.status, "pending")
    assert.match(descriptor.medicineWheel.error, /ECONNREFUSED/)
    assert.match(descriptor.audio.sha256, /^[0-9a-f]{64}$/, "the bytes landed regardless")
  } finally { await s.cleanup() }
})

test("an episode_path that escapes the chronicle root is refused", async () => {
  const s = await bootWithChronicle()
  try {
    await assert.rejects(
      () => s.service.assign({ filename: AUDIO, episode_path: "../../../etc" }),
      /escapes the chronicle root/,
    )
  } finally { await s.cleanup() }
})

test("an unknown episode is a 404, not a created folder", async () => {
  const s = await bootWithChronicle()
  try {
    await assert.rejects(
      () => s.service.assign({ filename: AUDIO, episode_path: "2026-01-01-episode-999-nope" }),
      /no such episode/,
    )
    assert.deepEqual(await readdir(s.chronicleRoot), [EPISODE], "no vessel was invented")
  } finally { await s.cleanup() }
})

test("a deployment with no chronicle root says so rather than guessing one", async () => {
  const s = await bootWithChronicle({ config: { chronicleRoot: undefined } })
  try {
    await assert.rejects(
      () => s.service.assign({ filename: AUDIO, episode_path: EPISODE }),
      /cannot bind takes to episodes/,
    )
  } finally { await s.cleanup() }
})

test("assign is advertised in the service description", async () => {
  const s = await bootWithChronicle()
  try {
    assert.equal(s.service.describe().routes.assign, "POST /api/captures/assign")
  } finally { await s.cleanup() }
})

test("every artifact is registered, and the transcripts point at the audio", async () => {
  const s = await bootWithChronicle()
  try {
    await writeFile(path.join(s.takesDir, "260909120000.json"), JSON.stringify({
      filename: AUDIO, timestamp: "2026-09-09T12:00:30.000Z",
      language: "fr", transcription: "bonjour le monde", translation: "hello world",
    }))

    const result = await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    assert.equal(result.registered, true)

    // audio + fr + en + the sidecar
    assert.equal(s.registered.length, 4, "the whole bundle reaches the registry")

    const audio = s.registered.find((r) => r.artifact_role === "audio")
    const transcripts = s.registered.filter((r) => r.artifact_role === "transcript")

    assert.equal(audio.kind, "audio")
    assert.equal(audio.origin, "captured")
    assert.match(audio.sha256, /^[0-9a-f]{64}$/)
    assert.equal(audio.source_artifact, undefined)

    assert.equal(transcripts.length, 2)
    for (const t of transcripts) {
      assert.equal(t.kind, "other", "the wheel has no transcript kind; role carries it")
      assert.equal(t.origin, "derived")
      assert.equal(t.source_artifact, audio.id, "the lineage edge back to the take")
      assert.equal(t.mimetype, "text/plain; charset=utf-8")
      assert.match(t.sha256, /^[0-9a-f]{64}$/)
      assert.ok(t.bytes > 0)
      assert.ok(t.episode_file.startsWith("captures/"))
      assert.match(t.uri, /^miadi-chronicle:/)
    }
    assert.deepEqual(transcripts.map((t) => t.language).sort(), ["en", "fr"])
  } finally { await s.cleanup() }
})

test("the audio is registered before the transcripts that cite it", async () => {
  const s = await bootWithChronicle()
  try {
    await writeFile(path.join(s.takesDir, "260909120000.json"), JSON.stringify({
      filename: AUDIO, timestamp: "x", language: "fr", transcription: "a", translation: "b",
    }))
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    assert.equal(s.registered[0].artifact_role, "audio",
      "ordering is the guarantee — source_artifact needs an id that exists")
  } finally { await s.cleanup() }
})

test("one artifact refused leaves the bundle pending with the reason", async () => {
  let n = 0
  const s = await bootWithChronicle({
    registryClient: {
      register: async (record) => {
        n += 1
        return n === 1
          ? { ok: true, id: `capture:${record.filename}` }
          : { ok: false, error: "413 payload too large" }
      },
    },
  })
  try {
    await writeFile(path.join(s.takesDir, "260909120000.json"), JSON.stringify({
      filename: AUDIO, timestamp: "x", language: "fr", transcription: "a", translation: "b",
    }))
    const result = await s.service.assign({ filename: AUDIO, episode_path: EPISODE })

    assert.equal(result.registered, false)
    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal(descriptor.medicineWheel.status, "pending")
    assert.match(descriptor.medicineWheel.error, /413/)
    assert.equal(descriptor.medicineWheel.records.length, 1, "the one that landed is remembered")
  } finally { await s.cleanup() }
})

test("a bound take carries the duration measured from its file", async () => {
  const probed = []
  const s = await bootWithChronicle({ probeDuration: async (file) => (probed.push(file), 112.556) })
  try {
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal(descriptor.audio.durationSeconds, 112.556)
    assert.deepEqual(probed, [path.join(s.takesDir, AUDIO)], "the take is measured where it lives")
  } finally { await s.cleanup() }
})

test("a take that cannot be measured binds without a duration", async () => {
  const s = await bootWithChronicle({ probeDuration: async () => undefined })
  try {
    await s.service.assign({ filename: AUDIO, episode_path: EPISODE })
    const descriptor = JSON.parse(await readFile(path.join(s.bundleDir, "capture.json"), "utf8"))
    assert.equal("durationSeconds" in descriptor.audio, false)
  } finally { await s.cleanup() }
})
