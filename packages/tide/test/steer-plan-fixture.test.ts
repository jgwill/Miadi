// EP152 gate G5 — the node half of the cross-language steer-plan covenant.
//
// buildSendKeysPlan must reproduce the byte-frozen argv in
// test/fixtures/steer-plan.fixture.json exactly. The python half
// (runtime/tide-runtime/tests/test_tide_covenant_fixtures.py) asserts the same
// fixture against tide_runtime.build_operator_send_plan, prefixed with "tmux".
// Editing the fixture means renegotiating the covenant on BOTH sides.
//
// Fixture paths resolve from process.cwd() — `npm test` runs with the package
// directory as cwd (see the "test" script in package.json).

import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { buildSendKeysPlan } from "../src/client"

interface FixtureCase {
  name: string
  pane: string
  message: string
  submit: boolean
  expected: {
    target: string
    message: string
    submitted: boolean
    literal_command: string[]
    submit_command: string[] | null
  }
}

const fixture = JSON.parse(
  readFileSync(join(process.cwd(), "test", "fixtures", "steer-plan.fixture.json"), "utf8"),
) as {
  cross_language_cases: FixtureCase[]
  ts_normalization_cases: FixtureCase[]
}

test("G5: buildSendKeysPlan reproduces the cross-language fixture argv byte-for-byte", () => {
  for (const c of fixture.cross_language_cases) {
    assert.deepEqual(buildSendKeysPlan(c.pane, c.message, c.submit), c.expected, c.name)
  }
})

test("G5: pane normalization cases (tmux %-prefix, trim, submit:false) match the fixture", () => {
  for (const c of fixture.ts_normalization_cases) {
    assert.deepEqual(buildSendKeysPlan(c.pane, c.message, c.submit), c.expected, c.name)
  }
})
