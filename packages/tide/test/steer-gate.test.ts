// Verification for the steer-layer approval gate (src/steer-gate.ts) — the
// TypeScript port of the Python runtime's 3-part guarded-send gate (EP152
// wave-2 W1). Posture parsing runs against REAL config.yml files written to a
// temp MIADI_HOME (the same yaml.safe_dump shapes tide writes); gate decisions
// run against injected probes.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  STEER_BOUNDARY,
  readNavigatorPosture,
  evaluateSteerGate,
  requireSteerGate,
  trustSteerGateProbes,
  acceptGateOverrides,
} from "../src/steer-gate"
import { TideError } from "../src/errors"

/** Write a config.yml into a fresh fake MIADI_HOME; returns the env to inject. */
function navigatorWith(configYml: string | null): { env: { MIADI_HOME: string }; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-gate-"))
  if (configYml !== null) writeFileSync(join(dir, "config.yml"), configYml)
  return { env: { MIADI_HOME: dir }, cleanup: () => rmSync(dir, { recursive: true, force: true }) }
}

test("posture defaults to observer when config.yml is absent (Python NavigatorConfig default)", () => {
  const { env, cleanup } = navigatorWith(null)
  try {
    const posture = readNavigatorPosture(env)
    assert.equal(posture.mode, "observer")
    assert.match(posture.source, /default: observer/)
  } finally {
    cleanup()
  }
})

test("posture reads mode and controller lease from yaml.safe_dump-shaped config.yml", () => {
  const enabledAt = new Date().toISOString()
  const { env, cleanup } = navigatorWith(
    `controller:\n  enabled_at: '${enabledAt}'\n  ttl_minutes: 30\nmode: controller\n`,
  )
  try {
    const posture = readNavigatorPosture(env)
    assert.equal(posture.mode, "controller")
    assert.equal(posture.enabled_at, enabledAt)
    assert.equal(posture.ttl_minutes, 30)
    assert.equal(posture.expired, undefined)
  } finally {
    cleanup()
  }
})

test("an expired controller lease reads as observer (config.py TTL arithmetic)", () => {
  const stale = new Date(Date.now() - 31 * 60_000).toISOString()
  const { env, cleanup } = navigatorWith(
    `controller:\n  enabled_at: '${stale}'\n  ttl_minutes: 30\nmode: controller\n`,
  )
  try {
    const posture = readNavigatorPosture(env)
    assert.equal(posture.mode, "observer")
    assert.equal(posture.expired, true)
  } finally {
    cleanup()
  }
})

test("ttl_minutes 0 disables expiry; a missing enabled_at with a positive TTL fails closed", () => {
  const stale = new Date(Date.now() - 600 * 60_000).toISOString()
  const noExpiry = navigatorWith(`controller:\n  enabled_at: '${stale}'\n  ttl_minutes: 0\nmode: controller\n`)
  try {
    assert.equal(readNavigatorPosture(noExpiry.env).mode, "controller")
  } finally {
    noExpiry.cleanup()
  }
  const noStamp = navigatorWith(`mode: controller\n`)
  try {
    const posture = readNavigatorPosture(noStamp.env)
    assert.equal(posture.mode, "observer", "controller with no lease stamp must fail closed")
    assert.equal(posture.expired, true)
  } finally {
    noStamp.cleanup()
  }
})

test("an unrecognized mode value reads as unknown (never as controller)", () => {
  const { env, cleanup } = navigatorWith(`mode: banana\n`)
  try {
    assert.equal(readNavigatorPosture(env).mode, "unknown")
  } finally {
    cleanup()
  }
})

test("gate allows only when all three checks pass, and reports every failure at once", async () => {
  const open = await evaluateSteerGate({
    target: "%7",
    resolveTarget: () => true,
    readPosture: () => ({ mode: "controller", source: "test" }),
    isInteractive: () => true,
    env: {},
  })
  assert.equal(open.allowed, true)
  assert.deepEqual(open.reasons, [])
  assert.equal(open.boundary, STEER_BOUNDARY)

  const closed = await evaluateSteerGate({
    target: "%7",
    resolveTarget: () => false,
    readPosture: () => ({ mode: "observer", source: "test" }),
    isInteractive: () => false,
    env: {},
  })
  assert.equal(closed.allowed, false)
  assert.equal(closed.reasons.length, 3, "all three failures reported together")
  assert.match(closed.reasons[0], /not currently resolved/)
  assert.match(closed.reasons[1], /ACTIVE_CONTROLLER/)
  assert.match(closed.reasons[2], /interactive local terminal/)
})

test("TIDE_ALLOW_NON_INTERACTIVE_RUN=1 substitutes for the TTY (approval-fronted services)", async () => {
  const decision = await evaluateSteerGate({
    target: "w1:p2",
    resolveTarget: () => true,
    readPosture: () => ({ mode: "controller", source: "test" }),
    isInteractive: () => false,
    env: { TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" },
  })
  assert.equal(decision.allowed, true)
  assert.equal(decision.non_interactive_override, true)
})

test("a throwing liveness probe counts as unresolved (an unreachable inventory proves nothing)", async () => {
  const decision = await evaluateSteerGate({
    target: "w1:p2",
    resolveTarget: () => {
      throw new Error("socket gone")
    },
    readPosture: () => ({ mode: "controller", source: "test" }),
    isInteractive: () => true,
    env: {},
  })
  assert.equal(decision.allowed, false)
  assert.match(decision.reasons[0], /not currently resolved/)
})

test("acceptGateOverrides: absent → {}, branded → accepted, unbranded → loud refusal (W10a)", () => {
  assert.deepEqual(acceptGateOverrides(undefined), {})

  const branded = trustSteerGateProbes({ isInteractive: () => true })
  assert.equal(acceptGateOverrides(branded), branded)
  // the brand is non-enumerable: JSON round-trips and spreads cannot carry it
  assert.equal(JSON.stringify(branded), JSON.stringify({}), "brand never serializes")
  assert.throws(() => acceptGateOverrides({ ...branded }), TideError, "spread drops the brand")
  assert.throws(
    () => acceptGateOverrides({ env: { TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" } }),
    (err: unknown) => err instanceof TideError && /not branded by trustSteerGateProbes/.test(err.message),
  )
})

test("requireSteerGate throws a TideError naming the boundary and the reasons", async () => {
  await assert.rejects(
    () =>
      requireSteerGate({
        target: "%9",
        resolveTarget: () => true,
        readPosture: () => ({ mode: "observer", source: "test" }),
        isInteractive: () => true,
        env: {},
      }),
    (err: unknown) =>
      err instanceof TideError &&
      /steer gate refused/.test(err.message) &&
      err.message.includes("ACTIVE_CONTROLLER + interactive local TTY required for send") &&
      /tide mode controller/.test(err.message),
  )
})
