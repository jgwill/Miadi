import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile, access } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  CaptureService,
  ConcatSegmentJoiner,
  FileImportDriver,
  GroqTranscriber,
  resolveConfig,
} from "../dist/index.js"

/** Boot a service on an ephemeral port with a stub registry and transcriber. */
async function bootService(overrides = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-service-e2e-"))
  const takesDir = path.join(dir, "inbox")
  const registered = []
  const registryClient = overrides.registryClient ?? {
    register: async (record) => {
      registered.push(record)
      return { ok: true, id: `capture:${record.filename}` }
    },
  }
  const transcriber =
    "transcriber" in overrides
      ? overrides.transcriber
      : {
          name: "stub",
          transcribe: async (filepath, filename, options = {}) => ({
            transcription: "bonjour le monde",
            translation: "hello world",
            model: "whisper-large-v3",
            language: options.language ?? "fr",
          }),
        }
  const config = resolveConfig(
    {},
    {
      takesDir,
      device: "gaia-test",
      publicBaseUrl: "http://gaia-test:8770",
      ...overrides.config,
    },
  )
  const service = new CaptureService({
    config,
    driver: overrides.driver ?? new FileImportDriver(),
    joiner: overrides.joiner ?? new ConcatSegmentJoiner(),
    transcriber,
    registryClient,
  })
  const server = service.createServer()
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  return {
    dir,
    takesDir,
    registered,
    service,
    server,
    base,
    async close() {
      await new Promise((resolve) => server.close(resolve))
      await rm(dir, { recursive: true, force: true })
    },
  }
}

async function post(base, route, body) {
  const response = await fetch(`${base}${route}`, {
    method: "POST",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return { status: response.status, body: await response.json() }
}

async function get(base, route, headers = {}) {
  const response = await fetch(`${base}${route}`, { headers })
  return response
}

test("the gaia full cycle: import → status → stop → registered → listed → played → transcribed", async () => {
  const world = await bootService()
  try {
    const source = path.join(world.dir, "field-recording.wav")
    await writeFile(source, "0123456789")

    // The root describes the service.
    const describe = await (await get(world.base, "/")).json()
    assert.equal(describe.service, "@miadi/capture-service")
    assert.equal(describe.routes.stop, "POST /api/captures/stop")

    // Idle before anything happens.
    const idle = await (await get(world.base, "/api/captures/status")).json()
    assert.equal(idle.state, "idle")
    assert.equal(idle.driver, "file-import")
    assert.equal(idle.pendingRegistrations, 0)

    // Start — belonging half-declared here, frozen into context (Songbird).
    const started = await post(world.base, "/api/captures/start", {
      import_path: source,
      composition: "song-bird",
    })
    assert.equal(started.status, 200)
    assert.equal(started.body.success, true)
    assert.match(started.body.filename, /^\d{12}\.wav$/) // source keeps its kind
    assert.equal(started.body.context.composition, "song-bird")

    const recording = await (await get(world.base, "/api/captures/status")).json()
    assert.equal(recording.state, "recording")
    assert.equal(recording.filename, started.body.filename)

    // Stop — the other belonging declared here. Both travel: the 0/1/2 algebra.
    const stopped = await post(world.base, "/api/captures/stop", {
      episode_path: "episodes/2026-08-09-episode-318",
    })
    assert.equal(stopped.status, 200)
    assert.equal(stopped.body.success, true)
    assert.equal(stopped.body.filename, started.body.filename)
    assert.deepEqual(stopped.body.belonging, {
      episode_path: "episodes/2026-08-09-episode-318",
      composition: "song-bird",
    })
    assert.equal(stopped.body.registration.registered, true)
    assert.equal(stopped.body.registration.id, `capture:${started.body.filename}`)

    // One record, one registry — with the spec §4 fields.
    assert.equal(world.registered.length, 1)
    const record = world.registered[0]
    assert.equal(record.filename, started.body.filename)
    assert.equal(record.kind, "audio")
    assert.equal(record.origin, "captured")
    assert.equal(record.device, "gaia-test")
    assert.equal(record.episode_path, "episodes/2026-08-09-episode-318")
    assert.equal(record.composition, "song-bird")
    assert.equal(
      record.uri,
      `http://gaia-test:8770/api/captures/audio/${encodeURIComponent(record.filename)}`,
    )

    // Durable on disk: bytes and the provenance sidecar.
    const takePath = path.join(world.takesDir, record.filename)
    assert.equal(await readFile(takePath, "utf8"), "0123456789")
    await access(`${takePath}.take.json`)

    // Listed, with provenance, no transcription yet.
    const listed = await (await get(world.base, "/api/captures")).json()
    assert.equal(listed.takes.length, 1)
    assert.equal(listed.takes[0].hasProvenance, true)
    assert.equal(listed.takes[0].hasTranscription, false)

    // Played back whole…
    const whole = await get(world.base, `/api/captures/audio/${record.filename}`)
    assert.equal(whole.status, 200)
    assert.equal(whole.headers.get("accept-ranges"), "bytes")
    assert.equal(await whole.text(), "0123456789")

    // …and ranged, for a seeking player.
    const ranged = await get(world.base, `/api/captures/audio/${record.filename}`, {
      range: "bytes=2-5",
    })
    assert.equal(ranged.status, 206)
    assert.equal(ranged.headers.get("content-range"), "bytes 2-5/10")
    assert.equal(await ranged.text(), "2345")

    const suffix = await get(world.base, `/api/captures/audio/${record.filename}`, {
      range: "bytes=-3",
    })
    assert.equal(suffix.status, 206)
    assert.equal(await suffix.text(), "789")

    const beyond = await get(world.base, `/api/captures/audio/${record.filename}`, {
      range: "bytes=99-",
    })
    assert.equal(beyond.status, 416)

    // Transcribed — sidecar written beside the take, ancestor keys kept.
    const transcribed = await post(world.base, "/api/captures/transcribe", {
      filename: record.filename,
    })
    assert.equal(transcribed.status, 200)
    assert.equal(transcribed.body.cached, false)
    assert.equal(transcribed.body.transcription.french, "bonjour le monde")
    assert.equal(transcribed.body.transcription.english, "hello world")
    const stem = record.filename.replace(/\.[^.]+$/, ".json")
    const sidecar = JSON.parse(await readFile(path.join(world.takesDir, stem), "utf8"))
    assert.equal(sidecar.transcription, "bonjour le monde")

    // The cache answers the second ask — the same take is never sent twice.
    const again = await post(world.base, "/api/captures/transcribe", {
      filename: record.filename,
    })
    assert.equal(again.body.cached, true)

    const relisted = await (await get(world.base, "/api/captures")).json()
    assert.equal(relisted.takes[0].hasTranscription, true)
  } finally {
    await world.close()
  }
})

test("pause and resume through HTTP: segments join, one whole take lands", async () => {
  const world = await bootService()
  try {
    const source = path.join(world.dir, "segment-source.wav")
    await writeFile(source, "AB")
    await post(world.base, "/api/captures/start", { import_path: source })
    const paused = await post(world.base, "/api/captures/pause")
    assert.equal(paused.body.segments, 1)
    const resumed = await post(world.base, "/api/captures/resume")
    assert.equal(resumed.body.segment, 2)
    const stopped = await post(world.base, "/api/captures/stop", {})
    assert.equal(stopped.body.success, true)
    assert.equal(stopped.body.segments, 2)
    // Two copies of the source, concatenated in order.
    const bytes = await readFile(
      path.join(world.takesDir, stopped.body.filename),
      "utf8",
    )
    assert.equal(bytes, "ABAB")
    // No belonging was ever declared: the take registers as an inbox resident.
    assert.deepEqual(stopped.body.belonging, {})
    assert.equal("episode_path" in world.registered[0], false)
  } finally {
    await world.close()
  }
})

test("registration failure never loses the take: queued, then flushed", async () => {
  let wheelUp = false
  const delivered = []
  const world = await bootService({
    registryClient: {
      register: async (record) => {
        if (!wheelUp) throw new Error("ECONNREFUSED 127.0.0.1:8040")
        delivered.push(record)
        return { ok: true, id: `capture:${record.filename}` }
      },
    },
  })
  try {
    const source = path.join(world.dir, "s.wav")
    await writeFile(source, "bytes")
    await post(world.base, "/api/captures/start", { import_path: source })
    const stopped = await post(world.base, "/api/captures/stop", {})

    // The stop answers honestly — and the take is already durable.
    assert.equal(stopped.body.success, true)
    assert.equal(stopped.body.registration.registered, false)
    assert.equal(stopped.body.registration.queued, true)
    assert.match(stopped.body.registration.error, /ECONNREFUSED/)
    assert.equal(stopped.body.registration.pending, 1)
    const takePath = path.join(world.takesDir, stopped.body.filename)
    await access(takePath)
    await access(`${takePath}.take.json`)

    const status = await (await get(world.base, "/api/captures/status")).json()
    assert.equal(status.pendingRegistrations, 1)

    // The wheel comes back; the queue delivers; nothing was lost.
    wheelUp = true
    const flushed = await world.service.flushPending()
    assert.deepEqual(flushed, { delivered: 1, remaining: 0 })
    assert.equal(delivered[0].filename, stopped.body.filename)
  } finally {
    await world.close()
  }
})

test("refusals speak plainly and with the right status", async () => {
  const world = await bootService()
  try {
    const source = path.join(world.dir, "s.wav")
    await writeFile(source, "x")

    // stop with nothing in flight
    assert.equal((await post(world.base, "/api/captures/stop", {})).status, 409)
    // resume with nothing paused
    assert.equal((await post(world.base, "/api/captures/resume")).status, 409)
    // a second start while recording
    await post(world.base, "/api/captures/start", { import_path: source })
    const double = await post(world.base, "/api/captures/start", { import_path: source })
    assert.equal(double.status, 409)
    assert.match(double.body.error, /Already capturing/)
    await post(world.base, "/api/captures/stop", {})

    // the file-import driver needs a source
    const sourceless = await bootService()
    try {
      const refused = await post(sourceless.base, "/api/captures/start", {})
      assert.equal(refused.status, 400)
      assert.match(refused.body.error, /import_path/)
    } finally {
      await sourceless.close()
    }

    // transcribe without a filename; of a take that is not there
    assert.equal(
      (await post(world.base, "/api/captures/transcribe", {})).status,
      400,
    )
    assert.equal(
      (await post(world.base, "/api/captures/transcribe", { filename: "nope.m4a" }))
        .status,
      404,
    )

    // the traversal gate holds on playback
    const traversal = await get(
      world.base,
      `/api/captures/audio/${encodeURIComponent("../secrets.txt")}`,
    )
    assert.equal(traversal.status, 400)
    // and unknown takes are a plain 404
    assert.equal((await get(world.base, "/api/captures/audio/absent.m4a")).status, 404)

    // unknown routes answer 404 with words, not silence
    const lost = await get(world.base, "/api/recordings/status")
    assert.equal(lost.status, 404)
  } finally {
    await world.close()
  }
})

test("no GROQ key → transcribe refuses 503 with a plain message; take untouched", async () => {
  const world = await bootService({
    transcriber: new GroqTranscriber({ keyProvider: async () => null }),
  })
  try {
    const source = path.join(world.dir, "s.wav")
    await writeFile(source, "x")
    await post(world.base, "/api/captures/start", { import_path: source })
    const stopped = await post(world.base, "/api/captures/stop", {})
    const refused = await post(world.base, "/api/captures/transcribe", {
      filename: stopped.body.filename,
    })
    assert.equal(refused.status, 503)
    assert.match(refused.body.error, /GROQ_API_KEY/)
    // The take is untouched and no sidecar appeared.
    const stem = stopped.body.filename.replace(/\.[^.]+$/, ".json")
    await assert.rejects(() => access(path.join(world.takesDir, stem)))
  } finally {
    await world.close()
  }
})
