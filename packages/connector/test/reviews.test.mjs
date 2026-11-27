/**
 * The reads the factory's /reviews pages share with the connector: the review client's list and state, one
 * transcript-state rule, which records name a review, and what a record shows a reader (jgwill/Miadi#961).
 */
import test from "node:test";
import assert from "node:assert/strict";

import { ReviewClient, namesReview, transcriptJobsOf, transcriptStateOf } from "../dist/reviews.js";
import { recordsSeenBy, redactRecord } from "../dist/record-view.js";

const ID = "e98004f1-1172-463b-be44-702538bf9aaa";
const OTHER = "4804bd57-7d6d-4d24-8863-31a59bdea7c9";
const review = { id: ID, video_id: "orShVbNLMMQ" };

const record = (over = {}) => ({
  id: "observation:1",
  kind: "observation",
  created_at: "2026-11-12T16:00:00.000Z",
  actor: { person_id: "person:iris", name: "Iris", client_id: "x" },
  refs: [],
  evidence_refs: [],
  body: {},
  ...over,
});

function service(pages) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const u = new URL(String(url));
    calls.push({ path: u.pathname + u.search, auth: init.headers?.authorization });
    const answer = pages(u);
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200, headers: { "content-type": "application/json" } });
  };
  return { calls, client: new ReviewClient("http://reviews.test", "review-token", fetchImpl) };
}

test("list reads every page, a hundred at a time, with the token, and lists a review once", async () => {
  const row = (n) => ({ id: `${n}` });
  const { client, calls } = service((u) => {
    const offset = Number(u.searchParams.get("offset"));
    return { body: { reviews: offset === 0 ? Array.from({ length: 100 }, (_, i) => row(i)) : [row(99), row(100), row(101)] } };
  });
  const all = await client.list();
  assert.equal(all.length, 102);
  assert.deepEqual(calls.map((c) => c.path), ["/api/reviews?limit=100&offset=0", "/api/reviews?limit=100&offset=100"]);
  assert.ok(calls.every((c) => c.auth === "Bearer review-token"));
});

test("state asks for one version, answers null on 404 and says when the service refuses", async () => {
  const { client, calls } = service((u) => (u.pathname.endsWith(ID) ? { body: { id: ID, has_transcript: true } } : { status: u.pathname.endsWith(OTHER) ? 404 : 500 }));
  assert.equal((await client.state(ID, 2)).has_transcript, true);
  assert.equal(calls[0].path, `/api/reviews/${ID}?version=2`);
  assert.equal(await client.state(OTHER), null);
  await assert.rejects(client.state("5c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f"), /review state answered 500/);
});

test("without a token nothing is asked of the service", async () => {
  const client = new ReviewClient("http://reviews.test", undefined, async () => assert.fail("asked"));
  await assert.rejects(client.list(), /MIADI_REVIEW_TOKEN is not configured/);
});

test("a transcript's state: the service's words win, else the job's, else absent; an unreachable service says unknown", () => {
  assert.equal(transcriptStateOf({ reachable: true, has_transcript: true, job: { state: "failed" } }), "stored");
  assert.equal(transcriptStateOf({ reachable: true, has_transcript: false, job: { state: "acquiring" } }), "acquiring");
  assert.equal(transcriptStateOf({ reachable: true, has_transcript: false, job: { state: "held" } }), "held");
  assert.equal(transcriptStateOf({ reachable: true, has_transcript: false, job: { state: "stored" } }), "absent");
  assert.equal(transcriptStateOf({ reachable: true, has_transcript: false }), "absent");
  assert.equal(transcriptStateOf({ reachable: false }), "unknown");
  assert.equal(transcriptStateOf({ reachable: false, job: { state: "stored" } }), "stored");
});

test("one job per review is read from the ledger", () => {
  const jobs = transcriptJobsOf([
    record({ id: "transcript_job:1", kind: "transcript_job", completion_receipt: { transcript: { review_id: ID, state: "failed", failure: { message: "no captions" } } } }),
    record({ id: "observation:2" }),
  ]);
  assert.equal(jobs.get(ID).state, "failed");
  assert.equal(jobs.get(ID).failure.message, "no captions");
  assert.equal(jobs.size, 1);
});

test("a record names a review by its address, its page, its body, its receipt or, for a source, its video", () => {
  assert.ok(namesReview(record({ refs: [`miadi-review:${ID}`] }), review));
  assert.ok(namesReview(record({ refs: [`miadi-review://${ID}`] }), review));
  assert.ok(namesReview(record({ evidence_refs: [`https://miadi-review-service.vercel.app/review/${ID}/json`] }), review));
  assert.ok(namesReview(record({ kind: "deep_diver_request", body: { review_id: ID } }), review));
  assert.ok(namesReview(record({ kind: "review_operation_request", body: { operation: "create" }, completion_receipt: { response: { id: ID } } }), review));
  assert.ok(namesReview(record({ kind: "source_intent", body: { video_id: "orShVbNLMMQ" } }), review));
  assert.ok(!namesReview(record({ kind: "observation", body: { video_id: "orShVbNLMMQ" } }), review), "an observation that only shares the video names no review");
  assert.ok(!namesReview(record({ refs: [`miadi-review:${OTHER}`] }), review));
  assert.ok(!namesReview(record({ kind: "transcript_job", refs: [`miadi-review:${ID}`] }), review), "the job is shown as the transcript's state");
});

test("below the write tier another person's record keeps its story and loses operator details and long bodies", () => {
  const r = record({ body: { text: "kept", markdown: "x".repeat(900), cwd: "/a/src", session_id: "s" }, completion_receipt: { outcome: "queued", to: "new:seat", file: "brief.md", decided_by: { name: "Ava" } } });
  const seen = redactRecord(r, { id: "person:reader", api_tier: "read" });
  assert.deepEqual(seen.body, { text: "kept", markdown: "900 chars" });
  assert.deepEqual(seen.completion_receipt, { outcome: "queued", decided_by: { name: "Ava" } });
  assert.equal(redactRecord(r, { id: "person:iris", api_tier: "read" }), r, "its author sees it whole");
  assert.equal(redactRecord(r, { id: "person:admin", api_tier: "write" }), r);
});

test("a private reading is not listed to another reader below the write tier", () => {
  const all = [record({ id: "run_request:r", kind: "run_request", body: { reading: { workflow_id: "w" } } }), record({ id: "observation:o" })];
  assert.deepEqual(recordsSeenBy(all, { id: "person:reader", api_tier: "read" }).map((r) => r.id), ["observation:o"]);
  assert.equal(recordsSeenBy(all, { id: "person:iris", api_tier: "read" }).length, 2);
  assert.equal(recordsSeenBy(all, { id: "person:admin", api_tier: "write" }).length, 2);
});
