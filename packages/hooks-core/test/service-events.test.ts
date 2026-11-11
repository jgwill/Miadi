import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildReviewCreatedEvent,
  buildReviewTranscriptEvent,
  CANONICAL_EVENTS,
  deriveServiceIdempotencyKey,
  normalizeReviewServiceEvent,
  REVIEW_EVENTS,
  reviewCreatedOf,
  reviewTraceId,
  SCHEMA_VERSION
} from "../src";

const REVIEW = "5E37EDAA-F028-4D31-9417-2411868B4737";
const native = (over: Record<string, unknown> = {}, review: Record<string, unknown> = {}) => ({
  event: "review.created",
  review: { id: REVIEW, version: 1, video_id: "GRlcm3wmOqs", video_url: "https://youtu.be/GRlcm3wmOqs", title: "  Tiny   Software Factories  ", ...review },
  created_by: { kind: "agent", name: "agent" },
  created_at: "2026-11-10T23:49:14.111Z",
  sent_at: "2026-11-10T23:49:15.000Z",
  ...over
});

test("review.created is normalized into the canonical envelope, as a service source", () => {
  const out = normalizeReviewServiceEvent(native(), { received_at: "2026-11-11T03:00:00.000Z", delivery: "d-1" });
  assert.ok("envelope" in out);
  const e = out.envelope;
  assert.equal(e.schema_version, SCHEMA_VERSION);
  assert.deepEqual(e.source, { kind: "service", service: "review-service" });
  assert.equal(e.native_event, "review.created");
  assert.equal(e.canonical_event, "review.created");
  assert.equal(e.trace_id, "miadi-review:5e37edaa-f028-4d31-9417-2411868b4737");
  assert.equal(e.captured_at, "2026-11-11T03:00:00.000Z");
  assert.equal(e.captured_by, "miadi-factory-ingress");
  assert.deepEqual(e.payload, {
    review: { id: "5e37edaa-f028-4d31-9417-2411868b4737", version: 1, video_id: "GRlcm3wmOqs", title: "Tiny Software Factories" },
    created_by: { kind: "agent", name: "agent" },
    created_at: "2026-11-10T23:49:14.111Z",
    delivery: "d-1"
  });
  assert.ok(REVIEW_EVENTS.every((name) => (CANONICAL_EVENTS as readonly string[]).includes(name)));
});

test("the same fact delivered twice has one idempotency key and two delivery ids", () => {
  const a = normalizeReviewServiceEvent(native(), { received_at: "2026-11-11T03:00:00.000Z", delivery: "d-1" });
  const b = normalizeReviewServiceEvent(native({ sent_at: "2026-11-11T04:00:00.000Z" }, { title: "Renamed" }), { received_at: "2026-11-11T04:00:01.000Z", delivery: "d-2" });
  assert.ok("envelope" in a && "envelope" in b);
  assert.equal(a.envelope.idempotency_key, b.envelope.idempotency_key);
  assert.notEqual(a.envelope.id, b.envelope.id);
  assert.equal(a.envelope.idempotency_key, deriveServiceIdempotencyKey({ service: "review-service", event: "review.created", subject: "5e37edaa-f028-4d31-9417-2411868b4737" }));
  const other = normalizeReviewServiceEvent(native({}, { id: "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d" }), { received_at: "2026-11-11T03:00:00.000Z" });
  assert.ok("envelope" in other);
  assert.notEqual(other.envelope.idempotency_key, a.envelope.idempotency_key);
});

test("a malformed or foreign native event is refused with its reason", () => {
  const refused = (body: unknown) => {
    const out = normalizeReviewServiceEvent(body, { received_at: "2026-11-11T03:00:00.000Z" });
    assert.ok("error" in out, JSON.stringify(body).slice(0, 80));
    return out.error;
  };
  assert.match(refused(null), /JSON object/);
  assert.match(refused(native({ event: "review.transcript_needed" })), /event must be review.created/);
  assert.match(refused(native({}, { id: "x" })), /review UUID/);
  assert.match(refused(native({}, { version: 0 })), /positive integer/);
  assert.match(refused(native({}, { video_id: "short", video_url: "https://example.com/v" })), /YouTube/);
  assert.match(refused(native({ created_by: { kind: "robot", name: "x" } })), /person or agent/);
  assert.match(refused(native({ created_by: { kind: "agent", name: "rm -rf /; echo" } })), /plain name/);
  assert.match(refused(native({ created_at: "yesterday" })), /created_at/);
  // The address alone names the video.
  const byUrl = normalizeReviewServiceEvent(native({}, { video_id: undefined, video_url: "https://www.youtube.com/watch?v=GRlcm3wmOqs" }), { received_at: "2026-11-11T03:00:00.000Z" });
  assert.ok("envelope" in byUrl && reviewCreatedOf(byUrl.envelope)?.review.video_id === "GRlcm3wmOqs");
});

test("reviewCreatedOf reads only a review.created envelope from the review service", () => {
  const out = normalizeReviewServiceEvent(native(), { received_at: "2026-11-11T03:00:00.000Z" });
  assert.ok("envelope" in out);
  assert.equal(reviewCreatedOf(out.envelope)?.review.id, "5e37edaa-f028-4d31-9417-2411868b4737");
  assert.equal(reviewCreatedOf({ ...out.envelope, source: { kind: "service", service: "somebody-else" } }), null);
  assert.equal(reviewCreatedOf({ ...out.envelope, canonical_event: "review.transcript.stored" }), null);
  assert.equal(reviewCreatedOf({ ...out.envelope, payload: { review: { id: "x" } } }), null);
});

test("a transcript outcome is its own fact on the review's trace, and the same ending announced twice is one key", () => {
  const payload = { review: { id: REVIEW.toLowerCase(), video_id: "GRlcm3wmOqs" }, job: "transcript_job:1", phase: "stored", attempts: 1, sha256: "4a01", caused_by: "k" };
  const a = buildReviewTranscriptEvent({ event: "review.transcript.stored", payload, captured_at: "2026-11-11T03:00:10.000Z" });
  const b = buildReviewTranscriptEvent({ event: "review.transcript.stored", payload, captured_at: "2026-11-11T03:05:00.000Z" });
  assert.deepEqual(a.source, { kind: "service", service: "miadi-connector" });
  assert.equal(a.trace_id, reviewTraceId(REVIEW));
  assert.equal(a.idempotency_key, b.idempotency_key);
  const failedOnce = buildReviewTranscriptEvent({ event: "review.transcript.failed", payload: { ...payload, phase: "no_captions", attempts: 3, failure: { code: "no_captions", owner: "operator", message: "m", remedy: "r" } }, captured_at: "x" });
  const failedAgain = buildReviewTranscriptEvent({ event: "review.transcript.failed", payload: { ...payload, phase: "no_captions", attempts: 7, failure: { code: "no_captions", owner: "operator", message: "m", remedy: "r" } }, captured_at: "x" });
  assert.notEqual(failedOnce.idempotency_key, failedAgain.idempotency_key, "a later failure after a new attempt is a new fact");
  assert.notEqual(failedOnce.idempotency_key, a.idempotency_key);
});

test("the review service builds the envelope with the package, and the ingress reads it again and derives its key", () => {
  const built = buildReviewCreatedEvent({
    review: { id: REVIEW, version: 1, video_url: "https://youtu.be/GRlcm3wmOqs", title: "Tiny Software Factories" },
    created_by: { kind: "person", name: "Guillaume" },
    created_at: "2026-11-10T23:49:14.111Z",
    captured_at: "2026-11-10T23:49:15.000Z"
  });
  assert.equal(built.captured_by, "review-service");
  assert.deepEqual(built.source, { kind: "service", service: "review-service" });
  // What travels is JSON: the ingress reads it as a body.
  const sent = JSON.parse(JSON.stringify({ ...built, idempotency_key: "forged", trace_id: "elsewhere" }));
  const received = normalizeReviewServiceEvent(sent, { received_at: "2026-11-11T03:00:00.000Z", delivery: "d-9" });
  assert.ok("envelope" in received);
  assert.equal(received.envelope.id, built.id, "the producer's delivery id stays");
  assert.equal(received.envelope.captured_at, "2026-11-10T23:49:15.000Z");
  assert.equal(received.envelope.idempotency_key, built.idempotency_key, "the key is derived again, never taken as sent");
  assert.equal(received.envelope.trace_id, built.trace_id);
  // The same fact as a native body has the same key.
  const nativeOut = normalizeReviewServiceEvent(native(), { received_at: "2026-11-11T03:00:00.000Z" });
  assert.ok("envelope" in nativeOut && nativeOut.envelope.idempotency_key === built.idempotency_key);
  assert.throws(() => buildReviewCreatedEvent({ review: { id: "x" }, created_by: { kind: "agent", name: "a" }, created_at: "2026-11-10T00:00:00Z" }), /review.created: review.id must be a review UUID/);
  const foreign = normalizeReviewServiceEvent({ ...sent, source: { kind: "service", service: "other" } }, { received_at: "x" });
  assert.ok("error" in foreign && /from review-service/.test(foreign.error));
  const old = normalizeReviewServiceEvent({ ...sent, schema_version: "miadi.hooks.v0" }, { received_at: "x" });
  assert.ok("error" in old && /schema_version/.test(old.error));
});
