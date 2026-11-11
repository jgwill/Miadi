import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { ReadingWorkflow } from "../dist/reading/workflow.js";
import { createReadingRuntime } from "../dist/reading/host-runtime.js";
import { readingRuntimeReport } from "../dist/reading/runtime-report.js";
import { makeLocalTranscription, localTranscriptionFromEnv } from "../dist/local-transcription.js";
import { Ledger } from "../dist/store.js";

const VIDEO = "GRlcm3wmOqs";
const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
const found = (o = {}) => ({ state: "found", text: "(YouTube automatic captions, language en)\n\n[00:00] Welcome.\n\n[00:10] And more.\n", language: "en", track: "en-orig", words: 3, first_ms: 0, last_ms: 20000, duration_s: 25, fetched_at: "2026-11-11T01:00:00.000Z", kind: "automatic", method: "youtube_captions", segments: [{ start_ms: 0, end_ms: 9000, text: "Welcome." }, { start_ms: 10000, end_ms: 20000, text: "And more." }], ...o });

function workflowWorld(captions, { language = "en" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-host-runtime-"));
  dirs.push(dir);
  const ledger = new Ledger(join(dir, "ledger.jsonl"));
  const actor = { person_id: "person:author", name: "Author", client_id: "test" };
  const sourceId = `source_intent:${randomUUID()}`;
  const requestId = `run_request:${randomUUID()}`;
  const put = (id, body, extra = {}) => ledger.appendDurable({ id, kind: id.split(":")[0], actor, created_at: new Date().toISOString(), refs: [], evidence_refs: [], body, ...extra });
  put(sourceId, { video_id: VIDEO, readiness: "released_for_review" }, { state: "ready" });
  put(requestId, { reading: { source_intent: sourceId, kind: "research-inquiry", language, rights: "Released by its owner for review", providers: ["youtube-captions"], max_cost_usd: 0 } }, { approval_state: "approved" });
  const calls = [];
  const runtime = createReadingRuntime({ captions: async (v) => (calls.push(v), captions), probe: () => true });
  const adapters = {
    ...runtime,
    // The review service's real adapter reads it; here the existing review is a fixed base.
    lookup: async () => ({ id: "5e37edaa-f028-4d31-9417-2411868b4737", version: 2, markdown: "# Tiny Software Factories\n\nA manual edit.", video_id: VIDEO }),
    verifySource: async () => {
      throw new Error("not reached");
    },
    atomicImport: false,
    importExact: async () => {
      throw new Error("not reached");
    },
    readExact: async () => {
      throw new Error("not reached");
    },
  };
  return { dir, requestId, calls, run: () => new ReadingWorkflow(dir, adapters).run(requestId), flow: () => new ReadingWorkflow(dir, adapters) };
}

test("#995 R1: the host runtime acquires a real-shaped transcript, keeps durable stage receipts and stops at generation with a named blocker", async () => {
  const w = workflowWorld(found());
  const first = await w.run();
  const stages = first.receipts.map((r) => `${r.stage}:${r.status}`);
  assert.deepEqual(stages.slice(0, 5), ["registration:completed", "transcript:reserved", "transcript:started", "transcript:completed", "lookup:completed"]);
  assert.equal(first.status, "blocked_permission");
  assert.match(first.next_action, /academic provider/);
  const t = first.receipts.find((r) => r.stage === "transcript" && r.status === "completed").artifact;
  assert.equal(t.provider, "youtube-captions");
  assert.equal(t.language, "en");
  assert.equal(t.segments.length, 2);
  assert.match(t.sha256, /^[0-9a-f]{64}$/);
  assert.match(t.source_part_id, /^source_part:/);
  // The existing review is reused verbatim: no generation of a first version.
  assert.equal(first.receipts.find((r) => r.stage === "v1" && r.status === "completed").artifact.reused, true);

  // A later pass resumes from the receipts: the transcript is not fetched again.
  const second = await w.run();
  assert.equal(w.calls.length, 1);
  assert.equal(second.status, "blocked_permission");
  assert.equal(second.receipts.filter((r) => r.stage === "transcript" && r.status === "completed").length, 1);
});

test("#995 R2: a transcript in another language than the grant names is refused, not stored", async () => {
  const w = workflowWorld(found({ language: "bn", track: "bn-orig" }));
  const r = await w.run();
  assert.equal(r.status, "blocked_transcript");
  assert.match(r.next_action, /provenance, language, rights or channel/);
  assert.equal(r.receipts.some((x) => x.stage === "transcript" && x.status === "completed"), false);
});

test("#995 R3: the capabilities report loads the runtime and says what each stage can do", async () => {
  assert.equal((await readingRuntimeReport({})).provider_runtime, "not_configured");
  const bad = await readingRuntimeReport({ MIADI_READING_ADAPTER: "/nonexistent/adapter.mjs" }, async () => {
    throw new Error("Cannot find module");
  });
  assert.equal(bad.provider_runtime, "configured_failed");
  assert.match(bad.detail, /Cannot find module/);
  const empty = await readingRuntimeReport({ MIADI_READING_ADAPTER: "/x/empty.mjs" }, async () => ({}));
  assert.equal(empty.provider_runtime, "configured_failed");

  const withCaptions = await readingRuntimeReport({ MIADI_READING_ADAPTER: "/x/host.mjs" }, async () => ({ createReadingRuntime: () => createReadingRuntime({ probe: () => true }) }), () => 1);
  assert.equal(withCaptions.provider_runtime, "verified_transcript_only");
  assert.equal(withCaptions.providers.transcript.available, true);
  assert.equal(withCaptions.providers.academic.available, false);
  assert.equal(withCaptions.providers.transcript.max_cost_usd, 0);
  const noUv = await readingRuntimeReport({ MIADI_READING_ADAPTER: "/x/nouv.mjs" }, async () => ({ createReadingRuntime: () => createReadingRuntime({ probe: () => false }) }), () => 1);
  assert.equal(noUv.provider_runtime, "configured_transcript_unavailable");
  const all = await readingRuntimeReport(
    { MIADI_READING_ADAPTER: "/x/all.mjs" },
    async () => ({ createReadingRuntime: () => ({ providers: Object.fromEntries(["transcript", "v1", "academic", "reflective"].map((s) => [s, { id: "x", available: true, external: false, media: false, max_cost_usd: 0, method: "m" }])) }) }),
    () => 1,
  );
  assert.equal(all.provider_runtime, "verified_all_stages");
});

// ------------------------------------------------------------------------------ local transcription

function localWorld({ duration = 995, language = "en-US", whisper } = {}) {
  const calls = [];
  const ytdlp = async (args, cwd) => {
    calls.push(args);
    if (args.includes("--write-info-json")) writeFileSync(join(cwd, "video.info.json"), JSON.stringify({ language, duration }));
    else writeFileSync(join(cwd, "audio.m4a"), "audio");
  };
  const engine = whisper ?? (async (path, model, lang) => ({ language: "en", duration, segments: [{ start: 0.2, end: 4, text: " Welcome to the lesson. " }, { start: 4.5, end: 9, text: "" }, { start: 12, end: 20.5, text: "Here is the second part." }] }));
  return { calls, local: makeLocalTranscription({ model: "base", maxMinutes: 30, ytdlp, whisper: engine }) };
}

test("#995 L1: a local transcription of the audio is labelled as one, with timecodes, and costs nothing", async () => {
  const w = localWorld();
  const a = await w.local(VIDEO);
  assert.equal(a.state, "found");
  assert.equal(a.method, "local_transcription");
  assert.equal(a.kind, "local");
  assert.equal(a.track, "faster-whisper-base");
  assert.equal(a.language, "en");
  assert.match(a.text, /^\(Transcription made on this host by faster-whisper base from the video's audio, language en, uncorrected/);
  assert.match(a.text, /\[00:00\] Welcome to the lesson\./);
  assert.match(a.text, /a voice the transcription did not catch is absent/);
  assert.equal(a.segments.length, 2);
  assert.match(a.basis, /because YouTube had no usable captions/);
  assert.equal(w.calls.length, 2);
  assert.ok(w.calls[1].includes("bestaudio[ext=m4a]/bestaudio"));
});

test("#995 L2: a video past the host's limit, a failed engine, an empty result and a bad id are answers, never a crash", async () => {
  const long = localWorld({ duration: 31 * 60 });
  const tooLong = await long.local(VIDEO);
  assert.equal(tooLong.state, "none_yet");
  assert.match(tooLong.message, /past this host's local transcription limit of 30/);
  assert.equal(long.calls.length, 1, "the audio of a video past the limit is not downloaded");

  const broken = localWorld({ whisper: async () => { throw new Error("Command failed: uv run\nModuleNotFoundError: faster_whisper"); } });
  const failed = await broken.local(VIDEO);
  assert.equal(failed.state, "none_yet");
  assert.match(failed.message, /Local transcription failed: ModuleNotFoundError/);

  const silent = localWorld({ whisper: async () => ({ language: "en", segments: [{ start: 0, end: 1, text: "  " }] }) });
  assert.match((await silent.local(VIDEO)).message, /produced no words/);
  assert.equal((await localWorld().local("short")).state, "none_yet");
});

test("#995 L3: one local transcription runs at a time", async () => {
  let running = 0;
  let peak = 0;
  const whisper = async () => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, 30));
    running--;
    return { language: "en", segments: [{ start: 0, end: 2, text: "words" }] };
  };
  const w = localWorld({ whisper });
  await Promise.all([w.local(VIDEO), w.local(VIDEO), w.local(VIDEO)]);
  assert.equal(peak, 1);
});

test("#995 L4: local transcription exists only where the operator enabled it", () => {
  assert.equal(localTranscriptionFromEnv({}), undefined);
  assert.equal(localTranscriptionFromEnv({ MIADI_TRANSCRIPT_LOCAL: "whisper-api" }), undefined, "a hosted service is not a local engine");
  assert.equal(typeof localTranscriptionFromEnv({ MIADI_TRANSCRIPT_LOCAL: "faster-whisper" }), "function");
});
