import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { buildReviewCreatedEvent } from "@miadi/hooks-core";
import { JsonlLedger } from "@miadi/hooks-gateway";
import { INTAKE_PER_PASS, settleTranscriptRequests } from "../dist/transcript-intake.js";
import { announceTranscriptOutcome, transcriptInbox } from "../dist/review-events.js";
import { jobOf, receiptOf } from "../dist/transcript-job.js";
import { Ledger } from "../dist/store.js";

const VIDEO = "GRlcm3wmOqs";
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737";
const found = { state: "found", text: "(YouTube automatic captions, language en)\n\n[00:00] Welcome.\n", language: "en", track: "en-orig", words: 1, first_ms: 0, last_ms: 5000, duration_s: 60, fetched_at: "2026-11-11T03:00:00.000Z", kind: "automatic", method: "youtube_captions" };
const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function world({ held = new Map(), reviewStatus = 200, reviewVideo = VIDEO, reviewUrl } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-intake-"));
  dirs.push(dir);
  const events = join(dir, "events");
  const inbox = transcriptInbox(events);
  mkdirSync(inbox, { recursive: true });
  const ledger = new Ledger(join(dir, "ledger.jsonl"));
  const calls = [];
  const captionCalls = [];
  const announced = [];
  const service = {
    state: async (id) => (calls.push(["state", id]), { status: 200, has_transcript: held.has(id), source: held.has(id) ? "provided" : null, updated_at: null }),
    read: async (id) => (calls.push(["read", id]), { status: 200, transcript: held.get(id) ?? "", source: "provided", updated_at: null }),
    store: async (id, text) => (calls.push(["store", id]), held.set(id, text.trim()), { status: 201, ok: true }),
  };
  const io = {
    ledger,
    service,
    captions: async (v) => (captionCalls.push(v), found),
    now: () => Date.parse("2026-11-11T03:00:00Z"),
    log: () => {},
    outcome: async (job, receipt) => announced.push(await announceTranscriptOutcome(job, receipt, events, () => "2026-11-11T03:00:30.000Z")),
  };
  const fetchImpl = async (url) => {
    calls.push(["review", String(url)]);
    if (reviewStatus === 0) throw new Error("connect ECONNREFUSED");
    return new Response(JSON.stringify({ id: String(url).split("/")[4], video_id: reviewVideo, ...(reviewUrl ? { video_url: reviewUrl } : {}) }), { status: reviewStatus });
  };
  const options = { dir: inbox, reviewUrl: "http://reviews.test", fetchImpl };
  /** What the ingress writes: the envelope the review service built, under its idempotency key. */
  const put = (id = REVIEW, over = {}) => {
    const envelope = { ...buildReviewCreatedEvent({ review: { id, version: 1, video_id: VIDEO }, created_by: { kind: "agent", name: "shortcut" }, created_at: "2026-11-11T02:59:00.000Z" }), ...over };
    writeFileSync(join(inbox, `${envelope.idempotency_key}.json`), JSON.stringify(envelope));
    return envelope;
  };
  const list = (sub) => (existsSync(join(inbox, sub)) ? readdirSync(join(inbox, sub)).filter((n) => n.endsWith(".json")) : []);
  return { dir, events, inbox, ledger, io, calls, captionCalls, held, announced, options, put, list, run: () => settleTranscriptRequests(io, options) };
}
const settle = (ms = 20) => new Promise((r) => setTimeout(r, ms));

test("#995 I1: a review.created fact starts the review's job, which stores and verifies the transcript and announces it", async () => {
  const w = world();
  const fact = w.put();
  const out = await w.run();
  assert.equal(out.taken.length, 1);
  await out.taken[0].done;
  await settle();
  const job = jobOf(w.ledger.all(), REVIEW);
  assert.equal(receiptOf(job).state, "stored");
  assert.equal(receiptOf(job).readback.ok, true);
  assert.deepEqual(job.body.authority, { basis: "review_service_event", event: "review.created", event_id: fact.id, idempotency_key: fact.idempotency_key, trace_id: `miadi-review:${REVIEW}`, created_by: { kind: "agent", name: "shortcut" }, created_at: "2026-11-11T02:59:00.000Z" });
  assert.equal(job.actor.name, "Review service");
  assert.deepEqual(w.list(""), []);
  assert.equal(w.list("done").length, 1);
  assert.equal(JSON.parse(readFileSync(join(w.inbox, "done", w.list("done")[0]), "utf8")).taken_done.job, job.id);
  // The ending is a fact of its own, on the same trace, naming the fact that caused it.
  const facts = await new JsonlLedger(join(w.events, "ledger")).list();
  assert.equal(facts.length, 1);
  const outcome = facts[0].envelope;
  assert.equal(outcome.canonical_event, "review.transcript.stored");
  assert.deepEqual(outcome.source, { kind: "service", service: "miadi-connector" });
  assert.equal(outcome.trace_id, fact.trace_id);
  assert.equal(outcome.payload.caused_by, fact.idempotency_key);
  assert.equal(outcome.payload.job, job.id);
  assert.equal(outcome.payload.sha256, receiptOf(job).sha256);
  assert.equal(outcome.payload.readback_ok, true);
});

test("#995 I2: a review that already holds a transcript stores nothing and fetches no captions", async () => {
  const w = world({ held: new Map([[REVIEW, "[00:01] already here"]]) });
  w.put();
  const out = await w.run();
  await out.taken[0].done;
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).phase, "already_present");
  assert.equal(w.captionCalls.length, 0);
  assert.equal(w.calls.filter(([k]) => k === "store").length, 0);
});

test("#995 I3: a file that is not the fact, an unknown review and another video are rejected with a reason, and no job starts", async () => {
  const w = world();
  writeFileSync(join(w.inbox, "x.json"), "not json");
  const foreign = w.put("11111111-1111-4111-8111-111111111111", { source: { kind: "service", service: "someone-else" } });
  const renamed = w.put("33333333-3333-4333-8333-333333333333");
  writeFileSync(join(w.inbox, "misnamed.json"), readFileSync(join(w.inbox, `${renamed.idempotency_key}.json`)));
  rmSync(join(w.inbox, `${renamed.idempotency_key}.json`));
  const out = await w.run();
  assert.deepEqual(out.rejected.map((r) => r.reason).sort(), ["The file is not JSON.", "The file is not a review.created envelope from the review service.", "The file is not named by its envelope's idempotency key."]);
  assert.equal(w.list("rejected").length, 3);
  assert.equal(w.ledger.all().length, 0);
  void foreign;

  const gone = world({ reviewStatus: 404 });
  gone.put();
  assert.match((await gone.run()).rejected[0].reason, /no review with this id/);
  const other = world({ reviewVideo: "AAAAAAAAAAA" });
  other.put();
  assert.match((await other.run()).rejected[0].reason, /The review's video is AAAAAAAAAAA/);
  assert.equal(other.captionCalls.length, 0);
});

test("#995 I4: when the review service cannot be asked the fact waits in the inbox for the next pass", async () => {
  const w = world({ reviewStatus: 0 });
  const fact = w.put();
  const out = await w.run();
  assert.equal(out.kept, 1);
  assert.deepEqual(w.list(""), [`${fact.idempotency_key}.json`]);
  assert.equal(w.ledger.all().length, 0);
  w.options.fetchImpl = async () => new Response(JSON.stringify({ video_id: VIDEO }), { status: 200 });
  const next = await settleTranscriptRequests(w.io, w.options);
  assert.equal(next.taken.length, 1);
  await next.taken[0].done;
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "stored");
});

test("#995 I5: a burst is spread over passes, three at a time", async () => {
  const w = world();
  const ids = Array.from({ length: INTAKE_PER_PASS + 2 }, () => randomUUID());
  for (const id of ids) w.put(id);
  const first = await w.run();
  assert.equal(first.taken.length, INTAKE_PER_PASS);
  assert.equal(first.kept, 2);
  await Promise.all(first.taken.map((t) => t.done));
  const second = await w.run();
  assert.equal(second.taken.length, 2);
  await Promise.all(second.taken.map((t) => t.done));
  assert.equal(w.list("done").length, ids.length);
  assert.equal(w.held.size, ids.length);
});

test("#995 I6: a review with a running job joins it, and a stored one is only confirmed", async () => {
  const w = world();
  let release;
  const gate = new Promise((r) => (release = r));
  w.io.captions = async (v) => (w.captionCalls.push(v), await gate, found);
  const fact = w.put();
  const first = await w.run();
  // The ingress never hands one fact twice, but the job is joined whoever asks: here the tool path.
  writeFileSync(join(w.inbox, `${fact.idempotency_key}.json`), JSON.stringify(fact));
  const second = await w.run();
  assert.equal(second.taken[0].job, first.taken[0].job);
  release();
  await Promise.all([first.taken[0].done, second.taken[0].done]);
  assert.equal(w.captionCalls.length, 1);
  assert.equal(w.calls.filter(([k]) => k === "store").length, 1);
});

test("#995 I7: a withheld source is held by the job, announced as held, and the fact is still taken", async () => {
  const w = world();
  w.ledger.append({ id: `source_intent:${randomUUID()}`, kind: "source_intent", created_at: new Date().toISOString(), actor: { person_id: "p", name: "n", client_id: "c" }, refs: [], evidence_refs: [], state: "ready", body: { video_id: VIDEO, readiness: "withheld" } });
  w.put();
  const out = await w.run();
  await out.taken[0].done;
  await settle();
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "held");
  assert.equal(w.captionCalls.length, 0);
  assert.equal(w.list("done").length, 1);
  const facts = await new JsonlLedger(join(w.events, "ledger")).list();
  assert.deepEqual(facts.map((f) => f.envelope.canonical_event), ["review.transcript.held"]);
  assert.equal(facts[0].envelope.payload.failure.owner, "source_owner");
});

test("#995 I8: the same ending announced twice is one fact, and a later failure after another attempt is a new one", async () => {
  const w = world();
  const job = { id: "transcript_job:1", body: { authority: { idempotency_key: "k" } } };
  const stored = { state: "stored", phase: "stored", review_id: REVIEW, video_id: VIDEO, attempts: 1, sha256: "4a01", readback: { ok: true } };
  const a = await announceTranscriptOutcome(job, stored, w.events);
  const b = await announceTranscriptOutcome(job, stored, w.events);
  assert.equal(a.status, "accepted");
  assert.equal(b.status, "duplicate");
  assert.equal(b.id, a.id);
  assert.equal(await announceTranscriptOutcome(job, { ...stored, state: "acquiring" }, w.events), null, "an attempt in progress is not an ending");
  const failure = { code: "no_captions", owner: "operator", message: "m", remedy: "r" };
  const f1 = await announceTranscriptOutcome(job, { ...stored, state: "failed", phase: "no_captions", attempts: 3, failure }, w.events);
  const f2 = await announceTranscriptOutcome(job, { ...stored, state: "failed", phase: "no_captions", attempts: 9, failure }, w.events);
  assert.equal(f1.status, "accepted");
  assert.equal(f2.status, "accepted");
});

test("#995 I9: a review that names its video only by address is taken, as the event's builder read it", async () => {
  const w = world({ reviewVideo: null, reviewUrl: "https://youtu.be/GRlcm3wmOqs" });
  w.put();
  const out = await w.run();
  assert.equal(out.rejected.length, 0, JSON.stringify(out.rejected));
  assert.equal(out.taken.length, 1);
  await out.taken[0].done;
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "stored");
});

test("#995 I10: a review created for a video with no captions gets its transcript from the audio, with nothing released and nobody asked", async () => {
  const w = world();
  const localCalls = [];
  w.io.captions = async (v) => (w.captionCalls.push(v), { state: "none_yet", message: "The video lists no captions.", absent: true });
  w.io.local = async (v) => (localCalls.push(v), { ...found, text: "(Transcription made on this host)\n\n[00:03] the words that were spoken\n", track: "faster-whisper-base", kind: "local", method: "local_transcription", words: 5 });
  const fact = w.put();
  const out = await w.run();
  await out.taken[0].done;
  await settle();
  const job = jobOf(w.ledger.all(), REVIEW);
  const r = receiptOf(job);
  assert.equal(r.state, "stored", "the creation of the review is enough");
  assert.equal(r.method, "local_transcription");
  assert.equal(r.source, "local transcription (faster-whisper-base)");
  assert.equal(r.readback.ok, true);
  assert.deepEqual(localCalls, [VIDEO]);
  assert.match(w.held.get(REVIEW), /the words that were spoken/);
  assert.equal(w.ledger.all().filter((x) => x.kind === "source_intent").length, 0, "no source was registered or released");
  const facts = await new JsonlLedger(join(w.events, "ledger")).list();
  assert.equal(facts.length, 1);
  assert.equal(facts[0].envelope.canonical_event, "review.transcript.stored");
  assert.equal(facts[0].envelope.payload.method, "local_transcription");
  assert.equal(facts[0].envelope.payload.caused_by, fact.idempotency_key);

  // On a host where the audio is not transcribed, the job is not reported as done: it waits and names the operator.
  const off = world();
  off.io.captions = async () => ({ state: "none_yet", message: "The video lists no captions.", absent: true });
  off.put();
  await (await off.run()).taken[0].done;
  await settle();
  const waiting = receiptOf(jobOf(off.ledger.all(), REVIEW));
  assert.equal(waiting.state, "acquiring");
  assert.equal(waiting.failure.owner, "operator");
  assert.equal((await new JsonlLedger(join(off.events, "ledger")).list()).length, 0, "nothing is announced as stored");
});
