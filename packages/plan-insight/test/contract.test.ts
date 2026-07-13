import assert from "node:assert/strict"
import { test } from "node:test"

import { deriveIdempotencyKey } from "@miadi/hooks-core"

import {
  PlanInsightError,
  preparePlanInsight,
  type PlanInsightInput,
} from "../src/index"

const input: PlanInsightInput = {
  episodeKey: "ep076",
  planContent: "# Desired outcome\nCreate a truthful plan-insight package.",
  planFilename: "episode-to-pipeline",
  source: { system: "claude-hooks", agent: "miette", channel: "cli" },
  provenance: {
    source_session_id: "ef1b470c-87b2-4e66-b969-fa5e63f830f7",
    trace_id: "ef1b470c-87b2-4e66-b969-fa5e63f830f7",
    plan_pane_id: "ep076:0.0",
    plan_path: "sessions/ef1b470c/plans/episode-to-pipeline.md",
    source_cwd: "workspace",
    repo_root: "Miadi",
  },
  capturedAt: "2026-07-13T07:00:00.000Z",
}

test("prepares deterministic IDs through hooks-core while preserving provenance", () => {
  const before = structuredClone(input)
  const first = preparePlanInsight(input)
  const second = preparePlanInsight(structuredClone(input))
  const expectedKey = deriveIdempotencyKey({
    sessionId: input.provenance.source_session_id,
    agent: input.source.agent ?? input.source.system,
    nativeEvent: "plan-insight.run",
    payload: {
      episode_key: input.episodeKey,
      plan_content: input.planContent,
      plan_filename: input.planFilename,
      provenance: input.provenance,
      source: input.source,
    },
  })

  assert.deepEqual(first, second)
  assert.deepEqual(input, before)
  assert.equal(first.idempotencyKey, expectedKey)
  assert.equal(first.runId, `plan-insight:${expectedKey}`)
  assert.deepEqual(first.provenance, input.provenance)
  assert.deepEqual(first.artifactIds, {
    perspective: `plan-insight:${expectedKey}:perspective`,
    chart: `plan-insight:${expectedKey}:chart`,
    trace: `plan-insight:${expectedKey}:trace`,
    memory: `plan-insight:${expectedKey}:memory`,
  })
})

test("rejects incomplete requests explicitly", () => {
  assert.throws(
    () => preparePlanInsight({ ...input, planContent: "" }),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "request.invalid" &&
      error.stage === "request",
  )
})
