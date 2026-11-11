import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { INTAKE_PER_PASS, settleTranscriptRequests } from "../dist/transcript-intake.js";
import { jobOf, receiptOf } from "../dist/transcript-job.js";
import { Ledger } from "../dist/store.js";

const VIDEO = "GRlcm3wmOqs";
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737";
const found = { state: "found", text: "(YouTube automatic captions, language en)\n\n[00:00] Welcome.\n", language: "en", track: "en-orig", words: 1, first_ms: 0, last_ms: 5000, duration_s: 60, fetched_at: "2026-11-11T03:00:00.000Z", kind: "automatic", method: "youtube_captions" };
const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

function world({ held = new Map(), reviewStatus = 200, reviewVideo = VIDEO } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-intake-"));
  dirs.push(dir);
  const requests = join(dir, "transcript-requests");
  mkdirSync(requests);
  const ledger = new Ledger(join(dir, "ledger.jsonl"));
  const calls = [];
  const captionCalls = [];
  const service = {
    state: async (id) => (calls.push(["state", id]), { status: 200, has_transcript: held.has(id), source: held.has(id) ? "provided" : null, updated_at: null }),
    read: async (id) => (calls.push(["read", id]), { status: 200, transcript: held.get(id) ?? "", source: "provided", updated_at: null }),
    store: async (id, text) => (calls.push(["store", id]), held.set(id, text.trim()), { status: 201, ok: true }),
  };
  const io = { ledger, service, captions: async (v) => (captionCalls.push(v), found), now: () => Date.parse("2026-11-11T03:00:00Z"), log: () => {} };
  const fetchImpl = async (url) => {
    calls.push(["review", String(url)]);
    if (reviewStatus === 0) throw new Error("connect ECONNREFUSED");
    return new Response(JSON.stringify({ id: String(url).split("/")[4], video_id: reviewVideo }), { status: reviewStatus });
  };
  const options = { dir: requests, reviewUrl: "http://reviews.test", fetchImpl };
  const put = (id = REVIEW, over = {}) =>
    writeFileSync(join(requests, `${id}.json`), JSON.stringify({ delivery: "d-1", event: "review.transcript_needed", review_id: id, video_id: VIDEO, title: null, reason: "created", requested_by: { kind: "agent", name: "agent" }, sent_at: "2026-11-11T02:59:00.000Z", received_at: "2026-11-11T02:59:01.000Z", ...over }));
  const list = (sub) => (existsSync(join(requests, sub)) ? readdirSync(join(requests, sub)).filter((n) => n.endsWith(".json")) : []);
  return { dir, requests, ledger, io, calls, captionCalls, held, options, put, list, run: () => settleTranscriptRequests(io, options) };
}

test("#995 I1: a request from the review service starts the review's job, which stores and verifies the transcript", async () => {
  const w = world();
  w.put();
  const out = await w.run();
  assert.equal(out.taken.length, 1);
  await out.taken[0].done;
  const job = jobOf(w.ledger.all(), REVIEW);
  assert.equal(receiptOf(job).state, "stored");
  assert.equal(receiptOf(job).readback.ok, true);
  assert.deepEqual(job.body.authority, { basis: "review_service_event", event: "review.transcript_needed", reason: "created", requested_by: { kind: "agent", name: "agent" }, delivery: "d-1", sent_at: "2026-11-11T02:59:00.000Z", received_at: "2026-11-11T02:59:01.000Z" });
  assert.equal(job.actor.name, "Review service");
  assert.match(job.body.trigger, /review\.transcript_needed \(created\) from agent/);
  assert.deepEqual(w.list(""), []);
  assert.equal(w.list("done").length, 1);
  const done = JSON.parse(readFileSync(join(w.requests, "done", w.list("done")[0]), "utf8"));
  assert.equal(done.done.job, job.id);
  assert.equal(w.held.size, 1);
  assert.equal(w.calls.filter(([k]) => k === "store").length, 1);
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

test("#995 I3: a malformed request, an unknown review and another video are rejected with a reason, and no job starts", async () => {
  const w = world();
  writeFileSync(join(w.requests, `${randomUUID()}.json`), "not json");
  w.put("11111111-1111-4111-8111-111111111111", { review_id: "22222222-2222-4222-8222-222222222222" });
  w.put("33333333-3333-4333-8333-333333333333", { video_id: "short" });
  const out = await w.run();
  assert.equal(out.rejected.length, 3);
  assert.deepEqual(out.rejected.map((r) => r.reason).sort(), ["The request is not JSON.", "The request lacks a video id, a reason or who asked.", "review_id is not the review this file is named for."]);
  assert.equal(w.list("rejected").length, 3);
  assert.equal(w.ledger.all().length, 0);

  const gone = world({ reviewStatus: 404 });
  gone.put();
  assert.match((await gone.run()).rejected[0].reason, /no review with this id/);
  const other = world({ reviewVideo: "AAAAAAAAAAA" });
  other.put();
  assert.match((await other.run()).rejected[0].reason, /The review's video is AAAAAAAAAAA/);
  assert.equal(other.captionCalls.length, 0);
});

test("#995 I4: when the review service cannot be asked the request waits for the next pass", async () => {
  const w = world({ reviewStatus: 0 });
  w.put();
  const out = await w.run();
  assert.equal(out.kept, 1);
  assert.equal(out.taken.length, 0);
  assert.deepEqual(w.list(""), [`${REVIEW}.json`]);
  assert.equal(w.ledger.all().length, 0);
  // The service answers again: the same file is taken.
  w.options.fetchImpl = async (url) => new Response(JSON.stringify({ video_id: VIDEO }), { status: 200 });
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

test("#995 I6: a resend for a review whose job is running joins it, and one for a stored job only confirms", async () => {
  const w = world();
  let release;
  const gate = new Promise((r) => (release = r));
  w.io.captions = async (v) => (w.captionCalls.push(v), await gate, found);
  w.put();
  const first = await w.run();
  w.put(REVIEW, { reason: "resend" });
  const second = await w.run();
  assert.equal(second.taken[0].job, first.taken[0].job);
  release();
  await Promise.all([first.taken[0].done, second.taken[0].done]);
  assert.equal(w.captionCalls.length, 1);
  assert.equal(w.calls.filter(([k]) => k === "store").length, 1);
  w.put(REVIEW, { reason: "resend" });
  await (await w.run()).taken[0].done;
  assert.equal(w.captionCalls.length, 1, "a stored job is confirmed against the service, not fetched again");
  assert.equal(w.list("done").length, 3);
});

test("#995 I7: a withheld source is held by the job, and the request is still taken", async () => {
  const w = world();
  w.ledger.append({ id: `source_intent:${randomUUID()}`, kind: "source_intent", created_at: new Date().toISOString(), actor: { person_id: "p", name: "n", client_id: "c" }, refs: [], evidence_refs: [], state: "ready", body: { video_id: VIDEO, readiness: "withheld" } });
  w.put();
  const out = await w.run();
  await out.taken[0].done;
  assert.equal(receiptOf(jobOf(w.ledger.all(), REVIEW)).state, "held");
  assert.equal(w.captionCalls.length, 0);
  assert.equal(w.list("done").length, 1);
});
