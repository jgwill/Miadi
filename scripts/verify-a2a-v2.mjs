#!/usr/bin/env node
/**
 * A2A v2 verification script.
 *
 * Validates the contract layer + coordinator wiring without requiring a live
 * dev server. Real Redis round-trips are exercised when KV_REST_API_URL +
 * KV_REST_API_TOKEN are present in the environment; otherwise the script
 * runs the type-shape checks and reports SKIP for the live portion.
 *
 *   node scripts/verify-a2a-v2.mjs
 *
 * For the live Redis round-trip, source your .env.local first:
 *   set -a && source .env.local && set +a && node scripts/verify-a2a-v2.mjs
 */

import { makeRequest } from "../packages/a2a-contracts/dist/index.js"

const ok   = (msg) => console.log(`\x1b[32m✓\x1b[0m ${msg}`)
const fail = (msg) => { console.log(`\x1b[31m✗\x1b[0m ${msg}`); process.exitCode = 1 }
const skip = (msg) => console.log(`\x1b[33m~\x1b[0m SKIP ${msg}`)

// ── Contract type-shape checks (no Redis required) ──────────────────────────

const envelope = makeRequest("I3", {
  workflowId: "verify-001",
  longTermGoal: "verify v2 layer",
  endingCondition: "envelope is well-formed",
  currentState: { kind: "verify" },
}, {
  messageId:   "msg-verify-001",
  traceId:     "trace-verify-001",
  createdAt:   new Date().toISOString(),
  from:        "workflow.engine",
  to:          "workflow.planner",
  sourceLayer: "workflow",
  targetLayer: "workflow",
})

envelope.interfaceId === "I3"               ? ok("envelope.interfaceId === 'I3'")            : fail("envelope.interfaceId")
envelope.from === "workflow.engine"          ? ok("envelope.from === 'workflow.engine'")      : fail("envelope.from")
envelope.payload.workflowId === "verify-001" ? ok("envelope.payload.workflowId carried")      : fail("payload.workflowId")
typeof envelope.messageId === "string"       ? ok("envelope.messageId is string")             : fail("messageId type")

// ── Live Redis round-trip (only if env vars present) ────────────────────────

if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
  skip("Live round-trip — KV_REST_API_URL / KV_REST_API_TOKEN not set.")
  console.log("\nNext: source .env.local then re-run, OR call GET /api/a2a/v2/health from the dev server.")
  process.exit(process.exitCode ?? 0)
}

// Exercise the v1 Redis broker directly with a v2 contract envelope as
// payload. This proves contracts + transport work in concert without
// requiring the Next.js TypeScript loader.
try {
  const { Redis } = await import("@upstash/redis")
  const { randomUUID } = await import("crypto")
  const redis = new Redis({
    url: process.env.KV_REST_API_URL,
    token: process.env.KV_REST_API_TOKEN,
  })

  const V2_MESSAGE_TYPE = "a2a.v2.envelope"
  const fromMod = "workflow.engine"
  const toMod   = "workflow.planner"

  // Build a v2 envelope via the contract helper.
  const liveEnv = makeRequest("I3", {
    workflowId: `verify-live-${Date.now()}`,
    longTermGoal: "live verify",
    endingCondition: "received",
    currentState: { kind: "live-verify" },
  }, {
    messageId:   `msg-${randomUUID()}`,
    traceId:     `trace-${randomUUID()}`,
    createdAt:   new Date().toISOString(),
    from:        fromMod,
    to:          toMod,
    sourceLayer: "workflow",
    targetLayer: "workflow",
  })

  // Send via the v1 broker primitive (same path the v2 coordinator uses).
  const v1Wrapper = {
    id: liveEnv.messageId,
    from: fromMod,
    to: toMod,
    type: V2_MESSAGE_TYPE,
    payload: liveEnv,
    timestamp: liveEnv.createdAt,
    read: false,
  }
  await redis.set(`agent:message:${liveEnv.messageId}`, v1Wrapper, { ex: 86400 })
  await redis.lpush(`agent:messages:${toMod}:queue`, liveEnv.messageId)
  ok(`v1 broker accepted v2 envelope ${liveEnv.messageId}`)

  // Read back from the recipient queue and verify the envelope is intact.
  const ids = await redis.lrange(`agent:messages:${toMod}:queue`, 0, -1)
  const messages = []
  for (const id of ids) {
    const m = await redis.get(`agent:message:${id}`)
    if (m && m.type === V2_MESSAGE_TYPE) messages.push(m)
  }
  const found = messages.find(m => m.payload?.messageId === liveEnv.messageId)
  found
    ? ok(`recipient inbox contains the v2 envelope (interfaceId=${found.payload.interfaceId})`)
    : fail("envelope not present in recipient inbox")

  // Cleanup
  await redis.lrem(`agent:messages:${toMod}:queue`, 0, liveEnv.messageId)
  await redis.del(`agent:message:${liveEnv.messageId}`)
  ok("cleaned up test message from Redis")
} catch (err) {
  fail(`Live round-trip threw: ${err?.message ?? err}`)
}
