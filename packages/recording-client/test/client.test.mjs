import test from "node:test"
import assert from "node:assert/strict"
import { RecordingApiClient, DEFAULT_RECORDER_URL } from "../dist/index.js"

function stubFetch(answers) {
  const calls = []
  const impl = async (url, init) => {
    calls.push({ url: String(url), method: init?.method })
    const answer = answers[calls.length - 1] ?? { ok: true, body: {} }
    return {
      ok: answer.ok !== false,
      status: answer.status ?? 200,
      json: async () => answer.body,
    }
  }
  return { impl, calls }
}

test("pixel dialect drives the bare device routes", async () => {
  const { impl, calls } = stubFetch([
    { body: { success: true, filename: "260704152457.m4a" } },
    { body: { isRecording: true, isPaused: false, currentFile: "260704152457.m4a", startTime: 1, segments: 0 } },
    { body: { success: true, filename: "260704152457.m4a", duration: 3 } },
  ])
  const client = new RecordingApiClient({
    baseUrl: "https://recorder.local:8768/",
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
  const client = new RecordingApiClient({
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
  const client = new RecordingApiClient({
    baseUrl: "https://recorder.local:8768",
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

test("defaults: pixel dialect, local recorder URL", () => {
  const client = new RecordingApiClient({ fetchImpl: async () => ({}) })
  assert.equal(client.dialect, "pixel")
  assert.equal(client.baseUrl, process.env.MIADI_RECORDER_URL || DEFAULT_RECORDER_URL)
})
