import test from "node:test";
import assert from "node:assert/strict";
import { MAX_AUDIENCE, outcome, parseAudience } from "../dist/research-delivery.js";

// The audience an owner names is checked before anything changes (jgwill/Miadi#1237).
test("parseAudience: circles by id or address, people by node id, each once", () => {
  assert.deepEqual(parseAudience({ circles: ["miadi-circle://circle:1:a", "circle:1:a", " circle:2:b "], people: ["node:human:1:x", "node:agent:2:y", "node:human:1:x"] }), [
    { circle: "circle:1:a" },
    { circle: "circle:2:b" },
    { person_id: "node:human:1:x" },
    { person_id: "node:agent:2:y" },
  ]);
  assert.deepEqual(parseAudience(undefined), []);
});

test("parseAudience: an episode in any written form is held, never resolved to circles", () => {
  for (const episode of ["miadi-chronicle://590", "miadi-chronicle:590", "chronicle:590", "590", "episode-590", "Episode 590", "ep590", "ep-590"]) {
    assert.throws(() => parseAudience({ circles: [episode] }), (e) => e.code === "held" && /jgwill\/Miadi#1237/.test(e.message), episode);
    assert.throws(() => parseAudience({ people: [episode] }), (e) => e.code === "held", episode);
  }
});

test("parseAudience: a ceremony, a session or a record is not a reader; empty, spaced and too many are refused", () => {
  for (const ref of ["miadi-ceremony:8220d21f-764a-475c-a651-67cae5f15737", "session:abc", "miadi-review:x", "inquiry-artefact:x", "research_artifact:x"]) {
    assert.throws(() => parseAudience({ circles: [ref] }), (e) => e.code === "invalid_input", ref);
  }
  assert.throws(() => parseAudience({ people: [" "] }), (e) => e.code === "invalid_input");
  assert.throws(() => parseAudience({ people: ["two words"] }), (e) => e.code === "invalid_input");
  const many = Array.from({ length: MAX_AUDIENCE + 1 }, (_, i) => `circle:${i}:x`);
  assert.throws(() => parseAudience({ circles: many }), (e) => e.code === "invalid_input");
});

test("outcome: delivered only when each target is held, committed and read back; otherwise partial or not_delivered", () => {
  const share = (t) => ({ ...t, by: { person_id: "o" }, at: "2026-12-08T00:00:00Z" });
  const targets = [{ circle: "c" }, { person_id: "p" }];
  const landed = (target, status = "shared") => ({ target, status, persisted: { state: "landed" } });
  assert.equal(outcome(targets, [landed(targets[0]), landed(targets[1])], [share({ circle: "c" }), share({ person_id: "p" })]).state, "delivered");
  // The door said shared but does not read it back: not delivered for that target.
  assert.equal(outcome(targets, [landed(targets[0]), landed(targets[1])], [share({ circle: "c" })]).state, "partial");
  // Written but not pushed: partial.
  assert.equal(outcome([targets[0]], [{ target: targets[0], status: "shared", persisted: { state: "owed" } }], [share({ circle: "c" })]).state, "partial");
  assert.equal(outcome(targets, [{ target: targets[0], status: "refused" }, { target: targets[1], status: "failed" }], []).state, "not_delivered");
  // A read-back that failed is unknown, never taken as held.
  const unknown = outcome([targets[0]], [landed(targets[0])], { error: "down" });
  assert.equal(unknown.state, "partial");
  assert.equal(unknown.read_back.targets[0].share_active, "unknown");
  // Withdrawn: each target no longer active.
  assert.equal(outcome([targets[0]], [landed(targets[0], "withdrawn")], [{ ...share({ circle: "c" }), withdrawn: { by: { person_id: "o" }, at: "x" } }], true).state, "withdrawn");
  assert.equal(outcome([], [], []).state, "saved_only");
});
