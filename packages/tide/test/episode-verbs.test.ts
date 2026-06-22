// Verification for @miadi/tide episode-aware verbs.
//
// These verbs load lane topology, checkpoints, resume links, and audio manifest
// metadata from the filesystem. Tests use Episode 077 fixtures.
//
// Run: cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { join, resolve } from "node:path"

import {
  buildEpisodeSteerPlan,
  getResumeLink,
  getAudioManifestLink,
} from "../src/client"

const fixturesDir = resolve(__dirname, "..", "..", "tide-contract", "fixtures", "ep077")

test("buildEpisodeSteerPlan wraps buildSendKeysPlan and adds lane_id", () => {
  const plan = buildEpisodeSteerPlan("planning", "76", "continue", false)
  assert.equal(plan.lane_id, "planning")
  assert.equal(plan.target, "%76")
  assert.equal(plan.message, "continue")
  assert.equal(plan.submitted, false)
  assert.equal(plan.submit_command, null)
})

test("buildEpisodeSteerPlan defaults to submit: true", () => {
  const plan = buildEpisodeSteerPlan("delivery", "42", "completed")
  assert.equal(plan.submitted, true)
  assert.ok(plan.submit_command)
})

test("getResumeLink returns null when RESUME.md is absent", async () => {
  const result = await getResumeLink("/nonexistent/folder")
  assert.equal(result, null)
})

test("getAudioManifestLink returns null when AUDIO-MANIFEST.md is absent", async () => {
  const result = await getAudioManifestLink("/nonexistent/folder")
  assert.equal(result, null)
})

test("buildEpisodeSteerPlan with lane_id and pane normalization", () => {
  // Test that pane targets are normalized (% prefix handled correctly)
  const plan1 = buildEpisodeSteerPlan("perspective", "77", "review", true)
  assert.equal(plan1.lane_id, "perspective")
  assert.equal(plan1.target, "%77")

  const plan2 = buildEpisodeSteerPlan("implementation", "%99", "submit", true)
  assert.equal(plan2.lane_id, "implementation")
  assert.equal(plan2.target, "%99")
})
