import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CANONICAL_EVENTS,
  MENTORSHIP_EVENTS,
  MENTORSHIP_SERVICE,
  mentorshipEventOf,
  mentorshipTraceId,
  normalizeMentorshipEvent,
  SCHEMA_VERSION
} from "../src";

const NOW = Date.parse("2026-11-16T23:30:00.000Z");
const RECEIVED = new Date(NOW).toISOString();
const MENTEE = "3545c4b9-0ef4-4cf8-86de-8e38cf50701a";
const SEAT = "eury/mia/b7b4d16c-3fde-4338-8d41-56315aacc5dc";

// The shape mentor-event.mjs and mentee-watch.mjs send (claude/miadi-mentorship 0.2.0).
const said = (over: Record<string, unknown> = {}) => ({
  specversion: "1.0",
  id: "62661654-4fee-41ef-9696-d4ae03803c57",
  type: "miadi.mentee.said",
  source: SEAT,
  subject: `session:${MENTEE.toUpperCase()}`,
  time: "2026-11-16T23:09:51.174Z",
  datacontenttype: "application/json",
  data: { session_id: MENTEE, mentee_user: "gmusic", prompt_id: "p1", index: 7, count: 7, origin: "pane", chars: 94 },
  ...over
});

const ok = (body: unknown) => {
  const n = normalizeMentorshipEvent(body, { received_at: RECEIVED, now: NOW });
  if ("error" in n) throw new Error(n.error);
  return n.envelope;
};

test("every mentorship event is a canonical event", () => {
  for (const e of MENTORSHIP_EVENTS) assert.ok((CANONICAL_EVENTS as readonly string[]).includes(e), e);
});

test("a mentee.said CloudEvent becomes a service fact traced to the mentee's session", () => {
  const e = ok(said());
  assert.equal(e.schema_version, SCHEMA_VERSION);
  assert.deepEqual(e.source, { kind: "service", service: MENTORSHIP_SERVICE });
  assert.equal(e.canonical_event, "mentee.said");
  assert.equal(e.native_event, "miadi.mentee.said");
  assert.equal(e.session_id, MENTEE);
  assert.equal(e.trace_id, `mentorship:session:${MENTEE}`);
  assert.equal(e.captured_at, RECEIVED);
  assert.match(e.idempotency_key, /^[0-9a-f]{64}$/);
  const ce = mentorshipEventOf(e);
  assert.ok(ce);
  assert.equal(ce.data.chars, 94);
  assert.equal(ce.time, "2026-11-16T23:09:51.174Z");
});

test("the key names the CloudEvent by its source and id, whatever else the delivery carries", () => {
  assert.equal(ok(said()).idempotency_key, ok(said({ data: { chars: 1 } })).idempotency_key);
  assert.notEqual(ok(said()).idempotency_key, ok(said({ id: "another-id" })).idempotency_key);
  assert.notEqual(ok(said()).idempotency_key, ok(said({ source: "gaia/mia/another-seat" })).idempotency_key);
  assert.notEqual(ok(said()).id, ok(said()).id);
});

test("every type of the vocabulary is taken; without a session subject the trace is the seat", () => {
  for (const name of MENTORSHIP_EVENTS) {
    const e = ok(said({ type: `miadi.${name}`, subject: undefined }));
    assert.equal(e.canonical_event, name);
    assert.equal(e.session_id, undefined);
    assert.equal(e.trace_id, mentorshipTraceId({ source: SEAT }));
  }
});

test("attributes the seat does not write are dropped", () => {
  const ce = mentorshipEventOf(ok(said({ extension: "kept nowhere", datacontenttype: undefined })));
  assert.ok(ce);
  assert.equal("extension" in ce, false);
  assert.equal(ce.datacontenttype, "application/json");
});

test("a late event is accepted, one dated ahead of the clock is refused", () => {
  ok(said({ time: "2026-11-09T08:00:00.000Z" }));
  ok(said({ time: "2026-11-16T23:34:00.000Z" }));
  const ahead = normalizeMentorshipEvent(said({ time: "2026-11-16T23:40:00.000Z" }), { received_at: RECEIVED, now: NOW });
  assert.ok("error" in ahead && /ahead/.test(ahead.error));
});

test("what is not a mentorship event of the vocabulary is refused with its reason", () => {
  const cases: Array<[unknown, RegExp]> = [
    [[], /JSON object/],
    [null, /JSON object/],
    [said({ specversion: "0.3" }), /specversion/],
    [said({ type: "review.created" }), /miadi\./],
    [said({ type: "miadi.mentee.shouted" }), /one of/],
    [said({ id: "" }), /id must/],
    [said({ id: "has space" }), /id must/],
    [said({ source: "eury mia" }), /source/],
    [said({ subject: 42 }), /subject/],
    [said({ time: "yesterday" }), /time/],
    [said({ datacontenttype: "text/plain" }), /datacontenttype/],
    [said({ data: ["words"] }), /data/],
    [said({ data: null }), /data/]
  ];
  for (const [body, reason] of cases) {
    const n = normalizeMentorshipEvent(body, { received_at: RECEIVED, now: NOW });
    assert.ok("error" in n, JSON.stringify(body)?.slice(0, 80));
    assert.match(n.error, reason);
  }
});

test("an envelope from another service is not read as a mentorship fact", () => {
  const e = ok(said());
  assert.equal(mentorshipEventOf({ ...e, source: { kind: "service", service: "factory-mail" } }), null);
  assert.equal(mentorshipEventOf({ ...e, canonical_event: "mail.received" }), null);
});
