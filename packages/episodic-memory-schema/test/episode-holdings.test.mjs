import assert from "node:assert/strict"
import test from "node:test"

import {
  EPISODE_HOLDING_KINDS,
  EPISODE_HOLDINGS,
  TRACING_RESOURCES,
  isEpisodeHoldingKind,
  tracingHoldingKind,
} from "../dist/index.js"

test("every holding kind is listed once, in the order of the kinds", () => {
  assert.deepEqual(EPISODE_HOLDINGS.map((h) => h.kind), [...EPISODE_HOLDING_KINDS])
  for (const h of EPISODE_HOLDINGS) assert.ok(h.label.length > 0, h.kind)
})

test("a prompt is held as a prompt, every other tracing resource as a trace", () => {
  for (const resource of TRACING_RESOURCES) {
    assert.equal(tracingHoldingKind(resource), resource === "prompt" ? "prompt" : "trace")
  }
})

test("isEpisodeHoldingKind knows the kinds and nothing else", () => {
  assert.ok(isEpisodeHoldingKind("review"))
  assert.ok(isEpisodeHoldingKind("media"))
  assert.ok(!isEpisodeHoldingKind("reviews"))
  assert.ok(!isEpisodeHoldingKind(undefined))
})
