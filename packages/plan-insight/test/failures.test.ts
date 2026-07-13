import assert from "node:assert/strict"
import { test } from "node:test"

import {
  PlanInsightError,
  runPlanInsight,
  type PlanInsightInput,
  type PerspectiveCapabilityOutput,
} from "../src/index"

const input: PlanInsightInput = {
  episodeKey: "ep076",
  planContent: "# Plan\nFailure must remain truthful.",
  planFilename: "failure-contract",
  source: { system: "claude-hooks", agent: "miette" },
  provenance: {
    source_session_id: "session-failure",
    trace_id: "trace-failure",
    plan_pane_id: "ep076:0.0",
    plan_path: "sessions/session-failure/plans/failure-contract.md",
  },
  capturedAt: "2026-07-13T07:30:00.000Z",
}

function perspectiveOutput(): PerspectiveCapabilityOutput<{ markdown: string }> {
  return {
    value: { markdown: "🌸 Real provider output." },
    record: {
      session_id: input.provenance.source_session_id,
      session_dir: "sessions/session-failure",
      perspective_path: "sessions/session-failure/plans/miette_perspective.md",
      plan_paths: [input.provenance.plan_path],
      latest_plan_path: input.provenance.plan_path,
      modified_at: input.capturedAt,
    },
  }
}

test("wraps provider failures with the failing stage and stops later capabilities", async () => {
  const calls: string[] = []
  const providerError = new Error("chart provider unavailable")

  await assert.rejects(
    runPlanInsight(input, {
      perspective: async () => {
        calls.push("perspective")
        return perspectiveOutput()
      },
      chart: async () => {
        calls.push("chart")
        throw providerError
      },
      trace: async () => {
        calls.push("trace")
        return { value: { traceId: "must-not-run" } }
      },
      memory: async () => {
        calls.push("memory")
        throw new Error("must not run")
      },
    }),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "capability.failed" &&
      error.stage === "chart" &&
      error.cause === providerError,
  )

  assert.deepEqual(calls, ["perspective", "chart"])
})

test("reports malformed capability output as a typed contract failure", async () => {
  await assert.rejects(
    runPlanInsight(input, {
      perspective: async () => perspectiveOutput(),
      chart: async () => null as never,
      trace: async () => ({ value: { traceId: "must-not-run" } }),
      memory: async () => {
        throw new Error("must not run")
      },
    }),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "contract.invalid" &&
      error.stage === "chart",
  )
})

test("isolates canonical provenance and IDs from capability mutation", async () => {
  const before = structuredClone(input)

  const result = await runPlanInsight(input, {
    perspective: async (context) => {
      context.input.provenance.source_session_id = "forged-session"
      context.input.provenance.plan_path = "forged/plan.md"
      context.input.source.system = "forged-system"
      context.prepared.artifactIds.chart = "forged-chart-id"
      return perspectiveOutput()
    },
    chart: async ({ input: chartInput, prepared, perspective }) => {
      assert.equal(chartInput.provenance.source_session_id, "session-failure")
      assert.equal(chartInput.provenance.plan_path, input.provenance.plan_path)
      assert.equal(chartInput.source.system, input.source.system)
      assert.equal(prepared.artifactIds.chart, `${prepared.runId}:chart`)
      assert.equal(perspective.id, prepared.artifactIds.perspective)
      return { value: { chart: "canonical" } }
    },
    trace: async () => ({ value: { traceId: "trace-failure" } }),
    memory: async () => ({
      value: {
        schemaVersion: "episodic-memory.v1.0" as const,
        episode: {
          sessionId: input.provenance.source_session_id,
          openedAt: input.capturedAt,
          charter: { purpose: "Preserve canonical provenance." },
        },
        provenance: { sources: [], consentDecisions: [], authorityFlags: [] },
        continuity: { promises: [], facts: [], contradictions: [] },
      },
    }),
  })

  assert.deepEqual(input, before)
  assert.equal(result.chart.id, `${result.runId}:chart`)
  assert.equal(
    result.perspectiveReadyEvent.provenance?.source_session_id,
    input.provenance.source_session_id,
  )
  assert.equal(result.perspectiveReadyEvent.source.system, input.source.system)
})
