// The episode binding stamp — jgwill/Miadi#604, ruled by
// rispecs/voice-episode-binding/voice-episode-binding.spec.md § The Binding
// Record.
//
// WHY THESE CASES. The two ways the binding could quietly go wrong:
//   - written into `metadata` where the caller spread can override it — the
//     exact failure ep302 ruled against; guarded here by asserting the stamp is
//     a pure, server-shaped record the producer assigns top-level;
//   - omitted instead of null when unbound — absence and "belongs to no
//     episode" are different facts, and the negative must be recorded
//     (spec:236).
//
// `produce()` itself is exercised via the app routes (see tsconfig.test.json's
// header for why its import.meta/TTS graph stays out of this CJS harness); the
// stamp it assigns is THIS function, tested directly.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { episodeBindingFor } from "../src/types";

const EPISODE = "2026-08-13-episode-323-an-empty-answer-is-not-an-empty-world";

test("a named episode stamps the full spec-shaped binding", () => {
  const binding = episodeBindingFor(EPISODE, "2026-08-13T17:00:00.000Z");
  assert.ok(binding, "a named episode must bind");
  assert.deepEqual(binding, {
    schemaVersion: 1,
    episode: EPISODE,
    nodeId: `chronicle:${EPISODE}`,
    method: "explicit-ref",
    reason: `caller named episode "${EPISODE}" at publish; folder shape validated by the route`,
    attested: "declared",
    boundAt: "2026-08-13T17:00:00.000Z",
  });
});

test("no episode is an explicit null, never an omission", () => {
  // The producer assigns this return value directly, so null here IS
  // `episode_binding: null` on the wire — written, not omitted (spec:236).
  assert.equal(episodeBindingFor(undefined), null);
  assert.equal(episodeBindingFor(null), null);
  assert.equal(episodeBindingFor(""), null);
  assert.equal(episodeBindingFor("   "), null);
});

test("boundAt defaults to now and is a parseable instant", () => {
  const before = Date.now();
  const binding = episodeBindingFor(EPISODE);
  const after = Date.now();
  assert.ok(binding);
  const at = Date.parse(binding.boundAt);
  assert.ok(at >= before - 1000 && at <= after + 1000, `boundAt ${binding.boundAt} is not now`);
});

test("the reason names what was matched, in words a human can check", () => {
  const binding = episodeBindingFor(EPISODE);
  assert.ok(binding);
  assert.ok(binding.reason.includes(EPISODE), "reason must name the matched folder");
});
