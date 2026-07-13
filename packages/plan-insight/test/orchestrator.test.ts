import assert from "node:assert/strict"
import { test } from "node:test"

import {
  planReviewIdempotencyKey,
  validatePlanReviewEvent,
} from "@miadi/hooks-core"

import {
  runPlanInsight,
  type PlanInsightInput,
} from "../src/index"

const input: PlanInsightInput = {
  episodeKey: "ep076",
  planContent: "# Desired outcome\nA plan becomes an accountable perspective and memory.",
  planFilename: "episode-to-pipeline",
  source: { system: "claude-hooks", agent: "miette", channel: "cli" },
  provenance: {
    source_session_id: "session-076",
    trace_id: "trace-076",
    plan_pane_id: "ep076:0.0",
    plan_path: "sessions/session-076/plans/episode-to-pipeline.md",
    source_cwd: "workspace",
  },
  capturedAt: "2026-07-13T07:20:00.000Z",
}

test("orchestrates injected capabilities in order and emits a valid hooks-core ready event", async () => {
  const calls: string[] = []

  const result = await runPlanInsight(input, {
    perspective: async ({ prepared }) => {
      calls.push("perspective")
      return {
        value: { markdown: "🌸 A reviewed perspective grounded in the supplied plan." },
        externalId: "provider-perspective-076",
        provenance: { model: "reviewed-provider" },
        record: {
          session_id: "session-076",
          session_dir: "sessions/session-076",
          perspective_path: "sessions/session-076/plans/miette_perspective.md",
          plan_paths: [input.provenance.plan_path],
          latest_plan_path: input.provenance.plan_path,
          modified_at: input.capturedAt,
        },
      }
    },
    chart: async ({ prepared, perspective }) => {
      calls.push("chart")
      assert.equal(perspective.id, prepared.artifactIds.perspective)
      return {
        value: {
          desiredOutcome: "A plan carried into accountable action.",
          currentReality: "The plan and reviewed perspective now exist.",
          actionSteps: ["Preserve provenance", "Record trace", "Write memory"],
        },
        externalId: "chart-076",
      }
    },
    trace: async ({ prepared, perspective, chart }) => {
      calls.push("trace")
      assert.equal(perspective.id, prepared.artifactIds.perspective)
      assert.equal(chart.id, prepared.artifactIds.chart)
      return {
        value: { traceId: "trace-076", observations: 3 },
        externalId: "langfuse-trace-076",
      }
    },
    memory: async ({ prepared, perspective, chart, trace }) => {
      calls.push("memory")
      assert.equal(perspective.id, prepared.artifactIds.perspective)
      assert.equal(chart.id, prepared.artifactIds.chart)
      assert.equal(trace.id, prepared.artifactIds.trace)
      return {
        value: {
          schemaVersion: "episodic-memory.v1.0" as const,
          episode: {
            sessionId: "session-076",
            openedAt: input.capturedAt,
            charter: { purpose: "Preserve the reviewed plan-insight result." },
          },
          provenance: { sources: [], consentDecisions: [], authorityFlags: [] },
          continuity: { promises: [], facts: [], contradictions: [] },
        },
        externalId: "memory-076",
      }
    },
  })

  assert.deepEqual(calls, ["perspective", "chart", "trace", "memory"])
  assert.equal(result.perspective.id, `${result.runId}:perspective`)
  assert.equal(result.chart.id, `${result.runId}:chart`)
  assert.equal(result.trace.id, `${result.runId}:trace`)
  assert.equal(result.memory.id, `${result.runId}:memory`)
  assert.equal(result.perspective.externalId, "provider-perspective-076")
  assert.equal(result.memory.value.episode.sessionId, "session-076")

  assert.equal(result.perspectiveReadyEvent.event_type, "miadi.miette.perspective.ready")
  assert.equal(
    result.perspectiveReadyEvent.event_id,
    `evt_plan_insight_${result.idempotencyKey.slice(0, 24)}`,
  )
  assert.deepEqual(validatePlanReviewEvent(result.perspectiveReadyEvent), {
    valid: true,
    errors: [],
  })
  assert.equal(
    result.perspectiveReadyIdempotencyKey,
    planReviewIdempotencyKey(result.perspectiveReadyEvent),
  )
  assert.equal(result.perspectiveReadyEvent.provenance?.trace_id, "session-076")
  assert.equal(
    result.perspectiveReadyEvent.provenance?.perspective_path,
    "sessions/session-076/plans/miette_perspective.md",
  )
})
