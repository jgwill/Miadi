import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { executeApproved, settleTranscripts, consequenceOf, sourceWithheld } from "../dist/approve.js";
import { transcriptFromJson3, transcriptLines, transcriptStep, TRANSCRIPT_WINDOW_MS } from "../dist/captions.js";
import { projectRequest } from "../dist/request-state.js";
import { current } from "../dist/records.js";
import { Ledger } from "../dist/store.js";

const VIDEO = "AI8pEq-zgKQ";
const REVIEW = "ed5faa36-98e0-43b7-a2a0-8646c1c20e43";
const person = { id: "person:g", name: "Guillaume", token: "t" };
const found = { state: "found", text: "(header)\n\n[00:02] the words\n", language: "en", track: "en-orig", words: 2, first_ms: 2000, last_ms: 5000, duration_s: 60, fetched_at: "2026-11-06T00:00:00.000Z" };

const ledgers = [];
after(() => ledgers.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** A ledger with one create request, and a review service that records what it is sent. */
function world({ createStatus = 201, createBody = { id: REVIEW, version: 1 }, transcriptStatus = 201, readiness, body = {}, intention, sourceBody = {}, reviewLookup } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-captions-test-"));
  ledgers.push(dir);
  const ledger = new Ledger(join(dir, "ledger.jsonl"));
  const actor = { person_id: "person:g", name: "Guillaume", client_id: "test" };
  const record = { id: `review_operation_request:${randomUUID()}`, kind: "review_operation_request", created_at: new Date().toISOString(), actor, refs: [], evidence_refs: [], approval_state: "awaiting_approval", state: "pending", body: { operation: "create", review_id: null, video_id: VIDEO, ...body } };
  ledger.append(record);
  const source = { id: `source_intent:${randomUUID()}`, kind: "source_intent", created_at: new Date().toISOString(), actor, refs: [], evidence_refs: [], ...(intention ? { intention } : {}), body: { video_id: VIDEO, readiness: readiness ?? "released_for_review", ...sourceBody } };
  ledger.append(source);
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
    if (String(url).endsWith("/api/reviews")) return new Response(JSON.stringify(createBody), { status: createStatus });
    if (String(url).endsWith("/transcript")) return new Response("{}", { status: transcriptStatus });
    if (String(url).endsWith("/versions")) return new Response(JSON.stringify(createBody), { status: createStatus });
    if (String(url).includes(`/review/${REVIEW}/json`)) return reviewLookup === "fails" ? new Response("{}", { status: 500 }) : new Response(JSON.stringify({ id: REVIEW, video_id: VIDEO }), { status: 200 });
    throw new Error(`unexpected ${url}`);
  };
  const captionCalls = [];
  const deps = (answer = found) => ({ config: { reviewUrl: "http://reviews.test", reviewToken: "tok", stateDir: "/tmp" }, ledger, miadi: {}, identify: async () => null, fetchImpl, log: () => {}, captions: async (v) => (captionCalls.push(v), typeof answer === "function" ? answer() : answer) });
  const approve = async (d) => {
    const outcome = await executeApproved(record, person, d);
    ledger.append({ id: `review_operation_request:${randomUUID()}`, kind: record.kind, created_at: new Date().toISOString(), actor, refs: [], evidence_refs: [], supersedes: record.id, approval_state: "approved", state: outcome.outcome === "failed" ? "blocked" : "completed", completion_receipt: { decision: "approve", ...outcome }, body: { decision: "approve" } });
    return outcome;
  };
  const stored = () => calls.filter((c) => c.url.endsWith("/transcript"));
  const live = () => current(ledger.all()).find((r) => r.id === record.id);
  return { ledger, record, source, calls, captionCalls, deps, approve, stored, live };
}

test("an approved create leaves the video's captions stored as the review's transcript", async () => {
  const w = world();
  const outcome = await w.approve(w.deps());
  assert.equal(outcome.outcome, "done");
  assert.deepEqual(w.calls[0].body, { url: `https://youtu.be/${VIDEO}` }, "the review is created as before");
  assert.equal(w.stored().length, 1);
  assert.equal(w.stored()[0].url, `http://reviews.test/api/reviews/${REVIEW}/transcript`);
  assert.equal(w.stored()[0].body.transcript, found.text.trim());
  assert.equal(outcome.transcript.outcome, "stored");
  assert.equal(outcome.transcript.source, "YouTube captions (en-orig)");
  assert.equal(outcome.transcript.covers, "00:02 to 00:05 of 01:00");
  assert.match(projectRequest(w.live()).lines.join("\n"), /Transcript: stored from YouTube captions \(en-orig\), 2 words, 00:02 to 00:05 of 01:00\. No model was called/);
});

test("a create sends the source's title, description and boundaries, and the receipt says whether the service used them", async () => {
  const intention = "SAFE TITLE: screenwalk-1-x\nTITLE: screenwalk-1 | Human Title\n\nDESCRIPTION\nFirst paragraph.\n\nNo film exists.\n\nREVIEW BOUNDARIES: Do not infer consent.\nNor a cut.";
  const words = { title: "screenwalk-1 | Human Title", description: "First paragraph.\n\nNo film exists.", boundaries: "Do not infer consent.\nNor a cut." };
  const w = world({ intention });
  const outcome = await w.approve(w.deps());
  assert.deepEqual(w.calls[0].body, { url: `https://youtu.be/${VIDEO}`, source: words });
  assert.deepEqual(outcome.source_words, { sent: ["title", "description", "boundaries"], title_taken: false });
  assert.match(projectRequest(w.live()).lines.join("\n"), /does not use them yet, so this review was written from the video alone/);

  const taken = world({ intention, createBody: { id: REVIEW, version: 1, title: words.title } });
  const answered = await taken.approve(taken.deps());
  assert.equal(answered.source_words.title_taken, true);
  assert.doesNotMatch(projectRequest(taken.live()).lines.join("\n"), /does not use them yet/);

  // Both spellings of today's sources: REVIEW BOUNDARIES: and Review boundaries:.
  const mixed = world({ intention: "TITLE: T\n\nDESCRIPTION:\nWords.\n\nReview boundaries: preserve exact words." });
  await mixed.approve(mixed.deps());
  assert.deepEqual(mixed.calls[0].body.source, { title: "T", description: "Words.", boundaries: "preserve exact words." });

  const typed = world({ sourceBody: { title: "Typed", description: "Typed words", boundaries: "Typed limit" }, intention: "TITLE: not this" });
  await typed.approve(typed.deps());
  assert.deepEqual(typed.calls[0].body.source, { title: "Typed", description: "Typed words", boundaries: "Typed limit" });
});

test("an approved new version sends the source's words again, found through the review's video", async () => {
  const intention = "TITLE: screenwalk-1 | Human Title\n\nDESCRIPTION\nNo film exists.\n\nReview boundaries: Do not infer consent.";
  const words = { title: "screenwalk-1 | Human Title", description: "No film exists.", boundaries: "Do not infer consent." };
  const posted = (w) => w.calls.find((c) => c.url.endsWith("/versions"));

  const w = world({ intention, body: { operation: "new_version", review_id: REVIEW, video_id: null }, createBody: { id: REVIEW, version: 2, title: words.title } });
  const outcome = await w.approve(w.deps());
  assert.equal(posted(w).url, `http://reviews.test/api/reviews/${REVIEW}/versions`);
  assert.deepEqual(posted(w).body, { source: words });
  assert.equal(outcome.source_words.title_taken, true);
  assert.equal(outcome.transcript, undefined, "the captions step belongs to a create");

  const withText = world({ intention, body: { operation: "new_version", review_id: REVIEW, video_id: null, transcript: "[00:01] the words" } });
  await withText.approve(withText.deps());
  assert.deepEqual(posted(withText).body, { transcript: "[00:01] the words", source: words });

  // No source registered, or a service that cannot name the video: the version runs as it did, and nothing says it used words it did not send.
  const plain = world({ body: { operation: "new_version", review_id: REVIEW, video_id: null } });
  const plainOutcome = await plain.approve(plain.deps());
  assert.deepEqual(posted(plain).body, {});
  assert.equal(plainOutcome.source_words, undefined);
  const unknown = world({ intention, reviewLookup: "fails", body: { operation: "new_version", review_id: REVIEW, video_id: null } });
  const unknownOutcome = await unknown.approve(unknown.deps());
  assert.equal(unknownOutcome.outcome, "done");
  assert.deepEqual(posted(unknown).body, {});
});

test("the service is never sent an empty transcript, which it would answer by calling Gemini", async () => {
  for (const answer of [{ state: "none_yet" }, { ...found, text: "   \n" }]) {
    const w = world();
    const outcome = await w.approve(w.deps(answer));
    assert.equal(w.stored().length, 0);
    assert.equal(outcome.transcript.outcome, "waiting_for_captions");
  }
});

test("captions YouTube has not made yet are tried again and land with no further decision", async () => {
  const w = world();
  let ready = false;
  const d = w.deps(() => (ready ? found : { state: "none_yet" }));
  const outcome = await w.approve(d);
  assert.equal(outcome.transcript.outcome, "waiting_for_captions");
  assert.match(projectRequest(w.live()).lines.join("\n"), /tried again every 15 minutes/);
  const before = w.ledger.all().length;
  assert.deepEqual(await settleTranscripts(d), [], "still none: nothing is recorded");
  assert.equal(w.ledger.all().length, before);
  ready = true;
  assert.deepEqual(await settleTranscripts(d), [w.record.id]);
  assert.equal(w.live().completion_receipt.transcript.outcome, "stored");
  assert.equal(w.live().completion_receipt.outcome, "done", "the receipt keeps what the create answered");
  assert.equal(w.live().state, "completed");
  assert.deepEqual(await settleTranscripts(d), [], "stored once");
  assert.equal(w.stored().length, 1);
});

test("a source registered as withheld is neither read nor stored until it is released", async () => {
  const w = world({ readiness: "withheld" });
  const d = w.deps();
  const outcome = await w.approve(d);
  assert.equal(outcome.outcome, "done", "the person's approval of the review stands");
  assert.equal(outcome.transcript.outcome, "held_source_withheld");
  assert.deepEqual(w.captionCalls, []);
  assert.equal(w.stored().length, 0);
  assert.match(consequenceOf(w.record, undefined, current(w.ledger.all())), /registered as withheld/);
  assert.deepEqual(await settleTranscripts(d), []);
  assert.deepEqual(w.captionCalls, [], "still withheld: still not read");
  w.ledger.append({ id: `source_intent:${randomUUID()}`, kind: "source_intent", created_at: new Date().toISOString(), actor: w.source.actor, refs: [], evidence_refs: [], supersedes: w.source.id, body: { video_id: VIDEO, readiness: "released_for_review", source_readiness_transition: true } });
  assert.equal(sourceWithheld(current(w.ledger.all()), VIDEO), false);
  assert.deepEqual(await settleTranscripts(d), [w.record.id]);
  assert.equal(w.live().completion_receipt.transcript.outcome, "stored");
});

test("a create whose generation failed keeps its stub, and the stub still gets the transcript", async () => {
  const w = world({ createStatus: 502, createBody: { error: "timed out", pending: true, id: REVIEW } });
  const outcome = await w.approve(w.deps());
  assert.equal(outcome.outcome, "failed");
  assert.equal(outcome.transcript.outcome, "stored");
  assert.match(projectRequest(w.live()).lines.join("\n"), /Transcript: stored/);
});

test("a transcript the review already holds stays, and a transcript supplied with the request is the one stored", async () => {
  const held = world({ transcriptStatus: 409 });
  assert.equal((await held.approve(held.deps())).transcript.outcome, "already_present");
  const w = world({ body: { transcript: "[00:01] the author's own words" } });
  const outcome = await w.approve(w.deps());
  assert.deepEqual(w.captionCalls, [], "no captions needed");
  assert.equal(w.stored()[0].body.transcript, "[00:01] the author's own words");
  assert.equal(outcome.transcript.source, "supplied with the request");
});

test("no connector captions configured: a create behaves as it did", async () => {
  const w = world();
  const { captions, ...without } = w.deps();
  const outcome = await w.approve(without);
  assert.equal(outcome.transcript, undefined);
  assert.equal(w.stored().length, 0);
});

test("after three days without captions it stops and says so, and no model was called", async () => {
  const since = "2026-11-01T00:00:00.000Z";
  const io = { withheld: () => false, captions: async () => ({ state: "none_yet" }), store: async () => assert.fail("nothing to store"), now: () => Date.parse(since) + TRANSCRIPT_WINDOW_MS };
  const t = await transcriptStep({ video_id: VIDEO, review_id: REVIEW, since }, io);
  assert.equal(t.outcome, "no_captions");
  assert.match(transcriptLines(t)[0], /no model was called/);
});

test("YouTube's json3 becomes the paragraphs the review service parses, with its words untouched", () => {
  const raw = JSON.stringify({
    events: [
      { tStartMs: 0, dDurationMs: 100 },
      { tStartMs: 2480, dDurationMs: 2000, segs: [{ utf8: "Q1 what" }, { utf8: " it is" }] },
      { tStartMs: 4400, dDurationMs: 50, segs: [{ utf8: "\n" }] },
      { tStartMs: 4480, dDurationMs: 2000, segs: [{ utf8: "the question" }] },
      { tStartMs: 70000, dDurationMs: 2000, segs: [{ utf8: ">> Yeah." }] },
      { tStartMs: 3700000, dDurationMs: 1000, segs: [{ utf8: "late" }] },
    ],
  });
  const r = transcriptFromJson3(raw, { language: "en", duration_s: 3720, fetched_at: "2026-11-06T15:00:00.000Z" });
  const lines = r.text.trim().split("\n").filter(Boolean);
  assert.equal(lines[0], "(YouTube automatic captions, language en, uncorrected, fetched 2026-11-06. They run from 00:02 to 1:01:41 of 1:02:00. Names may be misheard, and a voice the captions did not catch is absent.)");
  assert.deepEqual(lines.slice(1), ["[00:02] Q1 what it is the question", "[01:10] >> Yeah.", "[1:01:40] late"]);
  assert.equal(r.words, 9);
  assert.equal(transcriptFromJson3(JSON.stringify({ events: [{ tStartMs: 1, segs: [{ utf8: "\n" }] }] }), { language: "en", fetched_at: "2026-11-06T15:00:00.000Z" }), null);
});
