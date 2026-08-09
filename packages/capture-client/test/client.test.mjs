import test from "node:test"
import assert from "node:assert/strict"
import {
  CaptureApiClient,
  CAPTURE_URL_ENV,
  DEFAULT_REGISTER_ROUTE,
  LEGACY_CAPTURE_URL_ENV,
} from "../dist/index.js"

function stubFetch(answers) {
  const calls = []
  const impl = async (url, init) => {
    calls.push({
      url: String(url),
      method: init?.method,
      headers: init?.headers,
      body: init?.body,
    })
    const answer = answers[calls.length - 1] ?? { ok: true, body: {} }
    return {
      ok: answer.ok !== false,
      status: answer.status ?? 200,
      json: async () => answer.body,
    }
  }
  return { impl, calls }
}

function withoutCaptureEnv(fn) {
  const saved = {
    [CAPTURE_URL_ENV]: process.env[CAPTURE_URL_ENV],
    [LEGACY_CAPTURE_URL_ENV]: process.env[LEGACY_CAPTURE_URL_ENV],
  }
  delete process.env[CAPTURE_URL_ENV]
  delete process.env[LEGACY_CAPTURE_URL_ENV]
  try {
    return fn()
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

test("pixel dialect drives the bare device routes", async () => {
  const { impl, calls } = stubFetch([
    { body: { success: true, filename: "260704152457.m4a" } },
    { body: { isRecording: true, isPaused: false, currentFile: "260704152457.m4a", startTime: 1, segments: 0 } },
    { body: { success: true, filename: "260704152457.m4a", duration: 3 } },
  ])
  const client = new CaptureApiClient({
    baseUrl: "https://recorder.local:8768/",
    dialect: "pixel",
    fetchImpl: impl,
  })
  const started = await client.start()
  assert.equal(started.ok, true)
  const status = await client.status()
  assert.equal(status.state, "recording")
  const stopped = await client.stop()
  assert.equal(stopped.durationSeconds, 3)
  assert.deepEqual(
    calls.map((call) => call.url),
    [
      "https://recorder.local:8768/start",
      "https://recorder.local:8768/status",
      "https://recorder.local:8768/stop",
    ],
  )
  assert.deepEqual(
    calls.map((call) => call.method),
    ["POST", "GET", "POST"],
  )
})

test("canonical dialect drives /api/recordings/*", async () => {
  const { impl, calls } = stubFetch([{ body: { takes: [] } }])
  const client = new CaptureApiClient({
    baseUrl: "http://hub.local:3335",
    dialect: "canonical",
    fetchImpl: impl,
  })
  await client.list()
  assert.equal(calls[0].url, "http://hub.local:3335/api/recordings")
  assert.equal(
    client.audioUrl("260704152457.m4a"),
    "http://hub.local:3335/api/recordings/audio/260704152457.m4a",
  )
})

test("HTTP refusal without JSON still answers in words", async () => {
  const client = new CaptureApiClient({
    baseUrl: "https://recorder.local:8768",
    dialect: "pixel",
    fetchImpl: async (url, init) => ({
      ok: false,
      status: 503,
      json: async () => {
        throw new Error("no body")
      },
    }),
  })
  const result = await client.pause()
  assert.equal(result.ok, false)
  assert.equal(result.error, "HTTP 503")
})

test("no dialect is no client — pixel is a choice, not a default", () => {
  assert.throws(
    () =>
      new CaptureApiClient({
        baseUrl: "https://recorder.local:8768",
        fetchImpl: async () => ({}),
      }),
    /explicit dialect/,
  )
})

test("no baseUrl and no environment is no client", () => {
  withoutCaptureEnv(() => {
    assert.throws(
      () => new CaptureApiClient({ dialect: "pixel", fetchImpl: async () => ({}) }),
      /requires a baseUrl/,
    )
  })
})

test("environment supplies the baseUrl; dialect stays explicit", () => {
  withoutCaptureEnv(() => {
    process.env[CAPTURE_URL_ENV] = "https://from-env.local:9000"
    const client = new CaptureApiClient({ dialect: "pixel", fetchImpl: async () => ({}) })
    assert.equal(client.baseUrl, "https://from-env.local:9000")
    delete process.env[CAPTURE_URL_ENV]

    process.env[LEGACY_CAPTURE_URL_ENV] = "https://legacy-env.local:9001"
    const legacy = new CaptureApiClient({ dialect: "pixel", fetchImpl: async () => ({}) })
    assert.equal(legacy.baseUrl, "https://legacy-env.local:9001")
  })
})

test("register POSTs one capture record to the default route, verbatim", async () => {
  const { impl, calls } = stubFetch([
    { body: { ok: true, id: "artifact:audio:260704152457.m4a" } },
  ])
  const client = new CaptureApiClient({
    baseUrl: "http://hub.local:3335",
    dialect: "canonical",
    fetchImpl: impl,
  })
  const record = {
    filename: "260704152457.m4a",
    kind: "audio",
    origin: "captured",
    uri: "file:///sdcard/Recordings/260704152457.m4a",
    device: "larix",
    started_at: "2026-07-04T19:24:57.000Z",
    duration_seconds: 42,
  }
  const result = await client.register(record)
  assert.equal(result.ok, true)
  assert.equal(result.id, "artifact:audio:260704152457.m4a")
  assert.equal(calls[0].url, `http://hub.local:3335${DEFAULT_REGISTER_ROUTE}`)
  assert.equal(calls[0].method, "POST")
  assert.equal(calls[0].headers["content-type"], "application/json")
  assert.deepEqual(JSON.parse(calls[0].body), record)
})

test("register honors the id law: the original id travels when assigning later", async () => {
  const { impl, calls } = stubFetch([
    { body: { success: true, id: "artifact:audio:larix:2026-07-04T19:24:57.000Z" } },
  ])
  const client = new CaptureApiClient({
    baseUrl: "http://hub.local:3335",
    dialect: "canonical",
    fetchImpl: impl,
  })
  const result = await client.register({
    id: "artifact:audio:larix:2026-07-04T19:24:57.000Z",
    filename: "260704152457.m4a",
    kind: "audio",
    origin: "captured",
    uri: "file:///sdcard/Recordings/260704152457.m4a",
    device: "larix",
    started_at: "2026-07-04T19:24:57.000Z",
    duration_seconds: 42,
    episode_path: "2026-07-10-episode-122-chronicle-runtime",
    composition: "ep122-chronicle-runtime",
  })
  assert.equal(result.ok, true)
  const sent = JSON.parse(calls[0].body)
  assert.equal(sent.id, "artifact:audio:larix:2026-07-04T19:24:57.000Z")
  assert.equal(sent.episode_path, "2026-07-10-episode-122-chronicle-runtime")
  assert.equal(sent.composition, "ep122-chronicle-runtime")
})

test("register route is configurable — the service-side rename lands separately", async () => {
  const { impl, calls } = stubFetch([{ body: { ok: true } }])
  const client = new CaptureApiClient({
    baseUrl: "http://hub.local:3335",
    dialect: "canonical",
    registerRoute: "/api/recordings/register",
    fetchImpl: impl,
  })
  await client.register({
    filename: "260704152457.m4a",
    kind: "audio",
    origin: "captured",
    uri: "file:///sdcard/Recordings/260704152457.m4a",
    device: "larix",
    started_at: "2026-07-04T19:24:57.000Z",
    duration_seconds: 42,
  })
  assert.equal(calls[0].url, "http://hub.local:3335/api/recordings/register")
  assert.equal(client.describe().registerRoute, "/api/recordings/register")
})

test("register keeps the registry's refusal words", async () => {
  const { impl } = stubFetch([
    { ok: false, status: 409, body: { ok: false, error: "id already registered" } },
  ])
  const client = new CaptureApiClient({
    baseUrl: "http://hub.local:3335",
    dialect: "canonical",
    fetchImpl: impl,
  })
  const result = await client.register({
    filename: "260704152457.m4a",
    kind: "audio",
    origin: "captured",
    uri: "file:///sdcard/Recordings/260704152457.m4a",
    device: "larix",
    started_at: "2026-07-04T19:24:57.000Z",
    duration_seconds: 42,
  })
  assert.equal(result.ok, false)
  assert.equal(result.error, "id already registered")
})
