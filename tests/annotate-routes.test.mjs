/**
 * Gate contract for the three annotate routes — proven against the REAL handlers,
 * after Mia's mark on the first account (Episode 339): the prose said reader
 * token, the code called the writer-tier gate, and nothing had tested either.
 *
 *   app/api/tide/annotate/resolve/route.ts   writer-tier requireMiadiAuth (as /api/tide/peek)
 *   app/api/tide/annotate/mark/route.ts      writer-tier requireMiadiAuth + author required
 *   app/api/tide/annotate/deliver/route.ts   writer-tier requireMiadiAuth + writer token or tailnet
 *
 * The harness needs no stubs here: these routes import only the gate, the
 * token helper and @miadi/tide — no tracer, no steering chain.
 *
 * Requests either omit the loopback admission (so the token gate answers) or
 * carry it (MIADI_GATE_TRUST_LOOPBACK_HOST=1 + Host: localhost) to reach body
 * validation. No test spawns anything: every request that passes a gate is
 * shaped to fail validation before a process would run (a target that is not a
 * pane, a doc outside the vessel root).
 *
 * Run:
 *   node --experimental-transform-types --test tests/annotate-routes.test.mjs
 */

import { test, before } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

// No stubs: none of the three annotate routes imports @/lib/tracer or any other
// module the harness has to replace. Ilex's clean-checkout run (Mia, 2026-09-12)
// found this file failing before its first assertion because the tracer stub was
// untracked on gaia — a dependency this suite never needed.
registerRouteTestHooks({})

const WRITER = "test-writer-token-annotate-routes-writer00"
const READER = "test-reader-token-annotate-routes-reader00"

let resolveRoute
let markRoute
let deliverRoute

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  delete process.env.MIADI_STEER_DEV_BYPASS
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  resolveRoute = await importRoute("app/api/tide/annotate/resolve/route.ts")
  markRoute = await importRoute("app/api/tide/annotate/mark/route.ts")
  deliverRoute = await importRoute("app/api/tide/annotate/deliver/route.ts")
})

/** A request from outside: no loopback admission, so only a token can open the gate. */
function outside(path, { token, body } = {}) {
  const headers = { host: "miadi.example.test", "content-type": "application/json", "x-forwarded-for": "203.0.113.9" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`https://miadi.example.test${path}`, { method: "POST", headers, body: JSON.stringify(body ?? {}) })
}

/** A request over loopback with the admission declared, so body validation is what answers. */
function loopback(path, { token, body } = {}) {
  process.env.MIADI_GATE_TRUST_LOOPBACK_HOST = "1"
  const headers = { host: "localhost:3335", "content-type": "application/json" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`http://localhost:3335${path}`, { method: "POST", headers, body: JSON.stringify(body ?? {}) })
}

const NOT_A_PANE = { pane: "--not-a-pane" }
const OUTSIDE_ROOT = { doc: "/etc/hostname.md", block: 0, text: "x", author: { id: "test@gate", name: "Test" } }

// ─── resolve ────────────────────────────────────────────────────────────────

test("resolve: no token from outside → 401", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await resolveRoute.POST(outside("/api/tide/annotate/resolve", { body: NOT_A_PANE }))
  assert.equal(res.status, 401)
})

test("resolve: reader-tier token is not enough → 401 (the gate is writer-tier, as on peek)", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await resolveRoute.POST(outside("/api/tide/annotate/resolve", { token: READER, body: NOT_A_PANE }))
  assert.equal(res.status, 401)
})

test("resolve: writer token opens the gate; a target that is not a pane → 400 before anything runs", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await resolveRoute.POST(outside("/api/tide/annotate/resolve", { token: WRITER, body: NOT_A_PANE }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /pane must be a tmux target/)
})

test("resolve: loopback still needs a writer-grade token for the captured transcript", async () => {
  const res = await resolveRoute.POST(loopback("/api/tide/annotate/resolve", { body: NOT_A_PANE }))
  assert.equal(res.status, 401)
  const signed = await resolveRoute.POST(loopback("/api/tide/annotate/resolve", { token: WRITER, body: NOT_A_PANE }))
  assert.equal(signed.status, 400)
})

// ─── mark ───────────────────────────────────────────────────────────────────

test("mark: no token from outside → 401; reader token → 401", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  assert.equal((await markRoute.POST(outside("/api/tide/annotate/mark", { body: OUTSIDE_ROOT }))).status, 401)
  assert.equal((await markRoute.POST(outside("/api/tide/annotate/mark", { token: READER, body: OUTSIDE_ROOT }))).status, 401)
})

test("mark: writer token, no author, no tailnet identity → 400 naming the author", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const { author: _drop, ...noAuthor } = OUTSIDE_ROOT
  const res = await markRoute.POST(outside("/api/tide/annotate/mark", { token: WRITER, body: noAuthor }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /author required/)
})

test("mark: writer token with author; a doc outside the vessel root → 400 before any mark is written", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await markRoute.POST(outside("/api/tide/annotate/mark", { token: WRITER, body: OUTSIDE_ROOT }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /vessel root|doc not found/)
})

test("mark: a malformed author is the same as none", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await markRoute.POST(outside("/api/tide/annotate/mark", { token: WRITER, body: { ...OUTSIDE_ROOT, author: { id: "has space", name: "x" } } }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /author required/)
})

test("mark: a quote may be core's selector; a malformed one → 400 before anything runs (jgwill/Miadi#683)", async () => {
  const { block: _b, ...base } = OUTSIDE_ROOT
  const bad = await markRoute.POST(outside("/api/tide/annotate/mark", { token: WRITER, body: { ...base, quote: { exact: "", prefix: "x" } } }))
  assert.equal(bad.status, 400)
  assert.match((await bad.json()).error, /quote must be exact words/)
  // A well-formed selector passes validation and stops at the document check, as a string quote does.
  const ok = await markRoute.POST(outside("/api/tide/annotate/mark", { token: WRITER, body: { ...base, quote: { exact: "words", prefix: "the ", suffix: " here" } } }))
  assert.equal(ok.status, 400)
  assert.match((await ok.json()).error, /^doc /)
})

// ─── deliver ────────────────────────────────────────────────────────────────

test("deliver: no token from outside → 401; reader token → 401", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const body = { pane: "--not-a-pane", doc: "/etc/hostname.md" }
  assert.equal((await deliverRoute.POST(outside("/api/tide/annotate/deliver", { body }))).status, 401)
  assert.equal((await deliverRoute.POST(outside("/api/tide/annotate/deliver", { token: READER, body }))).status, 401)
})

test("deliver: loopback admission is NOT enough — the writer token is still required", async () => {
  const res = await deliverRoute.POST(loopback("/api/tide/annotate/deliver", { body: { pane: "1", doc: "/etc/hostname.md" } }))
  assert.equal(res.status, 401)
  assert.equal((await res.json()).error, "Unauthorized")
})

test("deliver: writer token opens the gate; a target that is not a pane → 400 before anything runs", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await deliverRoute.POST(outside("/api/tide/annotate/deliver", { token: WRITER, body: { pane: "--not-a-pane", doc: "/etc/hostname.md" } }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /pane must be a tmux target/)
})

test("deliver: writer token, well-formed pane, doc outside the vessel root → 400 (containment before binding)", async () => {
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const res = await deliverRoute.POST(outside("/api/tide/annotate/deliver", { token: WRITER, body: { pane: "%1", doc: "/etc/hostname.md" } }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /vessel root|doc not found/)
})
