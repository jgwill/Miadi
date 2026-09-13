/**
 * Fail-closed tests for the two steer routes — jgwill/Miadi#607 finding 2.
 *
 * The finding: both routes served unauthenticated requests outside
 * NODE_ENV=production, warning to console only. Fixed to answer 401 in every
 * environment, with a deliberate local-dev bypass ONLY behind
 * MIADI_STEER_DEV_BYPASS=1 (nowhere set by default) that production ignores.
 *
 * Proven here against the REAL route handlers:
 *   app/api/tide/steer/route.ts
 *   app/api/stc/steer/route.ts
 *
 * Requests are built to pass requireMiadiAuth's loopback admission
 * (MIADI_GATE_TRUST_LOOPBACK_HOST=1 + Host: localhost) so the writer gate —
 * the subject of the finding — is what answers. No test dispatches anything:
 * tide assertions use preview:true (pure plan building) and stc assertions
 * stop at body validation; the stc steering stub throws if ever reached.
 *
 * Run:
 *   node --experimental-transform-types --test tests/steer-fail-closed.test.mjs
 */

import { test, before } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/tracer": "tracer.mjs",
    "@/lib/stc/steering": "stc-steering.mjs",
  },
})

const WRITER = "test-writer-token-jgwill-miadi-607-writer00"
const READER = "test-reader-token-jgwill-miadi-607-reader00"

let tide
let stc

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_GATE_TRUST_LOOPBACK_HOST = "1"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_STEER_DEV_BYPASS
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS

  tide = await importRoute("app/api/tide/steer/route.ts")
  stc = await importRoute("app/api/stc/steer/route.ts")
})

function tideRequest({ token, body } = {}) {
  const headers = { host: "localhost:3335", "content-type": "application/json" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request("http://localhost:3335/api/tide/steer", {
    method: "POST",
    headers,
    body: body ?? JSON.stringify({ pane: "1", message: "hello", preview: true }),
  })
}

function stcRequest({ token, body } = {}) {
  const headers = { host: "localhost:3335", "content-type": "application/json" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request("http://localhost:3335/api/stc/steer", {
    method: "POST",
    headers,
    body: body ?? "{}",
  })
}

// ─── tide/steer ──────────────────────────────────────────────────────────────

test("tide/steer: unauthenticated POST in development answers 401 (fail closed)", async () => {
  const res = await tide.POST(tideRequest())
  assert.equal(res.status, 401)
  const body = await res.json()
  assert.equal(body.error, "Unauthorized")
})

test("tide/steer: reader-tier token is not a writer — 401", async () => {
  const res = await tide.POST(tideRequest({ token: READER }))
  assert.equal(res.status, 401)
})

test("tide/steer: writer token passes the gate (preview plan, nothing sent)", async () => {
  const res = await tide.POST(tideRequest({ token: WRITER }))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.mode, "preview")
})

test("tide/steer: a multi-line message is flattened and planned, not refused", async () => {
  const res = await tide.POST(tideRequest({
    token: WRITER,
    body: JSON.stringify({ pane: "1", message: "After you finish these elements\nyou’ll present\tthe phases\n", preview: true }),
  }))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.mode, "preview")
  const typed = body.result.literal_command.at(-1)
  assert.equal(typed, "After you finish these elements you’ll present the phases")
  assert.equal(/[\u0000-\u001F\u007F]/.test(typed), false)
})

test("tide/steer: a message of only line breaks is still 'message required'", async () => {
  const res = await tide.POST(tideRequest({
    token: WRITER,
    body: JSON.stringify({ pane: "1", message: "\n\r\n\t", preview: true }),
  }))
  assert.equal(res.status, 400)
  assert.equal((await res.json()).error, "message required")
})

test("tide/steer: MIADI_STEER_DEV_BYPASS=1 opens the explicit dev bypass only while set", async () => {
  process.env.MIADI_STEER_DEV_BYPASS = "1"
  try {
    const res = await tide.POST(tideRequest())
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.mode, "preview")
  } finally {
    delete process.env.MIADI_STEER_DEV_BYPASS
  }
  const closedAgain = await tide.POST(tideRequest())
  assert.equal(closedAgain.status, 401)
})

test("tide/steer: production ignores MIADI_STEER_DEV_BYPASS entirely", async () => {
  process.env.MIADI_STEER_DEV_BYPASS = "1"
  process.env.NODE_ENV = "production"
  try {
    const res = await tide.POST(tideRequest())
    assert.equal(res.status, 401)
  } finally {
    process.env.NODE_ENV = "development"
    delete process.env.MIADI_STEER_DEV_BYPASS
  }
})

// ─── stc/steer ───────────────────────────────────────────────────────────────

test("stc/steer: unauthenticated POST in development answers 401 (fail closed)", async () => {
  const res = await stc.POST(stcRequest())
  assert.equal(res.status, 401)
  const body = await res.json()
  assert.equal(body.error, "Unauthorized")
})

test("stc/steer: writer token passes the gate (stops at body validation, no dispatch)", async () => {
  const res = await stc.POST(stcRequest({ token: WRITER }))
  assert.equal(res.status, 400)
  const body = await res.json()
  assert.match(body.message, /bot is required/)
})

test("stc/steer: MIADI_STEER_DEV_BYPASS=1 opens the explicit dev bypass only while set", async () => {
  process.env.MIADI_STEER_DEV_BYPASS = "1"
  try {
    const res = await stc.POST(stcRequest())
    // Past the gate: refused by body validation, not by auth.
    assert.equal(res.status, 400)
  } finally {
    delete process.env.MIADI_STEER_DEV_BYPASS
  }
  const closedAgain = await stc.POST(stcRequest())
  assert.equal(closedAgain.status, 401)
})

test("stc/steer: production ignores MIADI_STEER_DEV_BYPASS entirely", async () => {
  process.env.MIADI_STEER_DEV_BYPASS = "1"
  process.env.NODE_ENV = "production"
  try {
    const res = await stc.POST(stcRequest())
    assert.equal(res.status, 401)
  } finally {
    process.env.NODE_ENV = "development"
    delete process.env.MIADI_STEER_DEV_BYPASS
  }
})
