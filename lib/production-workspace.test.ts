/**
 * The shooting page's data and its gate: workspace.json read, joined with the jobs and takes the
 * media generation door keeps, and a paid generation that is sent only once it is confirmed.
 * A chronicle in a temporary folder and ElevenLabs answered by a fake fetch: no network, no paid call.
 *
 * Run (the packages' dist must be built: pnpm --filter @miadi/media-generation... build):
 *   node --experimental-strip-types --test lib/production-workspace.test.ts
 *
 * Ref: jgwill/Miadi#1033, jgwill/Miadi#1036
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { ElevenLabsMediaProvider } from "@miadi/media-generation-elevenlabs"
import { readGeneratedTakes, readJobRecords, recordManualJob, submitJob, type JobRecord, type MediaDoorDeps, type MediaEpisode } from "./media-generation.ts"
import { WORKSPACE_SCHEMA, composePromptText, generationOptions, parseWorkspace, readWorkspace, shootingView } from "./production-workspace.ts"
import { confirmationProblem, manualRequest, prepareGeneration, sendGeneration, type GenerationDraft, type ShootVersion } from "./shoot.ts"

const NOW = new Date("2026-11-21T21:00:00Z")
const VIDEO = new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 109, 112, 52, 50])

const V2 = {
  version: 2,
  revision_of: 1,
  does: "At the chalkboard, on the second point, she writes \"I promise\".",
  why: "Saying can be doing, and an act can misfire when its conditions fail.",
  says: "Words do things. \"I promise\" makes a promise.",
  written_by: "Mia",
  written_at: "2026-11-16T18:31:51Z",
  reason: "Guillaume could not tell what \"a badly formed step\" meant.",
}

function fixture() {
  return {
    schema: WORKSPACE_SCHEMA,
    workspace_id: "episode-044-mietta-avatar",
    episode: { path: "2026-06-10-episode-044-teaching-academic-foundations-of-miaco", number: 44 },
    state: "not ready",
    numbering_frozen_at: null,
    segments: [
      { segment_id: "3", number: "3", film_order: 3, title: "Words that commit", field: "speech-act theory", source_script: "chapter-03-words-that-commit-script.md", status: "ready to shoot", prompts: [{ prompt_id: "3/A", shot: "A", versions: [V2, { version: 1, revision_of: null, says: "Words also do things.", written_by: "Mia", written_at: "2026-11-16T18:18:26Z", superseded: true }] }] },
      { segment_id: "1", number: "1", film_order: 1, title: "Opening", field: null, source_script: "chapter-01-the-board-script.md", status: "shot outside the episode", prompts: [] },
      { segment_id: "2", number: "2", film_order: 2, title: "Shared meaning", field: "pragmatics and implicature", source_script: "chapter-02-what-the-prompt-implies-script.md", status: "shot outside the episode", prompts: [] },
    ],
    musical_desires: [{ desire_id: "M1", label: "Music after the shared-meaning clip", after_segment_id: "2", status: "received" }],
  }
}

interface World {
  deps: MediaDoorDeps
  episode: MediaEpisode
  calls: string[]
}

/** `null` writes no workspace.json; a string is written as it is. */
function world(workspace: unknown = fixture()): World {
  const values: Record<string, string> = { MIADI_ELEVENLABS_API_KEY: "test-key-never-real", MIADI_ELEVENLABS_WEBHOOK_SECRET: "whsec_test" }
  const env = values as NodeJS.ProcessEnv
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "shoot-chronicle-"))
  const name = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco"
  const dir = path.join(root, name)
  fs.mkdirSync(path.join(dir, "captures"), { recursive: true })
  fs.writeFileSync(path.join(dir, "episode.yaml"), "episode: 44\ntitle: test\n")
  if (workspace !== null) fs.writeFileSync(path.join(dir, "workspace.json"), typeof workspace === "string" ? workspace : JSON.stringify(workspace))
  const calls: string[] = []
  const providerFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push(`${init?.method ?? "GET"} ${String(input)}`)
    if (init?.method === "POST" && String(input).endsWith("/v1/flows/video")) return Response.json({ id: "gen-1", status: "pending" })
    return new Response("not found", { status: 404 })
  }) as typeof fetch
  const deps: MediaDoorDeps = {
    root,
    env,
    provider: new ElevenLabsMediaProvider({ env, fetch: providerFetch }),
    now: () => NOW,
    lockDir: fs.mkdtempSync(path.join(os.tmpdir(), "shoot-locks-")),
  }
  return { deps, episode: { name, number: 44, dir }, calls }
}

function view(w: World) {
  return shootingView({
    episode: { path: w.episode.name, number: 44, title: "test", address: "miadi-chronicle:44" },
    dir: w.episode.dir,
    read: readWorkspace(w.episode.dir),
    jobs: readJobRecords(w.episode.dir),
    takes: readGeneratedTakes(w.episode.dir),
    now: NOW,
  })
}

const segment = (v: ReturnType<typeof view>, id: string) => v.segments.find((s) => s.segment_id === id)!

// ---------------------------------------------------------------------------
// Reading

test("the workspace reads in film order, each version with the text the door sends", () => {
  const w = world()
  const v = view(w)
  assert.equal(v.workspace.file, "ok")
  assert.equal(v.workspace.state, "not ready")
  assert.deepEqual(v.segments.map((s) => s.segment_id), ["1", "2", "3"], "film order, whatever order the file lists")
  const prompt = segment(v, "3").prompts[0]!
  assert.equal(prompt.prompt_id, "3/A")
  assert.deepEqual(prompt.versions.map((x) => x.version), [1, 2])
  assert.equal(prompt.versions[1]!.composed, `${V2.does}\n\n${V2.why}\n\n${V2.says}`)
  assert.equal(prompt.next_version, 3)
  assert.deepEqual(prompt.versions[1]!.sent, { jobs: 0, other_words: false })
  assert.equal(segment(v, "1").prompts[0]!.prompt_id, "1/A", "a segment with no prompt still offers shot A")
  assert.equal(segment(v, "1").prompts[0]!.next_version, 1)
  assert.equal(v.musical_desires[0]!.after_segment_id, "2")
})

test("an episode without workspace.json, or with one that does not read, says so", () => {
  assert.equal(readWorkspace(world(null).episode.dir).file, "absent")
  const broken = readWorkspace(world("{ not json").episode.dir)
  assert.equal(broken.file, "invalid")
  const v = view(world({ ...fixture(), schema: "something.else" }))
  assert.equal(v.workspace.file, "invalid")
  assert.match(v.workspace.problems.join("\n"), /schema is miadi\.production-workspace\.v1/)
  assert.equal(v.segments.length, 0)
})

test("every problem in a workspace is named", () => {
  const bad = fixture()
  bad.segments.push({ ...bad.segments[1]!, title: "again" })
  const versions = bad.segments[0]!.prompts[0]!.versions as Record<string, unknown>[]
  versions.push({ version: 3, revision_of: 3, written_by: "Mia", written_at: "2026-11-21T00:00:00Z" })
  ;(bad.segments[0]!.prompts[0] as Record<string, unknown>).prompt_id = "4/A"
  const parsed = parseWorkspace(bad)
  assert.equal(parsed.ok, false)
  const problems = (parsed as { problems: string[] }).problems.join("\n")
  assert.match(problems, /segment 1 is written twice/)
  assert.match(problems, /revision_of names an earlier version/)
  assert.match(problems, /needs text, or does, why and says/)
  assert.match(problems, /prompt_id is 3\/A/)
})

test("the door's text and the page's text are the same words", () => {
  assert.equal(composePromptText({ text: "exact words" , does: "ignored" }), "exact words")
  assert.equal(composePromptText({ says: "  only this  " }), "only this")
  assert.equal(composePromptText({}), "")
})

// ---------------------------------------------------------------------------
// Takes and jobs joined to their segment

test("a clip made by hand, recorded with the page's request, shows under its segment with its version and provider", async () => {
  const w = world()
  const before = segment(view(w), "3").prompts[0]!.versions[1]!
  const request = manualRequest({ episode: 44, segment_id: "3", shot: "A", kind: "video", version: before, unknown_version: 3, platform: "ElevenLabs", model: "", ended_at: "", note: "made in the web app" })
  const answer = await recordManualJob({ episode: w.episode, body: request, by: "Guillaume", clip: { bytes: VIDEO, mime_type: "video/mp4", filename: "seg3.mp4" } }, w.deps)
  assert.equal(answer.status, 201, JSON.stringify(answer.body))
  assert.equal((answer.body.prompt as { text: string }).text, before.composed, "the door kept the words the page showed")

  const v = view(w)
  const s3 = segment(v, "3")
  assert.equal(s3.takes.length, 1)
  const take = s3.takes[0]!
  assert.equal(take.prompt_version, 2)
  assert.equal(take.origin, "manual")
  assert.equal(take.provider, "ElevenLabs")
  assert.equal(take.media_present, true)
  assert.match(take.media_path ?? "", /^captures\/\d{12}\/\d{12}\.mp4$/)
  assert.equal(s3.jobs.length, 1)
  assert.equal(s3.jobs[0]!.state, "succeeded")
  assert.deepEqual(s3.prompts[0]!.versions[1]!.sent, { jobs: 1, other_words: false })
  assert.equal(v.unplaced.takes.length, 0)
})

test("a clip whose words were not copied is recorded under a new version, and the next number moves on", async () => {
  const w = world()
  const s1 = segment(view(w), "1")
  const request = manualRequest({ episode: 44, segment_id: "1", shot: "A", kind: "video", version: null, unknown_version: s1.prompts[0]!.next_version, platform: "", model: "", ended_at: "", note: "" })
  assert.deepEqual(request.prompt, { version: 1, revision_of: null })
  assert.equal("platform" in request, false, "an empty field is left for the door to record as unknown")
  const answer = await recordManualJob({ episode: w.episode, body: request, by: "Guillaume", clip: { bytes: VIDEO, mime_type: "video/mp4" } }, w.deps)
  assert.equal(answer.status, 201, JSON.stringify(answer.body))
  assert.equal(segment(view(w), "1").prompts[0]!.next_version, 2)
})

test("a version already sent with other words is marked, and the page will not prepare it", () => {
  const w = world()
  const record = {
    schema: "miadi.media-generation-job.v1",
    episode: { path: w.episode.name, number: 44 },
    job: { job_id: "11111111-1111-4111-8111-111111111111", reference: "miadi-media:job/11111111-1111-4111-8111-111111111111", origin: "api", media_kind: "video", prompt: { prompt_id: "3/A", version: 2 }, segment_id: "3", shot: "A", provider: "elevenlabs", model: "veo-3.1-generate-001", model_version: "unknown", parameters: {}, submitted_by: "Guillaume", submitted_at: "2026-11-20T10:00:00Z", state: "running" },
    prompt: { prompt_id: "3/A", version: 2, revision_of: 1, segment_id: "3", shot: "A", text: "other words", text_sha256: "0".repeat(64), written_by: "Mia", written_at: "2026-11-16T18:31:51Z" },
    take: null,
    deliveries: [],
  } as unknown as JobRecord
  const stray = { ...record, job: { ...record.job, job_id: "22222222-2222-4222-8222-222222222222", segment_id: "9" }, prompt: { ...record.prompt, prompt_id: "9/A", segment_id: "9" } } as unknown as JobRecord
  const v = shootingView({ episode: { path: w.episode.name, number: 44, title: "t", address: "a" }, dir: w.episode.dir, read: readWorkspace(w.episode.dir), jobs: [record, stray], takes: [], now: NOW })
  const version = segment(v, "3").prompts[0]!.versions[1]!
  assert.deepEqual(version.sent, { jobs: 1, other_words: true })
  assert.equal(segment(v, "3").jobs[0]!.terminal, false, "a running job is one the page keeps polling")
  assert.deepEqual(v.unplaced.jobs.map((j) => j.segment_id), ["9"], "a job for a segment the workspace does not name is not lost")
  const prepared = prepareGeneration({ episode: 44, segment_id: "3", shot: "A", version, kind: "video", model: "veo-3.1-generate-001", parameters: "" })
  assert.equal(prepared.ok, false)
  assert.match((prepared as { error: string }).error, /version 3/)
})

// ---------------------------------------------------------------------------
// The confirmation gate

function draft(version: ShootVersion | null, parameters = '{"duration_secs": 8}'): GenerationDraft {
  return { episode: 44, segment_id: "3", shot: "A", version, kind: "video", model: "veo-3.1-generate-001", parameters }
}

test("a generation is not prepared without a version, a model, or parameters that are a JSON object", () => {
  const version = segment(view(world()), "3").prompts[0]!.versions[1]!
  assert.equal(prepareGeneration(draft(null)).ok, false)
  assert.equal(prepareGeneration({ ...draft(version), model: " " }).ok, false)
  assert.match((prepareGeneration(draft(version, "[1]")) as { error: string }).error, /JSON object/)
  assert.match((prepareGeneration(draft(version, "{oops")) as { error: string }).error, /not JSON/)
  const ok = prepareGeneration(draft(version))
  assert.equal(ok.ok, true)
  assert.equal((ok as { prepared: { text: string } }).prepared.text, version.composed)
})

test("nothing is sent until the person confirms it is paid, for exactly the request they reviewed", async () => {
  const version = segment(view(world()), "3").prompts[0]!.versions[1]!
  const prepared = (prepareGeneration(draft(version)) as { ok: true; prepared: NonNullable<Parameters<typeof confirmationProblem>[0]> }).prepared
  let sent = 0
  const fetchImpl = async () => {
    sent++
    return Response.json({}, { status: 201 })
  }

  for (const confirmation of [
    { paid: false, reviewed: prepared.digest },
    { paid: true, reviewed: null },
    { paid: "yes" as unknown as boolean, reviewed: prepared.digest },
  ]) {
    const outcome = await sendGeneration(prepared, confirmation, fetchImpl)
    assert.equal(outcome.sent, false)
  }
  assert.equal((await sendGeneration(null, { paid: true, reviewed: prepared.digest }, fetchImpl)).sent, false)

  // A request changed after it was confirmed is a new request.
  const changed = (prepareGeneration(draft(version, '{"duration_secs": 4}')) as { ok: true; prepared: typeof prepared }).prepared
  const stale = await sendGeneration(changed, { paid: true, reviewed: prepared.digest }, fetchImpl)
  assert.equal(stale.sent, false)
  assert.match((stale as { error: string }).error, /changed after it was confirmed/)
  assert.equal(sent, 0, "no refused confirmation reached the network")

  const outcome = await sendGeneration(prepared, { paid: true, reviewed: prepared.digest }, fetchImpl)
  assert.equal(outcome.sent, true)
  assert.equal(sent, 1)
})

test("the confirmed request is one the door accepts, and the job appears under its segment", async () => {
  const w = world()
  const version = segment(view(w), "3").prompts[0]!.versions[1]!
  const prepared = (prepareGeneration(draft(version)) as { ok: true; prepared: { body: Record<string, unknown>; digest: string; text: string } }).prepared
  const bodies: string[] = []
  const door = async (url: string, init: RequestInit) => {
    assert.equal(url, "/api/media-generation/jobs")
    assert.equal(init.method, "POST")
    bodies.push(String(init.body))
    const answer = await submitJob({ episode: w.episode, body: JSON.parse(String(init.body)), by: "Guillaume" }, w.deps)
    return Response.json(answer.body, { status: answer.status })
  }
  const outcome = await sendGeneration(prepared, { paid: true, reviewed: prepared.digest }, door)
  assert.equal(outcome.sent, true)
  assert.equal((outcome as { status: number }).status, 201, JSON.stringify((outcome as { body: unknown }).body))
  assert.equal(bodies[0], prepared.digest, "the bytes sent are the bytes reviewed")
  assert.deepEqual(w.calls, ["POST https://api.elevenlabs.io/v1/flows/video"])

  const s3 = segment(view(w), "3")
  assert.equal(s3.jobs.length, 1)
  assert.equal(s3.jobs[0]!.state, "queued")
  assert.equal(s3.jobs[0]!.terminal, false)
  assert.equal(s3.jobs[0]!.prompt_version, 2)
  assert.deepEqual(s3.prompts[0]!.versions[1]!.sent, { jobs: 1, other_words: false })
})

test("the provider's options name its models and whether it is configured, never a value", () => {
  const keyOnly: Record<string, string> = { MIADI_ELEVENLABS_API_KEY: "secret-value" }
  const options = generationOptions(keyOnly as NodeJS.ProcessEnv)
  assert.equal(options.configured, true)
  assert.equal(options.webhook, false)
  const video = options.kinds.find((k) => k.kind === "video")!
  assert.ok(video.models.some((m) => m.name === "creatify-aurora" && !m.takes_prompt && m.required.includes("image")))
  assert.equal(JSON.stringify(options).includes("secret-value"), false)
  const none: Record<string, string> = {}
  assert.equal(generationOptions(none as NodeJS.ProcessEnv).configured, false)
})
