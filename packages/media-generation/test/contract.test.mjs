import assert from "node:assert/strict"
import test from "node:test"
import {
  JOB_STATES,
  MEDIA_KINDS,
  TERMINAL_STATES,
  applyObservation,
  checkRequest,
  generatedTake,
  headerValue,
  jobReference,
  manualJob,
  materializeResult,
  namesProvider,
  newJob,
  nextTakeNo,
  parseJobReference,
  parseTakeAddress,
  promptIntact,
  promptVersion,
  revisePrompt,
  sha256Hex,
  takeAddress,
} from "../dist/index.js"

const WORDS = "The words she says."

const v1 = promptVersion({
  prompt_id: "ep44-seg3-A",
  version: 1,
  segment_id: "3",
  shot: "A",
  does: "She writes one step on the board.",
  why: "A step is words that commit.",
  says_as_prompted: WORDS,
  text: `She does: She writes one step on the board. Why: a step is words that commit. She says: "${WORDS}"`,
  written_by: "Guillaume",
  written_at: "2026-11-16T14:00:00Z",
})

test("the vocabulary keeps the four terminal states apart from the two on the way", () => {
  assert.deepEqual([...MEDIA_KINDS], ["video", "image", "music"])
  assert.deepEqual(JOB_STATES.filter((s) => !TERMINAL_STATES.includes(s)), ["queued", "running"])
})

test("a prompt version carries the digest of its exact text, is frozen, and a revision names what it revises", () => {
  assert.equal(v1.text_sha256, sha256Hex(v1.text))
  assert.equal(v1.revision_of, null)
  assert.ok(Object.isFrozen(v1))
  assert.throws(() => {
    "use strict"
    v1.text = "edited"
  })
  const v2 = revisePrompt(v1, { text: "She does: She circles the step.", written_by: "Mia", written_at: "2026-11-16T15:00:00Z", reason: "the action was unclear" })
  assert.equal(v2.version, 2)
  assert.equal(v2.revision_of, 1)
  assert.equal(v2.segment_id, "3", "carried from v1")
  assert.equal(v2.reason, "the action was unclear")
  assert.notEqual(v2.text_sha256, v1.text_sha256)
  assert.equal(promptIntact(v1), true)
  assert.equal(promptIntact({ ...v1, text: v1.text + " " }), false, "an edit after the fact is detected")
  assert.throws(() => promptVersion({ ...v1, version: 2, revision_of: 2 }), /revises an earlier version/)
  assert.throws(() => promptVersion({ ...v1, text: "" }), /needs its text/)
})

test("references name the work, never the provider, and accept // after the scheme", () => {
  const id = "0f0c6a52-7f55-4c7b-9c56-0a1e4ad2c3b1"
  assert.equal(jobReference(id), `miadi-media:job/${id}`)
  assert.equal(parseJobReference(`miadi-media://job/${id}`), id)
  assert.equal(parseJobReference("miadi-media:take/x"), null)
  assert.equal(takeAddress(44, "261116150203"), "miadi-chronicle:44/captures/261116150203")
  assert.deepEqual(parseTakeAddress("miadi-chronicle://44/captures/261116150203"), { episode: "44", tlid: "261116150203" })
  assert.throws(() => takeAddress(44, "2611161502"), /TLID/)
  assert.equal(namesProvider(jobReference(id), ["elevenlabs"]), false)
  assert.equal(namesProvider("miadi-media:job/elevenlabs-123", ["ElevenLabs"]), true)
})

test("a new job is queued with the prompt's reference and no provider in its reference", () => {
  const job = newJob({ media_kind: "video", prompt: v1, model: "veo-3.1-generate-001", parameters: { duration_secs: 8 }, submitted_by: "Guillaume" }, "elevenlabs", new Date("2026-11-16T15:00:00Z"), "job-1")
  assert.equal(job.state, "queued")
  assert.equal(job.origin, "api")
  assert.equal(job.reference, "miadi-media:job/job-1")
  assert.deepEqual(job.prompt, { prompt_id: "ep44-seg3-A", version: 1, text_sha256: v1.text_sha256 })
  assert.equal(job.segment_id, "3")
  assert.equal(job.model_version, "unknown")
  assert.equal(job.submitted_at, "2026-11-16T15:00:00.000Z")
})

test("a clip made by hand is a manual job that says unknown for what nobody could read", () => {
  const job = manualJob({ media_kind: "video", prompt: v1, submitted_by: "Guillaume", platform: "elevenlabs" }, "job-hand")
  assert.equal(job.origin, "manual")
  assert.equal(job.state, "succeeded")
  assert.equal(job.completion_via, "manual")
  assert.equal(job.provider, "elevenlabs")
  assert.equal(job.model, "unknown")
  assert.equal(job.submitted_at, "unknown")
  assert.equal(job.ended_at, "unknown")
  assert.equal(namesProvider(job.reference, ["elevenlabs"]), false)
})

function sentJob() {
  return { ...newJob({ media_kind: "video", prompt: v1, model: "m", submitted_by: "G" }, "fake", new Date("2026-11-16T15:00:00Z"), "job-2"), provider_job_id: "p-2" }
}

const result = { media_kind: "video", mime_type: "video/mp4", content: { kind: "url", url: "https://cdn.example/p-2?sig=secret" } }

test("observations advance a job, a repeated completion is a duplicate, and only the first success makes a take due", () => {
  let job = sentJob()
  let out = applyObservation(job, { provider_job_id: "p-2", state: "running", via: "polling", observed_at: "2026-11-16T15:01:00Z" })
  assert.equal(out.applied, true)
  job = out.job
  assert.equal(job.state, "running")

  out = applyObservation(job, { provider_job_id: "p-2", state: "queued", via: "polling", observed_at: "2026-11-16T15:01:30Z" })
  assert.equal(out.applied, false, "a state never moves back")

  out = applyObservation(job, { provider_job_id: "p-2", state: "succeeded", via: "webhook", observed_at: "2026-11-16T15:03:00Z", result, provider_metadata: { status: "completed" } })
  assert.equal(out.take_due, true)
  assert.equal(out.result, result)
  job = out.job
  assert.equal(job.state, "succeeded")
  assert.equal(job.ended_at, "2026-11-16T15:03:00Z")
  assert.equal(job.completion_via, "webhook")
  assert.deepEqual(job.provider_metadata, { status: "completed" })

  const again = applyObservation(job, { provider_job_id: "p-2", state: "succeeded", via: "polling", observed_at: "2026-11-16T15:04:00Z", result })
  assert.equal(again.duplicate, true)
  assert.equal(again.take_due, false)
  assert.equal(again.job, job)

  const late = applyObservation(job, { provider_job_id: "p-2", state: "failed", via: "webhook", observed_at: "2026-11-16T15:05:00Z", failure: { reason: "timeout" } })
  assert.deepEqual(late.conflict, { recorded: "succeeded", received: "failed" })
  assert.equal(late.job.state, "succeeded", "the first end stands")

  const other = applyObservation(sentJob(), { provider_job_id: "p-9", state: "succeeded", via: "webhook", observed_at: "x", result })
  assert.equal(other.mismatch, true)
  assert.equal(other.applied, false)
})

test("a failed job keeps its failure and is never due a take", () => {
  const out = applyObservation(sentJob(), { provider_job_id: "p-2", state: "failed", via: "polling", observed_at: "2026-11-16T15:02:00Z", failure: { reason: "moderated", message: "rejected by moderation" } })
  assert.equal(out.job.state, "failed")
  assert.deepEqual(out.job.failure, { reason: "moderated", message: "rejected by moderation" })
  assert.equal(out.take_due, false)
})

test("materializeResult downloads a URL result once, digests it, and keeps the URL out of errors", async () => {
  const bytes = new TextEncoder().encode("fake mp4 bytes")
  const calls = []
  const fakeFetch = async (url) => {
    calls.push(url)
    return new Response(bytes, { status: 200 })
  }
  const done = await materializeResult(result, fakeFetch)
  assert.equal(calls.length, 1)
  assert.equal(done.sha256, sha256Hex(bytes))
  assert.equal(done.byte_length, bytes.byteLength)
  assert.equal(done.content.kind, "bytes")

  await assert.rejects(
    () => materializeResult(result, async () => new Response("gone", { status: 403 })),
    (error) => /HTTP 403/.test(error.message) && !error.message.includes("sig=secret"),
  )
  await assert.rejects(() => materializeResult({ ...result, content: { kind: "bytes", bytes }, sha256: "0".repeat(64) }), /do not match/)
})

test("a generated take takes its TLID from the provider's completion time when reported, numbers within the shot, and is kept once per job", async () => {
  const job = applyObservation(sentJob(), { provider_job_id: "p-2", state: "succeeded", via: "webhook", observed_at: "2026-11-16T15:03:00Z", result }).job
  const bytes = new TextEncoder().encode("clip")
  const materialized = await materializeResult({ ...result, content: { kind: "bytes", bytes } })
  const received = new Date(2026, 10, 16, 15, 3, 9)
  const take = generatedTake({ job, result: materialized, episode: 44, received_at: received, media_path: "/srv/media/ep44/clip.mp4" })
  assert.equal(take.tlid, "261116150309")
  assert.equal(take.tlid_source, "received_at")
  assert.equal(take.address, "miadi-chronicle:44/captures/261116150309")
  assert.equal(take.origin, "generated")
  assert.equal(take.digital_source_type, "trainedAlgorithmicMedia")
  assert.equal(take.generated_by, "job-2")
  assert.equal(take.job_reference, "miadi-media:job/job-2")
  assert.equal(take.shot, "ep44-seg3-A")
  assert.equal(take.prompt_version, 1)
  assert.equal(take.take_no, 1)
  assert.equal(take.sha256, sha256Hex(bytes))
  assert.equal(namesProvider(take.address, ["fake", "elevenlabs"]), false)

  assert.equal(generatedTake({ job, result: materialized, episode: 44, received_at: new Date(), existing: [take] }), take, "one take per job and bytes")

  const completedAt = new Date(2026, 10, 16, 15, 2, 58)
  const v2job = { ...job, job_id: "job-3", reference: "miadi-media:job/job-3", prompt: { ...job.prompt, version: 2 } }
  const second = generatedTake({ job: v2job, result: { ...materialized, completed_at: completedAt.toISOString() }, episode: 44, received_at: received, existing: [take] })
  assert.equal(second.tlid_source, "provider_completed_at")
  assert.equal(second.tlid, "261116150258")
  assert.equal(second.take_no, 2, "counts across prompt versions of one shot")
  assert.equal(nextTakeNo([take, second], "another-shot"), 1)

  assert.throws(() => generatedTake({ job: sentJob(), result: materialized, episode: 44, received_at: received }), /only a succeeded job/)
})

const caps = {
  provider: "fake",
  kinds: [
    { kind: "video", models: ["v1"], completion: ["webhook", "polling"], sources: [] },
    { kind: "music", models: ["m1"], completion: ["synchronous"], sources: [] },
  ],
  unavailable: [{ feature: "avatar-video", kind: "video", reason: "no API access", source: { url: "https://docs.example/avatars", read_at: "2026-11-16" } }],
}

test("checkRequest refuses an unavailable feature with its source, and an undeclared kind, model or completion", () => {
  const unavailable = checkRequest(caps, { media_kind: "video", model: "v1", feature: "avatar-video" })
  assert.equal(unavailable.reason, "unavailable")
  assert.deepEqual(unavailable.source, { url: "https://docs.example/avatars", read_at: "2026-11-16" })
  assert.equal(checkRequest(caps, { media_kind: "image", model: "v1" }).reason, "unsupported-kind")
  assert.equal(checkRequest(caps, { media_kind: "video", model: "v9" }).reason, "unsupported-model")
  assert.equal(checkRequest(caps, { media_kind: "video", model: "v1", completion: "webhook" }), null)
  assert.equal(checkRequest(caps, { media_kind: "music", model: "m1", completion: "webhook" }), null, "a synchronous kind ends in the response whatever was preferred")
  const pollingOnly = { ...caps, kinds: [{ kind: "video", models: ["v1"], completion: ["polling"], sources: [] }] }
  assert.equal(checkRequest(pollingOnly, { media_kind: "video", model: "v1", completion: "webhook" }).reason, "unsupported-completion")
})

test("headerValue reads a header whatever its case", () => {
  assert.equal(headerValue({ "ElevenLabs-Signature": "t=1,v0=a" }, "elevenlabs-signature"), "t=1,v0=a")
  assert.equal(headerValue({ "x-sig": ["a", "b"] }, "X-Sig"), "a")
  assert.equal(headerValue({}, "x"), undefined)
})
