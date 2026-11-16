import assert from "node:assert/strict"
import test from "node:test"
import { createMediaGenerationService, promptVersion } from "../dist/index.js"

const prompt = promptVersion({ prompt_id: "ep44-seg3-A", version: 1, text: "She writes one step.", written_by: "Guillaume", written_at: "2026-11-16T14:00:00Z" })

function fakeProvider(overrides = {}) {
  const calls = []
  const provider = {
    name: "fake",
    keyNames: () => ["MIADI_FAKE_API_KEY"],
    configured: () => true,
    capabilities: () => ({
      provider: "fake",
      kinds: [
        { kind: "video", models: ["v1"], completion: ["webhook", "polling"], sources: [] },
        { kind: "music", models: ["m1"], completion: ["synchronous"], sources: [] },
      ],
      unavailable: [{ feature: "avatar-video", kind: "video", reason: "no API access", source: { url: "https://docs.example/avatars", read_at: "2026-11-16" } }],
    }),
    async submit(submission) {
      calls.push(["submit", submission])
      if (submission.media_kind === "music") {
        return {
          accepted: true,
          state: "succeeded",
          observation: {
            state: "succeeded",
            via: "synchronous",
            observed_at: "2026-11-16T15:00:05Z",
            result: { media_kind: "music", mime_type: "audio/mpeg", content: { kind: "bytes", bytes: new Uint8Array([1, 2, 3]) } },
          },
        }
      }
      return { accepted: true, provider_job_id: "p-1", state: "queued", provider_metadata: { status: "pending" } }
    },
    async status({ provider_job_id }) {
      calls.push(["status", provider_job_id])
      return { provider_job_id, state: "running", via: "polling", observed_at: "2026-11-16T15:01:00Z" }
    },
    async verifyWebhook({ headers }) {
      return headers["x-sig"] === "good" ? { verified: true, event: JSON.parse(headers.body) } : { verified: false, reason: "mismatch" }
    },
    observationFromWebhook(event) {
      if (event.type !== "done") return null
      return {
        provider_job_id: event.id,
        state: "succeeded",
        via: "webhook",
        observed_at: "2026-11-16T15:03:00Z",
        result: { media_kind: "video", mime_type: "video/mp4", content: { kind: "url", url: "https://cdn.example/x" } },
      }
    },
    ...overrides,
  }
  return { provider, calls }
}

const video = { media_kind: "video", prompt, model: "v1", parameters: { duration_secs: 8 }, submitted_by: "Guillaume" }

test("submit sends the prompt's exact text, keeps the provider's job id in a field, and returns a queued job", async () => {
  const { provider, calls } = fakeProvider()
  const service = createMediaGenerationService(provider)
  const out = await service.submit({ ...video, completion: "webhook" }, { now: new Date("2026-11-16T15:00:00Z"), job_id: "job-1" })
  assert.equal(out.ok, true)
  assert.equal(out.job.state, "queued")
  assert.equal(out.job.provider, "fake")
  assert.equal(out.job.provider_job_id, "p-1")
  assert.equal(out.job.reference, "miadi-media:job/job-1")
  const [, submission] = calls[0]
  assert.equal(submission.text, prompt.text)
  assert.equal(submission.completion, "webhook")
  assert.deepEqual(submission.parameters, { duration_secs: 8 })
})

test("a synchronous provider ends the job in the submit response, with a take due", async () => {
  const { provider } = fakeProvider()
  const out = await createMediaGenerationService(provider).submit({ media_kind: "music", prompt, model: "m1", submitted_by: "Guillaume" })
  assert.equal(out.job.state, "succeeded")
  assert.equal(out.job.completion_via, "synchronous")
  assert.equal(out.outcome.take_due, true)
  assert.equal(out.outcome.result.mime_type, "audio/mpeg")
})

test("a request for an unavailable feature, or to an unconfigured provider, never leaves the host", async () => {
  const { provider, calls } = fakeProvider()
  const refused = await createMediaGenerationService(provider).submit({ ...video, feature: "avatar-video" })
  assert.equal(refused.ok, false)
  assert.equal(refused.problem.reason, "unavailable")
  assert.equal(refused.problem.source.url, "https://docs.example/avatars")

  const off = await createMediaGenerationService(fakeProvider({ configured: () => false }).provider).submit(video)
  assert.equal(off.ok, false)
  assert.equal(off.problem.reason, "not-configured")
  assert.match(off.problem.message, /MIADI_FAKE_API_KEY/)
  assert.equal(calls.length, 0)
})

test("a provider's refusal is kept as a failed job, so the attempt stays on record", async () => {
  const { provider } = fakeProvider({ submit: async () => ({ accepted: false, reason: "bad_prompt", message: "copyrighted material", status: 422, provider_metadata: { http_status: 422 } }) })
  const out = await createMediaGenerationService(provider).submit({ media_kind: "music", prompt, model: "m1", submitted_by: "G" })
  assert.equal(out.ok, true)
  assert.equal(out.job.state, "failed")
  assert.deepEqual(out.job.failure, { reason: "bad_prompt", message: "copyrighted material" })
})

test("poll applies the provider's status, and does not call for a job that already ended", async () => {
  const { provider, calls } = fakeProvider()
  const service = createMediaGenerationService(provider)
  const { job } = await service.submit(video)
  const polled = await service.poll(job)
  assert.equal(polled.job.state, "running")
  const ended = { ...polled.job, state: "failed" }
  const again = await service.poll(ended)
  assert.equal(again.applied, false)
  assert.equal(calls.filter(([c]) => c === "status").length, 1)
  await assert.rejects(() => service.poll({ ...job, media_kind: "music", provider_job_id: "x" }), /polling/)
})

test("receiveWebhook applies only a verified event, and a repeated delivery is a duplicate", async () => {
  const { provider } = fakeProvider()
  const service = createMediaGenerationService(provider)
  const { job } = await service.submit(video)
  const store = new Map([[job.provider_job_id, job]])
  const find = (id) => store.get(id)
  const body = JSON.stringify({ type: "done", id: "p-1" })

  const bad = await service.receiveWebhook({ rawBody: body, headers: { "x-sig": "bad", body } }, find)
  assert.deepEqual(bad, { verified: false, reason: "mismatch" })

  const first = await service.receiveWebhook({ rawBody: body, headers: { "x-sig": "good", body } }, find)
  assert.equal(first.outcome.take_due, true)
  store.set(job.provider_job_id, first.outcome.job)
  const second = await service.receiveWebhook({ rawBody: body, headers: { "x-sig": "good", body } }, find)
  assert.equal(second.outcome.duplicate, true)
  assert.equal(second.outcome.take_due, false)

  const other = JSON.stringify({ type: "something-else" })
  assert.deepEqual(await service.receiveWebhook({ rawBody: other, headers: { "x-sig": "good", body: other } }, find), { verified: true, ignored: true })
  const stranger = JSON.stringify({ type: "done", id: "p-404" })
  assert.deepEqual(await service.receiveWebhook({ rawBody: stranger, headers: { "x-sig": "good", body: stranger } }, find), { verified: true, unknown_job: "p-404" })
})
