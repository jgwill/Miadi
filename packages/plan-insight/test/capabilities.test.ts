import assert from "node:assert/strict"
import { test } from "node:test"

import {
  PlanInsightError,
  runPlanInsight,
  type PlanInsightInput,
} from "../src/index"

const input: PlanInsightInput = {
  episodeKey: "ep076",
  planContent: "# Plan\nA real plan requiring injected interpretation.",
  planFilename: "episode-to-pipeline",
  source: { system: "claude-hooks", agent: "miette" },
  provenance: {
    source_session_id: "session-076",
    trace_id: "trace-076",
    plan_pane_id: "ep076:0.0",
    plan_path: "sessions/session-076/plans/episode-to-pipeline.md",
  },
  capturedAt: "2026-07-13T07:10:00.000Z",
}

test("fails before side effects when any required capability is absent", async () => {
  let perspectiveCalls = 0

  await assert.rejects(
    runPlanInsight(input, {
      perspective: async () => {
        perspectiveCalls += 1
        throw new Error("must not be called during preflight")
      },
    }),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "capability.missing" &&
      error.stage === "request" &&
      assert.deepEqual(error.details?.missing, ["chart", "trace", "memory"]) === undefined,
  )

  assert.equal(perspectiveCalls, 0)
})

test("rejects accessor capability registries without executing getters", async () => {
  let getterCalls = 0
  const registry: Record<string, unknown> = {}
  Object.defineProperty(registry, "perspective", {
    enumerable: true,
    get() {
      getterCalls += 1
      return async () => ({ value: "must not run" })
    },
  })

  await assert.rejects(
    runPlanInsight(input, registry as never),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "contract.invalid" &&
      error.stage === "request",
  )
  assert.equal(getterCalls, 0)
})

test("reports a null capability registry as a typed missing-capability failure", async () => {
  await assert.rejects(
    runPlanInsight(input, null as never),
    (error: unknown) =>
      error instanceof PlanInsightError &&
      error.code === "capability.missing" &&
      error.stage === "request" &&
      assert.deepEqual(error.details?.missing, [
        "perspective",
        "chart",
        "trace",
        "memory",
      ]) === undefined,
  )
})
