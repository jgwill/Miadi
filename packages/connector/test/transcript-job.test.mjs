import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { chooseCaptionTrack, makeYoutubeCaptions, scriptMismatch, TRANSCRIPT_RETRY_MS, TRANSCRIPT_WINDOW_MS } from "../dist/captions.js";
import { ensureTranscript, jobOf, MAX_LOCAL_ATTEMPTS, missionAuthority, receiptOf, settleTranscriptJobs, sourceStatus, STALE_MS, transcriptStatus } from "../dist/transcript-job.js";
import { current } from "../dist/records.js";
import { Ledger } from "../dist/store.js";

const VIDEO = "GRlcm3wmOqs";
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737";
const actor = { person_id: "person:g", name: "Guillaume", client_id: "test" };
const sha = (t) => createHash("sha256").update(t).digest("hex");
const found = { state: "found", text: "(header)\n\n[00:02] the words\n", language: "en", track: "en-orig", words: 2, first_ms: 2000, last_ms: 5000, duration_s: 60, fetched_at: "2026-11-11T00:00:00.000Z", kind: "automatic", basis: "YouTube's original-language automatic track for the spoken language (en-US)", method: "youtube_captions" };

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** A review service that holds what it is sent, with the answers a test sets. */
function service(o = {}) {
  const s = { held: o.held ?? null, calls: [], stateStatus: o.stateStatus ?? 200, storeStatus: o.storeStatus ?? 201, readStatus: o.readStatus ?? 200, mangle: o.mangle ?? ((t) => t) };
  s.state = async (id) => {
    s.calls.push(["state", id]);
    if (s.stateStatus !== 200) return { status: s.stateStatus, error: s.stateStatus === 0 ? "The review service could not be reached: down" : undefined };
    return { status: 200, has_transcript: s.held !== null, source: s.held ? "supplied" : null, updated_at: s.held ? "2026-11-11T00:00:01.000Z" : null };
  };
  s.read = async (id) => {
    s.calls.push(["read", id]);
    if (s.readStatus !== 200) return { status: s.readStatus };
    return { status: 200, transcript: s.held ?? "", source: "supplied", updated_at: "2026-11-11T00:00:02.000Z" };
  };
  s.store = async (id, text, provenance) => {
    s.calls.push(["store", id, text, provenance]);
    if (s.storeStatus === 201 || s.storeStatus === 200) s.held = s.mangle(text);
    return { status: s.storeStatus, ok: s.storeStatus === 200 || s.storeStatus === 201, ...(s.storeStatus === 0 ? { error: "The review service could not be reached: down" } : {}) };
  };
  return s;
}

function world(o = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-job-test-"));
  dirs.push(dir);
  const path = join(dir, "ledger.jsonl");
  const ledger = new Ledger(path);
  const clock = { t: Date.parse("2026-11-11T01:00:00.000Z") };
  const svc = o.service ?? service();
  const captionCalls = [];
  const localCalls = [];
  const io = {
    ledger,
    service: svc,
    captions: o.captions === null ? undefined : async (v) => (captionCalls.push(v), typeof o.captions === "function" ? o.captions() : o.captions ?? found),
    ...(o.local ? { local: async (v) => (localCalls.push(v), o.local) } : {}),
    now: () => clock.t,
    log: () => {},
  };
  const intent = (readiness) =>
    ledger.append({ id: `source_intent:${randomUUID()}`, kind: "source_intent", created_at: new Date().toISOString(), actor, refs: [], evidence_refs: [], state: "ready", body: { video_id: VIDEO, readiness } });
  if (o.readiness) intent(o.readiness);
  const ensure = (trigger = "test") => ensureTranscript(io, { review_id: REVIEW, video_id: VIDEO, actor, trigger });
  return { dir, path, ledger, io, svc, clock, captionCalls, localCalls, ensure, intent, receipt: () => receiptOf(jobOf(ledger.all(), REVIEW)), jobs: () => ledger.all().filter((r) => r.kind === "transcript_job") };
}

// ---------------------------------------------------------------------------------------- captions

test("#995 C1: a dubbed video's spoken-language track is taken, never the first -orig track found", () => {
  // The real video GRlcm3wmOqs: spoken in en-US, auto-dubbed into 19 languages, each dub listing its own -orig track.
  const info = { language: "en-US", automatic_captions: Object.fromEntries(["bn-orig", "de-orig", "en", "en-orig", "fr-orig", "hi-orig", "ja-orig"].map((k) => [k, []])) };
  assert.deepEqual(chooseCaptionTrack(info), { track: "en-orig", language: "en", kind: "automatic", basis: "YouTube's original-language automatic track for the spoken language (en-US)" });
  // The order YouTube lists them in cannot change the answer.
  const reversed = { ...info, automatic_captions: Object.fromEntries(Object.keys(info.automatic_captions).reverse().map((k) => [k, []])) };
  assert.equal(chooseCaptionTrack(reversed).track, "en-orig");
});

test("#995 C2: a track the uploader wrote in the spoken language comes before the automatic one", () => {
  const choice = chooseCaptionTrack({ language: "fr", subtitles: { fr: [], en: [] }, automatic_captions: { "fr-orig": [], "en-orig": [] } });
  assert.equal(choice.track, "fr");
  assert.equal(choice.kind, "manual");
  // A manual track in another language is not what was said.
  assert.equal(chooseCaptionTrack({ language: "fr", subtitles: { en: [] }, automatic_captions: { "fr-orig": [] } }).track, "fr-orig");
  assert.equal(chooseCaptionTrack({ language: "en-US", subtitles: { "live_chat": [] }, automatic_captions: { "en-orig": [] } }).track, "en-orig");
});

test("#995 C3: no stated language takes a single original track and refuses several", () => {
  assert.equal(chooseCaptionTrack({ automatic_captions: { "es-orig": [], es: [] } }).track, "es-orig");
  const many = chooseCaptionTrack({ automatic_captions: { "es-orig": [], "bn-orig": [] } });
  assert.ok("none" in many);
  assert.match(many.none, /lists 2 original-language caption tracks/);
  assert.ok("none" in chooseCaptionTrack({ language: "und", automatic_captions: {} }));
  assert.ok("none" in chooseCaptionTrack({ language: "fr", automatic_captions: { "en-orig": [] } }));
});

test("#995 C4: words in a script their language is not written in are caught before they are stored", () => {
  assert.equal(scriptMismatch("টাইনি সফটওয়্যার ফ্যাক্টরির দ্বিতীয় পাঠে আপনাদের স্বাগতম। এখানে, আমরা আপনার টাইনি সফটওয়্যার", "en"), true);
  assert.equal(scriptMismatch("Welcome to the second lesson of tiny software factories. Here we take your factories further.", "en"), false);
  assert.equal(scriptMismatch("টাইনি সফটওয়্যার ফ্যাক্টরির দ্বিতীয় পাঠে আপনাদের স্বাগতম। এখানে, আমরা আপনার টাইনি সফটওয়্যার", "bn"), false, "Bengali words in a Bengali video are right");
});

test("#995 C5: yt-dlp is asked for the one spoken-language track, in a directory it cleans up", async () => {
  const json3 = (words) => JSON.stringify({ events: [{ tStartMs: 100, dDurationMs: 2000, segs: [{ utf8: words }] }, { tStartMs: 9000, dDurationMs: 2000, segs: [{ utf8: "and more of what was said here in the video" }] }] });
  const calls = [];
  const ytdlp = async (args, cwd) => {
    calls.push(args);
    if (args.includes("--write-info-json")) {
      writeFileSync(join(cwd, "video.info.json"), JSON.stringify({ language: "en-US", duration: 995, automatic_captions: { "bn-orig": [], "en-orig": [], "de-orig": [] } }));
    } else {
      const track = args[args.indexOf("--sub-langs") + 1];
      writeFileSync(join(cwd, `video.${track}.json3`), json3(track === "en-orig" ? "Welcome to the second lesson of tiny software factories" : "টাইনি সফটওয়্যার ফ্যাক্টরির দ্বিতীয় পাঠে আপনাদের স্বাগতম"));
    }
  };
  const answer = await makeYoutubeCaptions(ytdlp)(VIDEO);
  assert.equal(answer.state, "found");
  assert.equal(answer.track, "en-orig");
  assert.equal(answer.language, "en");
  assert.match(answer.text, /^\(YouTube automatic captions, language en,/);
  assert.match(answer.text, /Welcome to the second lesson/);
  assert.equal(calls.length, 2);
  const sub = calls[1];
  assert.equal(sub[sub.indexOf("--sub-langs") + 1], "en-orig", "only the spoken-language track is requested, never .*-orig");
  assert.ok(sub.includes("--write-auto-subs"));

  // A track in the wrong script is refused even when the metadata names it.
  const wrong = async (args, cwd) => {
    if (args.includes("--write-info-json")) writeFileSync(join(cwd, "video.info.json"), JSON.stringify({ language: "en-US", automatic_captions: { "en-orig": [] } }));
    else writeFileSync(join(cwd, "video.en-orig.json3"), json3("টাইনি সফটওয়্যার ফ্যাক্টরির দ্বিতীয় পাঠে আপনাদের স্বাগতম এখানে আমরা আপনার টাইনি সফটওয়্যার ফ্যাক্টরিগুলোকে"));
  };
  const refused = await makeYoutubeCaptions(wrong)(VIDEO);
  assert.equal(refused.state, "none_yet");
  assert.match(refused.message, /not written in en/);

  // A caption track that is listed and not yet made waits.
  const early = async (args, cwd) => {
    if (args.includes("--write-info-json")) writeFileSync(join(cwd, "video.info.json"), JSON.stringify({ language: "en", automatic_captions: { "en-orig": [] } }));
  };
  assert.match((await makeYoutubeCaptions(early)(VIDEO)).message, /has not produced it yet/);
  // yt-dlp failing is an answer, not a crash.
  const down = async () => {
    throw new Error("ERROR: HTTP Error 429: Too Many Requests");
  };
  assert.match((await makeYoutubeCaptions(down)(VIDEO)).message, /429/);
});

// ---------------------------------------------------------------------------------------------- job

test("#995 J1: a review made outside the connector gets its transcript stored and read back, with no decision", async () => {
  const w = world({ readiness: "released_for_review" });
  const { done, joined } = w.ensure("ensure_review_transcript");
  assert.equal(joined, false);
  const job = await done;
  const r = receiptOf(job);
  assert.equal(r.state, "stored");
  assert.equal(r.phase, "stored");
  assert.equal(r.method, "youtube_captions");
  assert.equal(r.language, "en");
  assert.equal(r.track, "en-orig");
  assert.equal(r.words, 2);
  assert.equal(r.covers, "00:02 to 00:05 of 01:00");
  const text = found.text.trim();
  assert.equal(r.sha256, sha(text));
  assert.equal(r.readback.ok, true);
  assert.equal(r.readback.sha256, sha(text));
  assert.deepEqual(r.stages.map((s) => `${s.stage}:${s.status}`), ["requested:completed", "reuse_check:started", "reuse_check:completed", "source_check:completed", "acquire:started", "acquire:completed", "store:started", "store:completed", "readback:completed"]);
  assert.deepEqual(w.svc.calls.map((c) => c[0]), ["state", "store", "read"], "one state read, one store, one readback");
  assert.equal(w.svc.calls[1][2], text, "the transcript is sent as the trimmed words");
  // Where the words came from travels with them, and its digest is the one of the words sent.
  assert.deepEqual(w.svc.calls[1][3], { method: "youtube_captions", language: "en", track: "en-orig", covers: "00:02 to 00:05 of 01:00", fetched_at: found.fetched_at, by: "miadi-connector", sha256: sha(text) });
  assert.equal(job.state, "completed");
  assert.equal(job.approval_state, "not_required", "no decision stands between the request and the store");
  assert.equal(w.jobs().filter((x) => !x.supersedes).length, 1, "one job for the review");
});

test("#995 J2: a transcript the review already holds is reused: no captions, no store, a digest from its readback", async () => {
  const w = world({ service: service({ held: "[00:01] words that were already stored" }) });
  const job = await w.ensure().done;
  const r = receiptOf(job);
  assert.equal(r.state, "stored");
  assert.equal(r.phase, "already_present");
  assert.equal(r.method, "existing");
  assert.equal(r.sha256, sha("[00:01] words that were already stored"));
  assert.equal(w.captionCalls.length, 0);
  assert.deepEqual(w.svc.calls.map((c) => c[0]), ["state", "read"]);
});

test("#995 J3: concurrent and repeated triggers share one job and one attempt", async () => {
  const w = world({ readiness: "released_for_review" });
  let release;
  const gate = new Promise((r) => (release = r));
  w.io.captions = async (v) => (w.captionCalls.push(v), await gate, found);
  const first = w.ensure("a");
  const second = w.ensure("b");
  const third = w.ensure("c");
  assert.equal(first.joined, false);
  assert.equal(second.joined, true);
  assert.equal(third.joined, true);
  assert.equal(second.job.id, first.job.id);
  release();
  await Promise.all([first.done, second.done, third.done]);
  assert.equal(w.captionCalls.length, 1);
  assert.equal(w.svc.calls.filter((c) => c[0] === "store").length, 1);
  assert.equal(w.jobs().filter((x) => !x.supersedes).length, 1);
  // Asking after it stored only confirms: nothing is fetched or stored again.
  const again = await w.ensure("d").done;
  assert.equal(receiptOf(again).state, "stored");
  assert.equal(receiptOf(again).method, "youtube_captions", "the first provenance is kept");
  assert.equal(w.captionCalls.length, 1);
  assert.equal(w.svc.calls.filter((c) => c[0] === "store").length, 1);
});

test("#995 J4: a connector that stopped mid-job resumes it from the ledger, and a restart reads where it was", async () => {
  const w = world({ readiness: "released_for_review" });
  // The first process starts the job and never finishes (it is stopped at the captions stage).
  w.io.captions = () => new Promise(() => {});
  w.ensure("ensure_review_transcript");
  await new Promise((r) => setImmediate(r));
  const stopped = receiptOf(jobOf(w.ledger.all(), REVIEW));
  assert.equal(stopped.state, "acquiring");
  assert.equal(stopped.stages.at(-1).stage, "acquire");
  assert.equal(stopped.stages.at(-1).status, "started");

  // A new process over the same file: no attempt is running there, so the settle pass resumes the job.
  const ledger2 = new Ledger(w.path);
  const io2 = { ...w.io, ledger: ledger2, captions: async () => found, service: w.svc };
  // Another process's fresh attempt is left alone, so a worker running its own is not run twice ...
  assert.deepEqual(await settleTranscriptJobs(io2), [], "an attempt whose last stage is seconds old may belong to another process");
  // ... until it has been silent past the heartbeat, and at once on a start, when the stopped process is certainly gone.
  const settled = await settleTranscriptJobs(io2, { resumeAll: true });
  assert.equal(settled.length, 1);
  const r = receiptOf(jobOf(ledger2.all(), REVIEW));
  assert.equal(r.state, "stored");
  assert.equal(r.attempts, 2, "the first attempt's stages are kept and a second one finished it");
  assert.ok(r.stages.filter((s) => s.stage === "acquire" && s.status === "started").length === 2);
  assert.equal(w.svc.calls.filter((c) => c[0] === "store").length, 1);
  assert.deepEqual(await settleTranscriptJobs(io2), [], "a stored job needs no pass");
});

test("#995 J5: captions that are not there wait with a schedule, and a window that ends names the remedy", async () => {
  const w = world({ readiness: "released_for_review", captions: { state: "none_yet", message: "YouTube lists the en-orig track but has not produced it yet." } });
  let job = await w.ensure().done;
  let r = receiptOf(job);
  assert.equal(r.state, "acquiring");
  assert.equal(r.phase, "waiting_for_captions");
  assert.equal(r.next_attempt_at, new Date(w.clock.t + TRANSCRIPT_RETRY_MS).toISOString());
  assert.equal(r.give_up_at, new Date(Date.parse(r.since) + TRANSCRIPT_WINDOW_MS).toISOString());
  assert.equal(r.failure.owner, "none");
  assert.equal(w.svc.calls.filter((c) => c[0] === "store").length, 0, "nothing is stored, and no empty transcript is sent");
  assert.match(job.next_action, /Tries again at/);

  // Before its time the settle pass leaves it alone.
  assert.deepEqual(await settleTranscriptJobs(w.io), []);
  // When the captions appear, the next pass stores them.
  w.clock.t += TRANSCRIPT_RETRY_MS + 1;
  w.io.captions = async () => found;
  assert.equal((await settleTranscriptJobs(w.io)).length, 1);
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "stored");

  // Three days of nothing is a failure that says what an operator can do.
  const g = world({ captions: { state: "none_yet", message: "no captions" } });
  await g.ensure().done;
  g.clock.t += TRANSCRIPT_WINDOW_MS + 1;
  await settleTranscriptJobs(g.io);
  r = g.receipt();
  assert.equal(r.state, "failed");
  assert.equal(r.failure.code, "no_captions");
  assert.equal(r.failure.owner, "operator");
  assert.match(r.failure.remedy, /MIADI_TRANSCRIPT_LOCAL=faster-whisper/);
  assert.match(r.failure.message, /no model was called/);
  // Asking again starts a new window.
  g.io.captions = async () => found;
  const restarted = await g.ensure("ensure_review_transcript").done;
  assert.equal(receiptOf(restarted).state, "stored");
});

test("#995 J6: local transcription is tried when the video has no captions, never for a failed reader", async () => {
  const local = { ...found, text: "(Transcription made on this host)\n\n[00:01] words\n", track: "faster-whisper-base", method: "local_transcription", kind: "local" };
  const none = { state: "none_yet", message: "no captions", absent: true };
  const released = world({ readiness: "released_for_review", captions: none, local });
  const r = receiptOf(await released.ensure().done);
  assert.equal(r.state, "stored");
  assert.equal(r.method, "local_transcription");
  assert.equal(r.source, "local transcription (faster-whisper-base)");
  assert.equal(released.localCalls.length, 1);

  // A reader that failed (a rate limit, a timeout) or a track not made yet waits: no audio is downloaded for it.
  const transient = world({ readiness: "released_for_review", captions: { state: "none_yet", message: "HTTP Error 429: Too Many Requests" }, local });
  assert.equal(receiptOf(await transient.ensure().done).state, "acquiring");
  assert.equal(transient.localCalls.length, 0, "a failed captions reader does not start a local transcription");

  // A review exists, so its job has the authority to process it: nobody needs to release the source first.
  const unregistered = world({ captions: none, local });
  const u = receiptOf(await unregistered.ensure().done);
  assert.equal(u.state, "stored", "a source nobody registered is transcribed from its audio");
  assert.equal(u.method, "local_transcription");
  assert.equal(unregistered.localCalls.length, 1);
});

test("#995 J7: storage and authorization failures say what failed and who can repair it", async () => {
  const denied = world({ service: service({ storeStatus: 403 }) });
  let r = receiptOf(await denied.ensure().done);
  assert.equal(r.state, "failed");
  assert.equal(r.failure.code, "blocked_permission");
  assert.equal(r.failure.owner, "operator");
  assert.match(r.failure.remedy, /MIADI_REVIEW_TOKEN/);
  assert.doesNotMatch(JSON.stringify(denied.ledger.all()), /Bearer/);

  const noAuthOnRead = world({ service: service({ stateStatus: 401 }) });
  r = receiptOf(await noAuthOnRead.ensure().done);
  assert.equal(r.failure.code, "blocked_permission");
  assert.equal(noAuthOnRead.captionCalls.length, 0, "no captions are fetched while the service refuses the credential");

  const missing = world({ service: service({ stateStatus: 404 }) });
  assert.equal(receiptOf(await missing.ensure().done).failure.code, "review_not_found");

  const down = world({ service: service({ storeStatus: 503 }) });
  r = receiptOf(await down.ensure().done);
  assert.equal(r.state, "acquiring");
  assert.equal(r.phase, "review_service_unreachable");
  assert.ok(r.next_attempt_at);

  const unreachable = world({ service: service({ stateStatus: 0 }) });
  r = receiptOf(await unreachable.ensure().done);
  assert.equal(r.state, "acquiring");
  assert.match(r.failure.message, /could not be reached/);

  const refused = world({ service: service({ storeStatus: 422 }) });
  assert.equal(receiptOf(await refused.ensure().done).failure.code, "store_refused");

  // A second writer got there first: its words stay, they are read back, and nothing of ours describes them.
  const race = world({ service: service() });
  const original = race.svc.store;
  race.svc.store = async (id, text) => {
    race.svc.held = "[00:09] another writer's words";
    return { status: 409, ok: false };
  };
  r = receiptOf(await race.ensure().done);
  assert.equal(r.state, "stored");
  assert.equal(r.phase, "already_present");
  assert.equal(r.sha256, sha("[00:09] another writer's words"));
  assert.equal(r.words, undefined);
  assert.equal(r.language, undefined);
  void original;

  // The service keeps different text than it was sent: not claimed as stored.
  const mangled = world({ service: service({ mangle: (t) => t.toUpperCase() }) });
  r = receiptOf(await mangled.ensure().done);
  assert.equal(r.state, "failed");
  assert.equal(r.failure.code, "readback_mismatch");
  assert.equal(r.readback.ok, false);

  // A host with no way to read captions says so.
  const bare = world({ captions: null });
  assert.equal(receiptOf(await bare.ensure().done).failure.code, "provider_unavailable");
});

test("#995 J8: a withheld source is neither read nor stored, and its release resumes the job", async () => {
  const w = world({ readiness: "withheld" });
  const held = receiptOf(await w.ensure().done);
  assert.equal(held.state, "held");
  assert.equal(held.phase, "held_source_withheld");
  assert.equal(held.failure.owner, "source_owner");
  assert.equal(w.captionCalls.length, 0);
  assert.equal(w.svc.calls.filter((c) => c[0] === "store").length, 0);
  assert.deepEqual(await settleTranscriptJobs(w.io), [], "still withheld, so no pass runs");

  // The owner releases it: the same source, a later record, as register_source_intent appends it.
  const source = w.ledger.all().find((r) => r.kind === "source_intent");
  w.ledger.append({ ...source, id: `source_intent:${randomUUID()}`, created_at: new Date().toISOString(), supersedes: source.id, body: { ...source.body, readiness: "released_for_review", source_readiness_transition: true } });
  assert.equal(sourceStatus(w.ledger.all(), VIDEO), "released");
  assert.equal((await settleTranscriptJobs(w.io)).length, 1);
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "stored");
});

test("#995 J9: status reads and writes nothing, and tells unknown, absent, acquiring, stored, held and failed apart", async () => {
  const links = (job) => ({ status: "https://c.test/transcripts/x", review: "https://r.test/review/x", transcript_api: "https://r.test/api/reviews/x/transcript", ...(job ? { job: `https://c.test/records/${job}` } : {}), decision: null });
  const status = (w, verify) => transcriptStatus(w.io, { review_id: REVIEW, video_id: VIDEO, verify }, links);

  const unknown = world({ service: service({ stateStatus: 0 }) });
  assert.equal((await status(unknown)).state, "unknown");
  const absent = world();
  const a = await status(absent);
  assert.equal(a.state, "absent");
  assert.match(a.summary, /ensure_review_transcript/);
  assert.equal(absent.ledger.all().length, 0, "reading status creates no job");
  assert.equal(absent.svc.calls.every((c) => c[0] === "state"), true, "and stores nothing");

  const running = world({ readiness: "released_for_review" });
  running.io.captions = () => new Promise(() => {});
  running.ensure();
  await new Promise((r) => setImmediate(r));
  const progress = await status(running);
  assert.equal(progress.state, "acquiring");
  assert.equal(progress.job.receipt.stages.at(-1).stage, "acquire");
  assert.match(progress.summary, /Transcript acquisition is running/);

  const done = world({ readiness: "released_for_review" });
  await done.ensure().done;
  const before = done.ledger.all().length;
  const s = await status(done, true);
  assert.equal(s.state, "stored");
  assert.match(s.summary, /^Transcript stored: 2 words from YouTube captions \(en-orig\), covering 00:02 to 00:05 of 01:00, language en; read back from the review service and matching, sha256 [0-9a-f]{12}…\. No model was called\./);
  assert.equal(s.verified_now.ok, true);
  assert.equal(done.ledger.all().length, before, "verifying writes no record");
  assert.equal(s.links.decision, null);
  assert.ok(s.links.job.includes(done.jobs()[0].id));

  const held = world({ readiness: "withheld" });
  await held.ensure().done;
  assert.equal((await status(held)).state, "held");
  const failed = world({ service: service({ storeStatus: 403 }) });
  await failed.ensure().done;
  const f = await status(failed);
  assert.equal(f.state, "failed");
  assert.match(f.summary, /Remedy \(operator\)/);
});

test("#995 J10: the review's versions and identity are never touched", async () => {
  const w = world({ readiness: "released_for_review" });
  await w.ensure().done;
  assert.deepEqual([...new Set(w.svc.calls.map((c) => c[0]))].sort(), ["read", "state", "store"]);
  const sent = readFileSync(w.path, "utf8");
  assert.doesNotMatch(sent, /\/versions|new_version|import_markdown/);
  const job = current(w.ledger.all()).find((r) => r.kind === "transcript_job");
  assert.deepEqual(job.refs.filter((x) => x.startsWith("miadi-review:")), [`miadi-review:${REVIEW}`]);
});

test("#995 J11: a worker acts under an approved mission that names the review, and the job records it", async () => {
  const w = world({ readiness: "released_for_review" });
  const mission = (o = {}) => ({ id: `run_request:${randomUUID()}`, kind: "run_request", created_at: new Date().toISOString(), actor, refs: [`miadi-review:${REVIEW}`], evidence_refs: [], approval_state: "approved", state: "in_progress", body: {}, completion_receipt: { decided_by: { name: "Guillaume" }, decided_at: "2026-11-11T01:06:35.269Z" }, ...o });
  const ok = w.ledger.append(mission());
  const covered = missionAuthority(w.ledger.all(), ok.id, REVIEW);
  assert.equal(covered.ok, true);
  assert.deepEqual(covered.authority, { basis: "approved_mission", mission: ok.id, version: 1, approved_by: "Guillaume", approved_at: "2026-11-11T01:06:35.269Z" });
  const waiting = w.ledger.append(mission({ approval_state: "awaiting_approval" }));
  assert.match(missionAuthority(w.ledger.all(), waiting.id, REVIEW).reason, /a person approves it before anything runs/);
  const elsewhere = w.ledger.append(mission({ refs: ["miadi-review:00000000-0000-4000-8000-000000000000"] }));
  assert.match(missionAuthority(w.ledger.all(), elsewhere.id, REVIEW).reason, /does not cover this review/);
  assert.match(missionAuthority(w.ledger.all(), "run_request:nope", REVIEW).reason, /not a run or work proposal/);
  const obs = w.ledger.append({ id: `observation:${randomUUID()}`, kind: "observation", created_at: new Date().toISOString(), actor, refs: [`miadi-review:${REVIEW}`], evidence_refs: [], body: {} });
  assert.equal(missionAuthority(w.ledger.all(), obs.id, REVIEW).ok, false, "an observation is not an approval");

  const job = await ensureTranscript(w.io, { review_id: REVIEW, video_id: VIDEO, actor: { person_id: "person:worker", name: "Miadi factory worker", client_id: "ensure-transcript.mjs" }, trigger: "worker", authority: covered.authority }).done;
  assert.equal(receiptOf(job).state, "stored");
  assert.deepEqual(job.body.authority, covered.authority);
});

test("#995 J12: an attempt that has written no stage for five minutes counts as abandoned, without a restart", async () => {
  const w = world({ readiness: "released_for_review" });
  w.io.captions = () => new Promise(() => {});
  w.ensure();
  await new Promise((r) => setImmediate(r));
  const other = { ...w.io, ledger: new Ledger(w.path), captions: async () => found };
  w.clock.t += STALE_MS - 1000;
  assert.deepEqual(await settleTranscriptJobs(other), []);
  w.clock.t += 2000;
  assert.equal((await settleTranscriptJobs(other)).length, 1);
  assert.equal(receiptOf(jobOf(other.ledger.all(), REVIEW)).state, "stored");
});

test("#995 J13: with a shared lock folder, two processes never run one review's job at once, and a dead holder's lock is taken over", async () => {
  const w = world({ readiness: "released_for_review" });
  const lockDir = join(w.dir, "locks");
  w.io.lockDir = lockDir;
  // Process A runs a long attempt (a local transcription can take an hour).
  let releaseA;
  const gate = new Promise((r) => (releaseA = r));
  w.io.captions = async (v) => (w.captionCalls.push(v), await gate, found);
  const a = w.ensure("process A");
  await new Promise((r) => setImmediate(r));
  assert.equal(readFileSync(join(lockDir, REVIEW), "utf8").trim(), String(process.pid));
  // Process B shares the ledger file and the lock folder, but not A's memory. Its trigger and its pass run nothing.
  const otherCaptions = [];
  const b = { ...w.io, ledger: new Ledger(w.path), captions: async (v) => (otherCaptions.push(v), found) };
  w.clock.t += STALE_MS * 20; // long past the heartbeat
  const joined = ensureTranscript(b, { review_id: REVIEW, video_id: VIDEO, actor, trigger: "process B" });
  assert.equal(joined.joined, true);
  await joined.done;
  assert.deepEqual(await settleTranscriptJobs(b), []);
  assert.equal(otherCaptions.length, 0, "B never fetches while A holds the lock");
  releaseA();
  await a.done;
  assert.equal(existsSync(join(lockDir, REVIEW)), false, "A releases its lock when its attempt ends");
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "stored");

  // A process that died holding a lock: the next pass takes it over and resumes the attempt at once.
  const c = world({ readiness: "released_for_review" });
  c.io.lockDir = join(c.dir, "locks");
  c.io.captions = () => new Promise(() => {});
  c.ensure("a process that will die");
  await new Promise((r) => setImmediate(r));
  writeFileSync(join(c.io.lockDir, REVIEW), "999999999\n"); // no such process
  const after = { ...c.io, ledger: new Ledger(c.path), captions: async () => found };
  assert.equal((await settleTranscriptJobs(after)).length, 1, "resumed at once, without waiting for the heartbeat");
  assert.equal(receiptOf(jobOf(after.ledger.all(), REVIEW)).state, "stored");
});

test("#995 J14: a video with no captions ends in a transcript from its audio, or in a failure that names who can change it", async () => {
  const local = { ...found, text: "(Transcription made on this host)\n\n[00:01] words from the audio\n", track: "faster-whisper-base", method: "local_transcription", kind: "local" };
  const none = { state: "none_yet", message: "The video lists no captions.", absent: true };

  // A review made anywhere, with no source registered and no mission: its audio is transcribed, stored and read back.
  const made = world({ captions: none, local });
  let r = receiptOf(await made.ensure("review.created").done);
  assert.equal(r.state, "stored");
  assert.equal(r.method, "local_transcription");
  assert.equal(r.local_attempts, 1);
  assert.equal(made.localCalls.length, 1);
  assert.match(made.svc.calls.find((c) => c[0] === "store")[2], /words from the audio/, "the stored words are the engine's");
  assert.equal(r.readback.ok, true);
  assert.equal(r.failure, undefined);

  // A host with local transcription off keeps retrying, and says who can change it instead of "none needed".
  const off = world({ captions: none });
  await off.ensure().done;
  r = off.receipt();
  assert.equal(r.state, "acquiring");
  assert.equal(off.svc.calls.filter((c) => c[0] === "store").length, 0);
  assert.equal(r.failure.owner, "operator");
  assert.match(r.failure.message, /Local transcription is off on this host/);
  assert.match(r.failure.remedy, /MIADI_TRANSCRIPT_LOCAL=faster-whisper/);

  // A withheld source is never transcribed, whoever asks.
  const withheld = world({ readiness: "withheld", captions: none, local });
  const m = withheld.ledger.append({ id: `run_request:${randomUUID()}`, kind: "run_request", created_at: new Date().toISOString(), actor, refs: [`miadi-review:${REVIEW}`], evidence_refs: [], approval_state: "approved", state: "in_progress", body: {}, completion_receipt: { decided_by: { name: "Ava" }, decided_at: "2026-11-15T17:52:47.806Z" } });
  await ensureTranscript(withheld.io, { review_id: REVIEW, video_id: VIDEO, actor, trigger: "worker", authority: missionAuthority(withheld.ledger.all(), m.id, REVIEW).authority }).done;
  assert.equal(withheld.receipt().state, "held");
  assert.equal(withheld.localCalls.length, 0);
  assert.equal(withheld.svc.calls.filter((c) => c[0] === "store").length, 0);

  // A transcription that fails is tried again on the next passes, and a later success is stored.
  const flaky = world({ captions: none, local });
  flaky.io.local = async (v) => (flaky.localCalls.push(v), { state: "none_yet", message: "Local transcription failed: ffmpeg" });
  await flaky.ensure().done;
  r = flaky.receipt();
  assert.equal(r.state, "acquiring");
  assert.match(r.failure.message, /Local transcription failed: ffmpeg/);
  flaky.io.local = async (v) => (flaky.localCalls.push(v), local);
  flaky.clock.t += TRANSCRIPT_RETRY_MS + 1;
  assert.equal((await settleTranscriptJobs(flaky.io)).length, 1);
  assert.equal(flaky.receipt().state, "stored");
  assert.equal(flaky.localCalls.length, 2);

  // Three transcriptions that produce nothing end the job as a failure a person reads; nothing empty is stored.
  const broken = world({ captions: none, local });
  broken.io.local = async (v) => (broken.localCalls.push(v), { state: "none_yet", message: "The video runs 140 minutes, past this host's local transcription limit of 90." });
  await broken.ensure().done;
  for (let i = 0; i < 4; i += 1) {
    broken.clock.t += TRANSCRIPT_RETRY_MS + 1;
    await settleTranscriptJobs(broken.io);
  }
  r = broken.receipt();
  assert.equal(broken.localCalls.length, MAX_LOCAL_ATTEMPTS, "it stops after the third");
  assert.equal(r.state, "failed");
  assert.equal(r.failure.code, "local_transcription_failed");
  assert.equal(r.failure.owner, "operator");
  assert.match(r.failure.message, /past this host's local transcription limit of 90/);
  assert.match(r.failure.remedy, /MIADI_TRANSCRIPT_LOCAL_MAX_MINUTES/);
  assert.equal(broken.svc.calls.filter((c) => c[0] === "store").length, 0);
  // Asking again starts a new window with its own three attempts.
  broken.io.local = async (v) => (broken.localCalls.push(v), local);
  assert.equal(receiptOf(await broken.ensure("ensure_review_transcript").done).state, "stored");

  // A job the review.created fact opened records the approved mission a worker later runs it under.
  const waiting = world({ captions: { state: "none_yet", message: "YouTube lists the en-orig track but has not produced it yet." }, local });
  await waiting.ensure("review.created").done;
  const ok = waiting.ledger.append({ id: `run_request:${randomUUID()}`, kind: "run_request", created_at: new Date().toISOString(), actor, refs: [`miadi-review:${REVIEW}`], evidence_refs: [], approval_state: "approved", state: "in_progress", body: {}, completion_receipt: { decided_by: { name: "Ava" }, decided_at: "2026-11-15T17:52:47.806Z" } });
  await ensureTranscript(waiting.io, { review_id: REVIEW, video_id: VIDEO, actor, trigger: "worker", authority: missionAuthority(waiting.ledger.all(), ok.id, REVIEW).authority }).done;
  assert.equal(waiting.receipt().authority.mission, ok.id);
  assert.equal(waiting.localCalls.length, 0, "a track not made yet is waited for, not replaced by the audio");
});
