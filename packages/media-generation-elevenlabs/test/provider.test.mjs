// No call here reaches ElevenLabs: every response comes from a mocked fetch.
// The fixtures are the examples printed in ElevenLabs' documentation, read 2026-11-16:
//   flows-create-pending.json, flows-get-completed-image.json   Image & Video quickstart
//   flows-get-failed-moderated.json                              Image & Video quickstart, "Handling failures"
//   flows-get-generating.json                                    Get Video Generation, MediaGenerationInProgressResponse
//   flows-webhook-completed.json, flows-webhook-failed.json      Image & Video webhooks, "Webhook payload"
//   music-error-bad-prompt.json                                  Music quickstart, "Copyrighted material" (the error body it reads)
//   validation-error-422.json                                    the ValidationError shape every endpoint documents (values ours)
// The signature vector was computed with `openssl dgst -sha256 -hmac`, independently of this package.

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { createMediaGenerationService, promptVersion } from "@miadi/media-generation"
import {
  ELEVENLABS_API_KEY_ENV,
  ELEVENLABS_DOCS,
  ELEVENLABS_VIDEO_MODELS,
  ElevenLabsMediaProvider,
  observationFromGeneration,
  verifyElevenLabsSignature,
} from "../dist/index.js"

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8").trimEnd()
const json = (name) => JSON.parse(fixture(name))

const KEY = "sk_test_not_a_real_key"
const SECRET = "whsec_test_secret"
const env = { [ELEVENLABS_API_KEY_ENV]: KEY, MIADI_ELEVENLABS_WEBHOOK_SECRET: SECRET }

function mockFetch(respond) {
  const calls = []
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers, body: init.body === undefined ? undefined : JSON.parse(init.body) })
    return respond(String(url), init)
  }
  return { fetch, calls }
}

const prompt = promptVersion({
  prompt_id: "ep44-seg3-A",
  version: 2,
  revision_of: 1,
  segment_id: "3",
  does: "She writes one step on the board.",
  why: "A step is words that commit.",
  says_as_prompted: "The words she says.",
  text: 'She writes one step on the board and says: "The words she says."',
  written_by: "Guillaume",
  written_at: "2026-11-16T14:00:00Z",
})

test("the key is read from MIADI_ELEVENLABS_API_KEY only", () => {
  assert.equal(new ElevenLabsMediaProvider({ env }).configured(), true)
  assert.equal(new ElevenLabsMediaProvider({ env: { ELEVENLABS_API_KEY: KEY } }).configured(), false, "the vendor's own name is not read")
  assert.equal(new ElevenLabsMediaProvider({ env: { [ELEVENLABS_API_KEY_ENV]: "  " } }).configured(), false)
  assert.deepEqual(new ElevenLabsMediaProvider({ env }).keyNames(), ["MIADI_ELEVENLABS_API_KEY", "MIADI_ELEVENLABS_WEBHOOK_SECRET"])
})

test("capabilities declare video and image by webhook or polling, music in the response, and avatar video unavailable with its source", () => {
  const caps = new ElevenLabsMediaProvider({ env }).capabilities()
  assert.equal(caps.provider, "elevenlabs")
  const byKind = Object.fromEntries(caps.kinds.map((k) => [k.kind, k]))
  assert.deepEqual(byKind.video.completion, ["webhook", "polling"])
  assert.deepEqual(byKind.image.completion, ["webhook", "polling"])
  assert.deepEqual(byKind.music.completion, ["synchronous"])
  assert.ok(byKind.video.models.includes("veo-3.1-generate-001"))
  assert.ok(byKind.video.models.includes("creatify-aurora"))
  assert.deepEqual(byKind.music.models, ["music_v1", "music_v2", "music_v2_5"])
  for (const k of caps.kinds) for (const s of k.sources) assert.match(s.url, /^https:\/\/elevenlabs\.io\/docs\//)
  assert.deepEqual(caps.unavailable, [
    {
      feature: "avatar-video",
      kind: "video",
      reason: 'ElevenLabs Avatars, key facts: "API access: Not available at launch; planned for future release"',
      source: { url: "https://elevenlabs.io/docs/overview/capabilities/image-video/avatars", read_at: "2026-11-16" },
    },
  ])
})

test("a video request is the documented POST /v1/flows/video, with the key in xi-api-key and the webhook target when asked", async () => {
  const { fetch, calls } = mockFetch(() => new Response(fixture("flows-create-pending.json"), { status: 200, headers: { "content-type": "application/json" } }))
  const service = createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch }))
  const out = await service.submit(
    { media_kind: "video", prompt, model: "veo-3.1-generate-001", parameters: { duration_secs: 8, aspect_ratio: "16:9", resolution: "1080p" }, completion: "webhook", submitted_by: "Guillaume" },
    { job_id: "job-veo", now: new Date("2026-11-16T15:00:00Z") },
  )
  assert.equal(calls.length, 1)
  const [call] = calls
  assert.equal(call.url, "https://api.elevenlabs.io/v1/flows/video")
  assert.equal(call.method, "POST")
  assert.equal(call.headers["xi-api-key"], KEY)
  assert.deepEqual(call.body, {
    model_id: "veo-3.1-generate-001",
    prompt: prompt.text,
    duration_secs: 8,
    aspect_ratio: "16:9",
    resolution: "1080p",
    webhook: { type: "all" },
  })
  assert.equal(out.ok, true)
  assert.equal(out.job.state, "queued")
  assert.equal(out.job.provider, "elevenlabs")
  assert.equal(out.job.provider_job_id, "JWr5N6X9ZTqf8jD2LmQb")
  assert.equal(out.job.reference, "miadi-media:job/job-veo")
  assert.ok(!JSON.stringify(out.job).includes(KEY), "the key never enters the job")
})

test("polling sends no webhook field, and named webhook ids are sent as documented", async () => {
  const { fetch, calls } = mockFetch(() => new Response(fixture("flows-create-pending.json"), { status: 200 }))
  const polling = new ElevenLabsMediaProvider({ env, fetch })
  await createMediaGenerationService(polling).submit({ media_kind: "image", prompt, model: "gpt-image-2", completion: "polling", submitted_by: "G" })
  assert.equal(calls[0].url, "https://api.elevenlabs.io/v1/flows/image")
  assert.equal("webhook" in calls[0].body, false)

  const named = new ElevenLabsMediaProvider({ env, fetch, webhookTarget: { type: "ids", ids: ["Q8mVr2LpXcT4nB6yJdKw"] }, baseUrl: "https://api.eu.residency.elevenlabs.io/" })
  await createMediaGenerationService(named).submit({ media_kind: "video", prompt, model: "bytedance-seedance-v2", completion: "webhook", submitted_by: "G" })
  assert.equal(calls[1].url, "https://api.eu.residency.elevenlabs.io/v1/flows/video")
  assert.deepEqual(calls[1].body.webhook, { type: "ids", ids: ["Q8mVr2LpXcT4nB6yJdKw"] })
})

test("a parameter the model does not document is refused before any call, and creatify-aurora sends no prompt", async () => {
  const { fetch, calls } = mockFetch(() => new Response(fixture("flows-create-pending.json"), { status: 200 }))
  const service = createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch }))
  const refused = await service.submit({ media_kind: "video", prompt, model: "bytedance-seedance-v2.5", parameters: { seed: 7 }, submitted_by: "G" })
  assert.equal(refused.job.state, "failed")
  assert.equal(refused.job.failure.reason, "undocumented-parameter")
  const missing = await service.submit({ media_kind: "video", prompt, model: "creatify-aurora", parameters: { image: { type: "asset", asset_id: "a1" } }, submitted_by: "G" })
  assert.equal(missing.job.failure.reason, "invalid-parameters")
  assert.match(missing.job.failure.message, /audio/)
  assert.equal(calls.length, 0)

  const aurora = await service.submit({
    media_kind: "video",
    prompt,
    model: "creatify-aurora",
    parameters: { image: { type: "asset", asset_id: "a1" }, audio: { type: "generation", generation_id: "g1" } },
    submitted_by: "G",
  })
  assert.equal(aurora.job.state, "queued")
  assert.equal("prompt" in calls[0].body, false)
  assert.equal(aurora.job.provider_metadata.prompt_sent, false)
  assert.deepEqual(Object.keys(ELEVENLABS_VIDEO_MODELS).sort(), [
    "bytedance-seedance-v2",
    "bytedance-seedance-v2-fast",
    "bytedance-seedance-v2-mini",
    "bytedance-seedance-v2.5",
    "creatify-aurora",
    "veo-3.1-fast-generate-001",
    "veo-3.1-generate-001",
  ])
})

test("an avatar video request is refused with the docs URL and never reaches ElevenLabs", async () => {
  const { fetch, calls } = mockFetch(() => assert.fail("no call"))
  const out = await createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch })).submit({ media_kind: "video", prompt, model: "veo-3.1-generate-001", feature: "avatar-video", submitted_by: "G" })
  assert.equal(out.ok, false)
  assert.equal(out.problem.reason, "unavailable")
  assert.equal(out.problem.source.url, ELEVENLABS_DOCS.avatars)
  assert.equal(calls.length, 0)
})

test("a refusal from ElevenLabs is a failed job carrying its detail", async () => {
  const { fetch } = mockFetch(() => new Response(fixture("validation-error-422.json"), { status: 422 }))
  const out = await createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch })).submit({ media_kind: "video", prompt, model: "veo-3.1-generate-001", submitted_by: "G" })
  assert.equal(out.job.state, "failed")
  assert.equal(out.job.failure.reason, "http_422")
  assert.match(out.job.failure.message, /Field required/)
  assert.equal(out.job.provider_metadata.http_status, 422)
})

test("music is POST /v1/music: the audio is the response, so the job ends at once with a take due", async () => {
  const audio = new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0])
  const { fetch, calls } = mockFetch(() => new Response(audio, { status: 200, headers: { "content-type": "audio/mpeg" } }))
  const service = createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch }))
  const music = promptVersion({ prompt_id: "ep44-M1", version: 1, text: "A slow piano cue under a chalkboard scene, hopeful, 30 seconds.", written_by: "Guillaume", written_at: "2026-11-16T14:00:00Z" })
  const out = await service.submit({ media_kind: "music", prompt: music, model: "music_v2_5", parameters: { music_length_ms: 30000, force_instrumental: true, output_format: "mp3_48000_192" }, submitted_by: "Guillaume" })
  assert.equal(calls[0].url, "https://api.elevenlabs.io/v1/music?output_format=mp3_48000_192")
  assert.equal(calls[0].headers["xi-api-key"], KEY)
  assert.deepEqual(calls[0].body, { model_id: "music_v2_5", prompt: music.text, music_length_ms: 30000, force_instrumental: true })
  assert.equal(out.job.state, "succeeded")
  assert.equal(out.job.completion_via, "synchronous")
  assert.equal(out.outcome.take_due, true)
  assert.equal(out.outcome.result.mime_type, "audio/mpeg")
  assert.deepEqual([...out.outcome.result.content.bytes], [...audio])
})

test("music refuses what its reference says cannot be combined, before any call", async () => {
  const { fetch, calls } = mockFetch(() => assert.fail("no call"))
  const service = createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch }))
  const p = promptVersion({ prompt_id: "m", version: 1, text: "x", written_by: "G", written_at: "2026-11-16T14:00:00Z" })
  const withSeed = await service.submit({ media_kind: "music", prompt: p, model: "music_v1", parameters: { seed: 3 }, submitted_by: "G" })
  assert.match(withSeed.job.failure.message, /seed cannot be sent with a prompt/)
  const planAndLength = await service.submit({ media_kind: "music", prompt: p, model: "music_v2", parameters: { composition_plan: { chunks: [] }, music_length_ms: 10000 }, submitted_by: "G" })
  assert.match(planAndLength.job.failure.message, /music_length_ms cannot be sent with composition_plan/)
  const unknown = await service.submit({ media_kind: "music", prompt: p, model: "music_v1", parameters: { tempo: 90 }, submitted_by: "G" })
  assert.equal(unknown.job.failure.reason, "undocumented-parameter")
  assert.equal(calls.length, 0)
})

test("a bad_prompt refusal keeps ElevenLabs' prompt suggestion in the job's metadata", async () => {
  const { fetch } = mockFetch(() => new Response(fixture("music-error-bad-prompt.json"), { status: 400 }))
  const p = promptVersion({ prompt_id: "m", version: 1, text: "A song that sounds like a famous band", written_by: "G", written_at: "2026-11-16T14:00:00Z" })
  const out = await createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch })).submit({ media_kind: "music", prompt: p, model: "music_v2_5", submitted_by: "G" })
  assert.equal(out.job.state, "failed")
  assert.equal(out.job.failure.reason, "bad_prompt")
  assert.match(out.job.provider_metadata.detail.data.prompt_suggestion, /^An epic rock ballad/)
})

test("polling reads GET /v1/flows/{kind}/{id} and maps the four statuses; the signed URL stays out of the metadata", async () => {
  const answers = ["flows-get-generating.json", "flows-get-completed-image.json"]
  const { fetch, calls } = mockFetch(() => new Response(fixture(answers.shift()), { status: 200 }))
  const provider = new ElevenLabsMediaProvider({ env, fetch })
  const service = createMediaGenerationService(provider)
  const job = { ...(await createMediaGenerationService(new ElevenLabsMediaProvider({ env, fetch: async () => new Response(fixture("flows-create-pending.json")) })).submit({ media_kind: "image", prompt, model: "gpt-image-2", submitted_by: "G" })).job }

  const running = await service.poll(job)
  assert.equal(calls[0].url, "https://api.elevenlabs.io/v1/flows/image/JWr5N6X9ZTqf8jD2LmQb")
  assert.equal(calls[0].method, "GET")
  assert.equal(calls[0].headers["xi-api-key"], KEY)
  assert.equal(running.job.state, "running")

  const done = await service.poll(running.job)
  assert.equal(done.job.state, "succeeded")
  assert.equal(done.take_due, true)
  assert.deepEqual(done.result.content, { kind: "url", url: "https://storage.googleapis.com/generations/JWr5N6X9ZTqf8jD2LmQb" })
  assert.equal(done.result.mime_type, "image/png")
  assert.ok(!JSON.stringify(done.job).includes("storage.googleapis.com"))

  const failed = observationFromGeneration(json("flows-get-failed-moderated.json"), "video", "polling", "2026-11-16T15:05:00Z")
  assert.equal(failed.state, "failed")
  assert.deepEqual(failed.failure, { reason: "moderated", message: "The prompt was rejected by content moderation. You were not charged for this generation." })
  assert.equal(observationFromGeneration(json("flows-create-pending.json"), "video", "polling", "x").state, "queued")
  assert.throws(() => observationFromGeneration({ id: "x", status: "dreaming" }, "video", "polling", "x"), /not an ElevenLabs generation/)
})

test("the signature check matches an independent HMAC, and refuses a stale, altered, unsigned or unkeyed delivery", () => {
  const body = fixture("flows-webhook-completed.json")
  const header = "t=1739721600,v0=61d024fd10070dc670bfa1dcbc7db2a545d7fd08ba0fd2b0ce518e0521977c54"
  const at = new Date(1739721600 * 1000 + 60_000)
  assert.deepEqual(verifyElevenLabsSignature(body, header, SECRET, at), { ok: true })
  assert.deepEqual(verifyElevenLabsSignature(body + " ", header, SECRET, at), { ok: false, reason: "mismatch" })
  assert.deepEqual(verifyElevenLabsSignature(body, header, "whsec_other", at), { ok: false, reason: "mismatch" })
  assert.deepEqual(verifyElevenLabsSignature(body, header, SECRET, new Date(1739721600 * 1000 + 31 * 60_000)), { ok: false, reason: "stale" })
  assert.deepEqual(verifyElevenLabsSignature(body, "v0=abc", SECRET, at), { ok: false, reason: "bad-scheme" })
  assert.deepEqual(verifyElevenLabsSignature(body, undefined, SECRET, at), { ok: false, reason: "missing-signature" })
  assert.deepEqual(verifyElevenLabsSignature(body, header, undefined, at), { ok: false, reason: "missing-secret" })
})

test("a verified webhook completes the job once; a repeat is a duplicate and an unsigned one changes nothing", async () => {
  const provider = new ElevenLabsMediaProvider({ env, fetch: async () => new Response(fixture("flows-create-pending.json")) })
  const service = createMediaGenerationService(provider)
  const { job } = await service.submit({ media_kind: "video", prompt, model: "veo-3.1-fast-generate-001", completion: "webhook", submitted_by: "G" })
  const store = new Map([[job.provider_job_id, job]])
  const find = (id) => store.get(id)
  const rawBody = fixture("flows-webhook-completed.json")
  const headers = { "ElevenLabs-Signature": "t=1739721600,v0=61d024fd10070dc670bfa1dcbc7db2a545d7fd08ba0fd2b0ce518e0521977c54" }
  const now = new Date(1739721600 * 1000 + 5_000)

  const unsigned = await service.receiveWebhook({ rawBody, headers: {}, now }, find)
  assert.deepEqual(unsigned, { verified: false, reason: "missing-signature" })

  const first = await service.receiveWebhook({ rawBody, headers, now }, find)
  assert.equal(first.verified, true)
  assert.equal(first.outcome.take_due, true)
  assert.equal(first.outcome.job.state, "succeeded")
  assert.equal(first.outcome.job.completion_via, "webhook")
  assert.equal(first.outcome.job.ended_at, "2025-02-16T16:00:00.000Z", "the event's own timestamp")
  assert.equal(first.outcome.result.mime_type, "video/mp4")
  assert.equal(first.outcome.result.completed_at, "2025-02-16T16:00:00.000Z", "a take's TLID can come from the provider's completion time")
  store.set(job.provider_job_id, first.outcome.job)

  const repeat = await service.receiveWebhook({ rawBody, headers, now }, find)
  assert.equal(repeat.outcome.duplicate, true)
  assert.equal(repeat.outcome.take_due, false)

  const noSecret = createMediaGenerationService(new ElevenLabsMediaProvider({ env: { [ELEVENLABS_API_KEY_ENV]: KEY } }))
  const refused = await noSecret.receiveWebhook({ rawBody, headers, now }, find)
  assert.equal(refused.verified, false)
  assert.match(refused.reason, /MIADI_ELEVENLABS_WEBHOOK_SECRET/)
})

test("a failed webhook ends the job as failed with ElevenLabs' reason", () => {
  const provider = new ElevenLabsMediaProvider({ env })
  const observation = provider.observationFromWebhook(json("flows-webhook-failed.json"))
  assert.equal(observation.state, "failed")
  assert.equal(observation.via, "webhook")
  assert.deepEqual(observation.failure, { reason: "timeout", message: "Timed out while processing. You were not charged for this generation." })
  assert.equal(provider.observationFromWebhook({ type: "post_call_transcription", data: {} }), null)
})

test("an unconfigured provider says which name to set and makes no call", async () => {
  const { fetch, calls } = mockFetch(() => assert.fail("no call"))
  const out = await createMediaGenerationService(new ElevenLabsMediaProvider({ env: {}, fetch })).submit({ media_kind: "music", prompt, model: "music_v1", submitted_by: "G" })
  assert.equal(out.ok, false)
  assert.equal(out.problem.reason, "not-configured")
  assert.match(out.problem.message, /MIADI_ELEVENLABS_API_KEY/)
  assert.equal(calls.length, 0)
})
