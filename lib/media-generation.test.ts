/**
 * The media generation door against a chronicle in a temporary folder and ElevenLabs answered
 * by a fake fetch: no network, no paid call.
 *
 * Run (the packages' dist must be built: pnpm --filter @miadi/media-generation... build):
 *   node --experimental-strip-types --test lib/media-generation.test.ts
 *
 * Ref: jgwill/Miadi#1036, jgwill/Miadi#1034
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { ElevenLabsMediaProvider } from "@miadi/media-generation-elevenlabs"
import { findJobByProviderId, readGeneratedTakes, readJob, receiveWebhook, recordManualJob, submitJob, type MediaDoorDeps, type MediaEpisode } from "./media-generation.ts"

const KEY = "test-key-never-real"
const SECRET = "whsec_test"
const NOW = new Date("2026-11-19T18:00:00Z")
const CONTENT_URL = "https://storage.example/generations/gen-1?signature=grants-access"
const VIDEO = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50])

interface World {
  deps: MediaDoorDeps
  episode: MediaEpisode
  calls: { url: string; method: string; headers: Record<string, string>; body?: string }[]
  downloads: { count: number; fail: boolean }
  generation: { status: string }
}

function world(values: Record<string, string> = { MIADI_ELEVENLABS_API_KEY: KEY, MIADI_ELEVENLABS_WEBHOOK_SECRET: SECRET }): World {
  const env = values as NodeJS.ProcessEnv
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "media-gen-chronicle-"))
  const name = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco"
  const dir = path.join(root, name)
  fs.mkdirSync(path.join(dir, "captures"), { recursive: true })
  fs.writeFileSync(path.join(dir, "episode.yaml"), "episode: 44\ntitle: test\n")
  const calls: World["calls"] = []
  const generation = { status: "generating" }
  const providerFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, method: init?.method ?? "GET", headers: (init?.headers ?? {}) as Record<string, string>, body: init?.body as string | undefined })
    if (init?.method === "POST" && url.endsWith("/v1/flows/video")) return Response.json({ id: "gen-1", status: "pending" })
    if (url.endsWith("/v1/flows/video/gen-1")) {
      return Response.json(generation.status === "completed" ? { id: "gen-1", status: "completed", content_url: CONTENT_URL, content_mime_type: "video/mp4" } : { id: "gen-1", status: generation.status })
    }
    return new Response("not found", { status: 404 })
  }) as typeof fetch
  const downloads = { count: 0, fail: false }
  const download = (async (input: string | URL | Request) => {
    assert.equal(String(input), CONTENT_URL)
    downloads.count++
    if (downloads.fail) return new Response("gone", { status: 403 })
    return new Response(VIDEO, { headers: { "content-type": "video/mp4" } })
  }) as typeof fetch
  const deps: MediaDoorDeps = {
    root,
    env,
    provider: new ElevenLabsMediaProvider({ env, fetch: providerFetch }),
    fetch: download,
    now: () => NOW,
    lockDir: fs.mkdtempSync(path.join(os.tmpdir(), "media-gen-locks-")),
  }
  return { deps, episode: { name, number: 44, dir }, calls, downloads, generation }
}

const SEGMENT_3 = {
  kind: "video",
  model: "veo-3.1-generate-001",
  segment: "3",
  parameters: { duration_secs: 8 },
  prompt: {
    version: 2,
    revision_of: 1,
    does: "Mietta looks at the camera and lifts one hand.",
    why: "A promise made on screen commits the speaker.",
    says: "When I say I promise, I have done something.",
    reason: "the first prompt's 'badly formed step' could not be read",
  },
}

function signed(body: string, at: Date = NOW, secret = SECRET) {
  const t = Math.floor(at.getTime() / 1000)
  return { "elevenlabs-signature": `t=${t},v0=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`, "content-type": "application/json" }
}

function completedEvent(at: Date = NOW) {
  return JSON.stringify({
    type: "flows_generation",
    event_timestamp: Math.floor(at.getTime() / 1000),
    data: { id: "gen-1", status: "completed", content_url: CONTENT_URL, content_mime_type: "video/mp4" },
  })
}

async function submitted(w: World) {
  const answer = await submitJob({ episode: w.episode, body: structuredClone(SEGMENT_3), by: "Guillaume" }, w.deps)
  assert.equal(answer.status, 201, JSON.stringify(answer.body))
  return answer.body as { job: { job_id: string; state: string; provider_job_id: string }; reference: string }
}

/** Every file in the vessel, read whole, for checking what was never written. */
function vesselText(dir: string): string {
  let all = ""
  for (const entry of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) all += fs.readFileSync(path.join(entry.parentPath, entry.name), "latin1")
  }
  return all
}

test("submit records the job as submitted, with the provider's job id, after one call carrying the prompt", async () => {
  const w = world()
  const body = await submitted(w)
  assert.equal(body.job.state, "queued")
  assert.equal(body.job.provider_job_id, "gen-1")
  assert.match(body.reference, /^miadi-media:job\/[0-9a-f-]{36}$/)
  assert.equal(w.calls.length, 1)
  const sent = JSON.parse(w.calls[0]!.body!)
  assert.equal(sent.model_id, "veo-3.1-generate-001")
  assert.equal(sent.prompt, `${SEGMENT_3.prompt.does}\n\n${SEGMENT_3.prompt.why}\n\n${SEGMENT_3.prompt.says}`)
  assert.equal(sent.duration_secs, 8)
  assert.deepEqual(sent.webhook, { type: "all" }, "completion by webhook when the secret is set")
  assert.equal(w.calls[0]!.headers["xi-api-key"], KEY)

  const record = JSON.parse(fs.readFileSync(path.join(w.episode.dir, "media-generation", "jobs", `${body.job.job_id}.json`), "utf8"))
  assert.equal(record.schema, "miadi.media-generation-job.v1")
  assert.equal(record.job.provider, "elevenlabs")
  assert.equal(record.prompt.prompt_id, "3/A")
  assert.equal(record.prompt.version, 2)
  assert.equal(record.prompt.says_as_prompted, SEGMENT_3.prompt.says)
  assert.equal(record.job.prompt.text_sha256, record.prompt.text_sha256)
  assert.ok(!vesselText(w.episode.dir).includes(KEY), "the key is never written")
})

test("a request the provider cannot meet never leaves the host and records nothing", async () => {
  const w = world()
  const answer = await submitJob({ episode: w.episode, body: { ...structuredClone(SEGMENT_3), model: "no-such-model" }, by: "Guillaume" }, w.deps)
  assert.equal(answer.status, 422)
  assert.equal(answer.body.error, "unsupported-model")
  const avatar = await submitJob({ episode: w.episode, body: { ...structuredClone(SEGMENT_3), feature: "avatar-video" }, by: "Guillaume" }, w.deps)
  assert.equal(avatar.status, 422)
  assert.equal(avatar.body.error, "unavailable")
  assert.equal(w.calls.length, 0)
  assert.ok(!fs.existsSync(path.join(w.episode.dir, "media-generation")))
})

test("without a webhook secret a job completes by polling, and asking for a webhook is refused", async () => {
  const w = world({ MIADI_ELEVENLABS_API_KEY: KEY })
  const refused = await submitJob({ episode: w.episode, body: { ...structuredClone(SEGMENT_3), completion: "webhook" }, by: "Guillaume" }, w.deps)
  assert.equal(refused.status, 422)
  assert.equal(refused.body.error, "webhook_not_configured")
  assert.equal(w.calls.length, 0)
  const polled = await submitJob({ episode: w.episode, body: structuredClone(SEGMENT_3), by: "Guillaume" }, w.deps)
  assert.equal(polled.status, 201)
  assert.equal(JSON.parse(w.calls[0]!.body!).webhook, undefined)
})

test("without the API key nothing is sent and the host says which name to set", async () => {
  const w = world({})
  const answer = await submitJob({ episode: w.episode, body: structuredClone(SEGMENT_3), by: "Guillaume" }, w.deps)
  assert.equal(answer.status, 503)
  assert.match(String(answer.body.message), /MIADI_ELEVENLABS_API_KEY/)
  assert.equal(w.calls.length, 0)
})

test("a prompt version is frozen: the same number with other words is refused, the same words are a retake", async () => {
  const w = world()
  await submitted(w)
  const changed = structuredClone(SEGMENT_3)
  changed.prompt.says = "Other words."
  const refused = await submitJob({ episode: w.episode, body: changed, by: "Guillaume" }, w.deps)
  assert.equal(refused.status, 409)
  assert.equal(refused.body.error, "prompt_version_frozen")
  const retake = await submitJob({ episode: w.episode, body: structuredClone(SEGMENT_3), by: "Mia" }, w.deps)
  assert.equal(retake.status, 201)
  assert.equal((retake.body.prompt as { written_by: string }).written_by, "Guillaume", "the version is kept as first written")
  assert.equal(w.calls.length, 2)
})

test("the webhook refuses everything while no secret is set", async () => {
  const w = world({ MIADI_ELEVENLABS_API_KEY: KEY })
  const body = completedEvent()
  const answer = await receiveWebhook({ rawBody: body, headers: signed(body) }, w.deps)
  assert.equal(answer.status, 503)
  assert.equal(answer.body.error, "not_configured")
})

test("an unsigned, wrongly signed, altered or stale delivery is refused and changes nothing", async () => {
  const w = world()
  const { job } = await submitted(w)
  const body = completedEvent()
  const cases: [string, Record<string, string>][] = [
    ["unsigned", { "content-type": "application/json" }],
    ["other secret", signed(body, NOW, "not-the-secret")],
    ["stale", signed(body, new Date(NOW.getTime() - 31 * 60 * 1000))],
  ]
  for (const [label, headers] of cases) {
    const answer = await receiveWebhook({ rawBody: body, headers }, w.deps)
    assert.equal(answer.status, 401, label)
  }
  const altered = await receiveWebhook({ rawBody: body.replace("completed", "failed"), headers: signed(body) }, w.deps)
  assert.equal(altered.status, 401, "a body changed after signing")
  assert.equal(findJobByProviderId(w.deps.root, "elevenlabs", "gen-1")!.record.job.state, "queued")
  assert.equal(readGeneratedTakes(w.episode.dir).length, 0)
  assert.equal(w.downloads.count, 0)
  assert.ok(job.job_id)
})

test("a verified completion ends the job and keeps the take with its prompt version, provider, model and location", async () => {
  const w = world()
  const { job } = await submitted(w)
  const body = completedEvent()
  const answer = await receiveWebhook({ rawBody: body, headers: signed(body) }, w.deps)
  assert.equal(answer.status, 200, JSON.stringify(answer.body))
  assert.equal(answer.body.state, "accepted")
  assert.equal(answer.body.job_state, "succeeded")
  assert.match(String(answer.body.take), /^miadi-chronicle:44\/captures\/\d{12}$/)

  const takes = readGeneratedTakes(w.episode.dir)
  assert.equal(takes.length, 1)
  const kept = takes[0]!
  assert.equal(kept.take.address, answer.body.take)
  assert.equal(kept.take.origin, "generated")
  assert.equal(kept.take.digital_source_type, "trainedAlgorithmicMedia")
  assert.equal(kept.take.generated_by, job.job_id)
  assert.equal(kept.take.shot, "3/A")
  assert.equal(kept.take.prompt_version, 2)
  assert.equal(kept.take.take_no, 1)
  assert.equal(kept.take.tlid_source, "provider_completed_at")
  assert.equal(kept.prompt.does, SEGMENT_3.prompt.does)
  assert.equal(kept.generator.provider, "elevenlabs")
  assert.equal(kept.generator.model, "veo-3.1-generate-001")
  assert.equal(kept.generator.completion_via, "webhook")
  assert.equal(kept.media.relativePath, `captures/${kept.take.tlid}/${kept.take.tlid}.mp4`)
  assert.equal(kept.take.media_path, kept.media.relativePath)

  const folder = path.join(w.episode.dir, "captures", kept.take.tlid)
  assert.deepEqual(new Uint8Array(fs.readFileSync(path.join(folder, `${kept.take.tlid}.mp4`))), VIDEO)
  assert.match(fs.readFileSync(path.join(folder, ".gitignore"), "utf8"), new RegExp(`^/${kept.take.tlid}\\.mp4$`, "m"))
  assert.ok(!vesselText(w.episode.dir).includes("grants-access"), "the signed download URL is written nowhere")

  const record = findJobByProviderId(w.deps.root, "elevenlabs", "gen-1")!.record
  assert.equal(record.job.state, "succeeded")
  assert.equal(record.take, kept.take.address)
  assert.equal(record.deliveries.length, 1)
})

test("a duplicate delivery and a replay never create a second take", async () => {
  const w = world()
  await submitted(w)
  const body = completedEvent()
  const first = signed(body)
  assert.equal((await receiveWebhook({ rawBody: body, headers: first }, w.deps)).body.state, "accepted")

  const replay = await receiveWebhook({ rawBody: body, headers: first }, w.deps)
  assert.equal(replay.status, 200)
  assert.equal(replay.body.state, "duplicate")
  assert.equal(replay.body.replay, true)

  const later = new Date(NOW.getTime() + 60_000)
  const redelivered = await receiveWebhook({ rawBody: body, headers: signed(body, later) }, { ...w.deps, now: () => later })
  assert.equal(redelivered.status, 200)
  assert.equal(redelivered.body.state, "duplicate")

  assert.equal(readGeneratedTakes(w.episode.dir).length, 1)
  assert.equal(w.downloads.count, 1)
  assert.equal(fs.readdirSync(path.join(w.episode.dir, "captures")).length, 1)
})

test("deliveries arriving together keep one take", async () => {
  const w = world()
  await submitted(w)
  const body = completedEvent()
  const answers = await Promise.all(
    [0, 1, 2, 3].map((i) => {
      const at = new Date(NOW.getTime() + i * 1000)
      return receiveWebhook({ rawBody: body, headers: signed(body, at) }, { ...w.deps, now: () => at })
    }),
  )
  assert.deepEqual(answers.map((a) => a.body.state).sort(), ["accepted", "duplicate", "duplicate", "duplicate"])
  assert.equal(readGeneratedTakes(w.episode.dir).length, 1)
})

test("a failed generation ends the job with its reason and keeps no take", async () => {
  const w = world()
  await submitted(w)
  const body = JSON.stringify({ type: "flows_generation", event_timestamp: Math.floor(NOW.getTime() / 1000), data: { id: "gen-1", status: "failed", failure_reason: "moderated", error_message: "refused" } })
  const answer = await receiveWebhook({ rawBody: body, headers: signed(body) }, w.deps)
  assert.equal(answer.body.job_state, "failed")
  assert.equal(answer.body.take, null)
  const record = findJobByProviderId(w.deps.root, "elevenlabs", "gen-1")!.record
  assert.deepEqual(record.job.failure, { reason: "moderated", message: "refused" })
  assert.equal(readGeneratedTakes(w.episode.dir).length, 0)

  const success = completedEvent()
  const conflict = await receiveWebhook({ rawBody: success, headers: signed(success, new Date(NOW.getTime() + 1000)) }, w.deps)
  assert.equal(conflict.body.state, "conflict", "the first end stands")
  assert.equal(readGeneratedTakes(w.episode.dir).length, 0)
})

test("a result that cannot be downloaded records nothing, so a redelivery keeps the take", async () => {
  const w = world()
  await submitted(w)
  const body = completedEvent()
  w.downloads.fail = true
  const failed = await receiveWebhook({ rawBody: body, headers: signed(body) }, w.deps)
  assert.equal(failed.status, 500)
  assert.equal(failed.body.error, "take_not_kept")
  assert.ok(!String(failed.body.message).includes("grants-access"))
  assert.equal(findJobByProviderId(w.deps.root, "elevenlabs", "gen-1")!.record.job.state, "queued")

  w.downloads.fail = false
  const again = await receiveWebhook({ rawBody: body, headers: signed(body) }, w.deps)
  assert.equal(again.body.state, "accepted")
  assert.equal(readGeneratedTakes(w.episode.dir).length, 1)
})

test("a verified event for a generation no job holds, or of another type, is answered and ignored", async () => {
  const w = world()
  const unknown = completedEvent().replace(/gen-1/g, "gen-elsewhere")
  const a = await receiveWebhook({ rawBody: unknown, headers: signed(unknown) }, w.deps)
  assert.equal(a.status, 200)
  assert.equal(a.body.state, "ignored")
  const other = JSON.stringify({ type: "post_call_transcription", event_timestamp: 1, data: {} })
  const b = await receiveWebhook({ rawBody: other, headers: signed(other) }, w.deps)
  assert.equal(b.status, 200)
  assert.equal(b.body.state, "ignored")
})

test("with the event folder given, every verified event no job takes is recorded once in the ledger", async () => {
  const w = world()
  const eventsDir = fs.mkdtempSync(path.join(os.tmpdir(), "media-gen-events-"))
  const deps = { ...w.deps, eventsDir }
  const stt = JSON.stringify({ type: "speech_to_text_transcription", event_timestamp: 1, data: { request_id: "r-1", transcription: { text: "bonjour" } } })
  const a = await receiveWebhook({ rawBody: stt, headers: signed(stt) }, deps)
  assert.equal(a.status, 200, JSON.stringify(a.body))
  assert.equal(a.body.state, "recorded")
  assert.equal(a.body.canonical_event, "elevenlabs.speech_to_text_transcription")
  assert.equal(a.body.ledger, "accepted")
  const again = await receiveWebhook({ rawBody: stt, headers: signed(stt) }, deps)
  assert.equal(again.body.ledger, "duplicate", "a redelivery is recorded once")
  const unknown = completedEvent().replace(/gen-1/g, "gen-elsewhere")
  const b = await receiveWebhook({ rawBody: unknown, headers: signed(unknown) }, deps)
  assert.equal(b.body.state, "recorded")
  assert.equal(b.body.reason, "no job of this factory has that generation id")
  const lines = fs.readFileSync(path.join(eventsDir, "ledger", "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  const facts = lines.filter((l) => l.envelope?.canonical_event)
  assert.deepEqual([...new Set(facts.map((l) => l.envelope.canonical_event))].sort(), ["elevenlabs.flows_generation", "elevenlabs.speech_to_text_transcription"])
  assert.equal(facts.find((l) => l.envelope.native_event === "speech_to_text_transcription").envelope.payload.body.data.transcription.text, "bonjour")
  const unsigned = await receiveWebhook({ rawBody: stt, headers: { "content-type": "application/json" } }, deps)
  assert.equal(unsigned.status, 401, "an unverified body is never recorded")
})

test("a clip made by hand is recorded as a manual job and kept once as a take", async () => {
  const w = world()
  const clip = { bytes: new Uint8Array([1, 2, 3, 4, 5]), mime_type: "video/mp4", filename: "mietta-opening.mp4" }
  const body = { kind: "video", segment: "1", platform: "elevenlabs", ended_at: "2026-11-16T13:10:00-05:00", prompt: { version: 1 } }
  const answer = await recordManualJob({ episode: w.episode, body, by: "Guillaume", clip }, w.deps)
  assert.equal(answer.status, 201, JSON.stringify(answer.body))
  const job = answer.body.job as { origin: string; state: string; model: string; submitted_at: string; provider: string; completion_via: string }
  assert.equal(job.origin, "manual")
  assert.equal(job.state, "succeeded")
  assert.equal(job.model, "unknown")
  assert.equal(job.submitted_at, "unknown")
  assert.equal(job.provider, "elevenlabs")
  assert.equal(job.completion_via, "manual")
  assert.equal((answer.body.prompt as { text: string }).text, "unknown", "words nobody copied say unknown")
  const takes = readGeneratedTakes(w.episode.dir)
  assert.equal(takes.length, 1)
  assert.equal(takes[0]!.take.address, answer.body.take)
  assert.equal(takes[0]!.take.shot, "1/A")
  assert.equal(takes[0]!.take.tlid_source, "provider_completed_at")
  assert.equal(w.calls.length, 0, "a manual job calls no provider")

  const again = await recordManualJob({ episode: w.episode, body, by: "Guillaume", clip }, w.deps)
  assert.equal(again.status, 409)
  assert.equal(again.body.error, "already_kept")
  const wrongKind = await recordManualJob({ episode: w.episode, body: { ...body, kind: "image" }, by: "Guillaume", clip: { ...clip, bytes: new Uint8Array([9]) } }, w.deps)
  assert.equal(wrongKind.status, 422)
})

test("a job is read back by its id, and a poll keeps the take when no webhook came", async () => {
  const w = world({ MIADI_ELEVENLABS_API_KEY: KEY })
  const { job } = await submitted(w)
  const read = await readJob(job.job_id, w.deps)
  assert.equal(read.status, 200)
  assert.equal(read.body.state, "queued")
  assert.equal((await readJob("00000000-0000-4000-8000-000000000000", w.deps)).status, 404)
  assert.equal((await readJob("../../etc/passwd", w.deps)).status, 404)

  const running = await readJob(job.job_id, w.deps, { poll: true })
  assert.equal(running.body.polled, true)
  assert.equal(running.body.state, "running")
  const tooSoon = await readJob(job.job_id, w.deps, { poll: true })
  assert.equal(tooSoon.body.polled, false, "no more than one poll every 10 seconds for video")

  w.generation.status = "completed"
  const later = new Date(NOW.getTime() + 11_000)
  const done = await readJob(job.job_id, { ...w.deps, now: () => later }, { poll: true })
  assert.equal(done.body.state, "succeeded")
  assert.match(String(done.body.take), /^miadi-chronicle:44\/captures\/\d{12}$/)
  assert.equal(readGeneratedTakes(w.episode.dir)[0]!.generator.completion_via, "polling")
})
