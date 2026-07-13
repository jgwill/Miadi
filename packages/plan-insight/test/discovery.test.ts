import assert from "node:assert/strict"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { test } from "node:test"

import {
  planReviewIdempotencyKey,
  validatePlanReviewEvent,
} from "@miadi/hooks-core"

import { discoverPlanInsightPerspectives } from "../src/index"

const options = {
  episodeKey: "ep076",
  source: { system: "miadi-plan-insight", agent: "miette", channel: "local" },
  planPaneId: "ep076:0.0",
}

test("delegates perspective discovery and lifts deterministic validated ready events", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plan-insight-discovery-"))
  try {
    const plans = path.join(root, "session-076", "plans")
    fs.mkdirSync(plans, { recursive: true })
    fs.writeFileSync(path.join(plans, "session_session-076_2607130700.md"), "# plan\n")
    fs.writeFileSync(path.join(plans, "miette_perspective.md"), "🌸 reviewed\n")

    const first = discoverPlanInsightPerspectives(root, options)
    const second = discoverPlanInsightPerspectives(root, options)

    assert.equal(first.length, 1)
    assert.equal(first[0].record.session_id, "session-076")
    assert.deepEqual(first, second)
    assert.deepEqual(validatePlanReviewEvent(first[0].event), {
      valid: true,
      errors: [],
    })
    assert.equal(first[0].validation.valid, true)
    assert.equal(first[0].idempotencyKey, planReviewIdempotencyKey(first[0].event))
    assert.match(first[0].event.event_id, /^evt_plan_insight_discovery_[a-f0-9]{24}$/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test("preserves hooks-core missing-root discovery behavior", () => {
  assert.deepEqual(
    discoverPlanInsightPerspectives("/nonexistent/plan-insight-root", options),
    [],
  )
})
