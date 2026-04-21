/**
 * Unit tests for per-event timeout plumbing in GitHubWebhookHooks.
 *
 * Proves the bug: timeout is hardcoded at 30 000 ms for all events, so
 * `milestone` hooks (which run `miaco decompose run --engine claude`
 * synchronously and routinely exceed 30 s) always log `hook.execute.failed`.
 *
 * Run:
 *   node --experimental-transform-types --test lib/github-webhook-hooks.test.ts
 *
 * Ref: milestone.created replay / hook.execute.failed at ~30088 ms
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import {
  getTimeoutForEvent,
  DEFAULT_HOOK_TIMEOUT_MS,
  EVENT_TIMEOUTS,
} from "./github-webhook-timeouts.ts"

// ── RED (before fix): getTimeoutForEvent / EVENT_TIMEOUTS do not exist yet ───
// These four assertions document the required behaviour; they must go GREEN
// after the production code is wired.

test("milestone event gets a longer timeout than the default", () => {
  const milestoneTimeout = getTimeoutForEvent("milestone")
  const defaultTimeout = getTimeoutForEvent("push")

  assert.ok(
    milestoneTimeout > defaultTimeout,
    `milestone timeout (${milestoneTimeout}) must exceed default (${defaultTimeout})`
  )
})

test("milestone timeout is at least 120 000 ms", () => {
  const milestoneTimeout = getTimeoutForEvent("milestone")
  assert.ok(
    milestoneTimeout >= 120_000,
    `milestone timeout must be >= 120 000 ms, got ${milestoneTimeout}`
  )
})

test("default timeout for non-milestone events remains 30 000 ms", () => {
  for (const event of ["push", "pull_request", "issues", "label", "installation"]) {
    const t = getTimeoutForEvent(event)
    assert.equal(t, 30_000, `event "${event}" should use default 30 000 ms timeout, got ${t}`)
  }
})

test("unknown event falls back to the default timeout", () => {
  const t = getTimeoutForEvent("some_future_event_type")
  assert.equal(t, 30_000, `unknown events must fall back to 30 000 ms, got ${t}`)
})

test("DEFAULT_HOOK_TIMEOUT_MS exported constant equals 30 000", () => {
  assert.equal(DEFAULT_HOOK_TIMEOUT_MS, 30_000)
})

test("EVENT_TIMEOUTS map contains milestone key", () => {
  assert.ok(
    Object.prototype.hasOwnProperty.call(EVENT_TIMEOUTS, "milestone"),
    "EVENT_TIMEOUTS must declare 'milestone'"
  )
})
