/**
 * Auth + containment tests for the plan-insight routes —
 * jgwill/Miadi#607 finding 1, proven against the REAL handlers:
 *
 *   app/api/session/plan-insight/route.ts            (POST — containment 400)
 *   app/api/session/plan-insight/[job_id]/route.ts   (GET  — reader-tier 401)
 *
 * The GET route previously had NO auth gate at all while echoing up to 50
 * lines per session-context file; it now enforces the same Bearer reader-tier
 * gate the POST always had. The POST now refuses any session_folder outside
 * the sessiondata root(s) with a 400 that does not echo the attempted path.
 *
 * Redis is pointed at a closed local port so the only network the 401/400
 * paths could touch fails instantly if ever reached; generatePerspective is
 * stubbed to throw if a refused request were to slip through to processing.
 *
 * Run:
 *   node --experimental-transform-types --test tests/plan-insight-auth.test.mjs
 */

import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/tracer": "tracer.mjs",
    "@/lib/plan-insight/generatePerspective": "generate-perspective.mjs",
  },
})

const READER = "test-reader-token-jgwill-miadi-607-reader00"
const WRITER = "test-writer-token-jgwill-miadi-607-writer00"

let postRoute
let getRoute
let root
let savedRootEnv

before(async () => {
  process.env.NODE_ENV = "development"
  // A closed port on loopback: any accidental Redis call fails fast, offline.
  process.env.KV_REST_API_URL = "http://127.0.0.1:1"
  process.env.KV_REST_API_TOKEN = "test-kv-token"
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.NEXT_PUBLIC_MIADI_API_TOKEN_READER

  savedRootEnv = process.env.MIADI_SESSIONDATA_ROOT
  root = await fs.mkdtemp(path.join(os.tmpdir(), "miadi607-api-root-"))
  process.env.MIADI_SESSIONDATA_ROOT = root
  await fs.mkdir(path.join(root, "sess-legit"))

  postRoute = await importRoute("app/api/session/plan-insight/route.ts")
  getRoute = await importRoute("app/api/session/plan-insight/[job_id]/route.ts")
})

after(async () => {
  if (savedRootEnv === undefined) delete process.env.MIADI_SESSIONDATA_ROOT
  else process.env.MIADI_SESSIONDATA_ROOT = savedRootEnv
  await fs.rm(root, { recursive: true, force: true })
})

function payload(sessionFolder) {
  return {
    plan_content: "# a plan",
    plan_path: `${sessionFolder}/plans/plan.md`,
    plan_filename: "plan.md",
    session_id: "00000000-0000-4000-8000-000000000607",
    session_folder: sessionFolder,
    source_agent: "test",
  }
}

function postRequest({ token, sessionFolder }) {
  const headers = { "content-type": "application/json" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request("http://localhost:3335/api/session/plan-insight", {
    method: "POST",
    headers,
    body: JSON.stringify(payload(sessionFolder)),
  })
}

function getRequest({ token, jobId = "abc-123" } = {}) {
  const headers = {}
  if (token) headers.authorization = `Bearer ${token}`
  return {
    request: new Request(`http://localhost:3335/api/session/plan-insight/${jobId}`, { headers }),
    ctx: { params: Promise.resolve({ job_id: jobId }) },
  }
}

// ─── GET /api/session/plan-insight/[job_id] — the unauthenticated echo ───────

test("GET job without a token answers 401 (previously answered without any gate)", async () => {
  const { request, ctx } = getRequest()
  const res = await getRoute.GET(request, ctx)
  assert.equal(res.status, 401)
  const body = await res.json()
  assert.equal(body.error, "Unauthorized")
})

test("GET job with a malformed Authorization header answers 401", async () => {
  const { request, ctx } = getRequest({})
  request.headers.set("authorization", "Token not-a-bearer")
  const res = await getRoute.GET(request, ctx)
  assert.equal(res.status, 401)
})

test("GET job with the reader token passes the gate (fails later on backend, never 401)", async () => {
  const { request, ctx } = getRequest({ token: READER })
  const res = await getRoute.GET(request, ctx)
  assert.notEqual(res.status, 401)
  assert.ok([404, 500].includes(res.status), `expected 404/500 past the gate, got ${res.status}`)
})

// ─── POST /api/session/plan-insight — containment ────────────────────────────

test("POST without a token answers 401 (unchanged)", async () => {
  const res = await postRoute.POST(postRequest({ sessionFolder: path.join(root, "sess-legit") }))
  assert.equal(res.status, 401)
})

test("POST with `..` traversal in session_folder answers 400 and does not echo the path", async () => {
  const attempted = path.join(root, "sess-legit", "..", "..", "..", "etc")
  const res = await postRoute.POST(postRequest({ token: READER, sessionFolder: attempted }))
  assert.equal(res.status, 400)
  const text = JSON.stringify(await res.json())
  assert.equal(text.includes(attempted), false, "attempted path must not be echoed back")
  assert.equal(text.includes("/etc"), false, "attempted path must not be echoed back")
  assert.match(text, /sessiondata root/)
})

test("POST with an absolute session_folder outside the root answers 400", async () => {
  const res = await postRoute.POST(postRequest({ token: READER, sessionFolder: "/etc" }))
  assert.equal(res.status, 400)
  const text = JSON.stringify(await res.json())
  assert.equal(text.includes('"/etc"') && !text.includes("sessiondata root"), false)
})

test("POST with a relative session_folder answers 400", async () => {
  const res = await postRoute.POST(postRequest({ token: READER, sessionFolder: "sess-legit" }))
  assert.equal(res.status, 400)
})

test("POST with a legitimate session_folder passes containment (refused only past it, by the offline backend)", async () => {
  const res = await postRoute.POST(
    postRequest({ token: READER, sessionFolder: path.join(root, "sess-legit") }),
  )
  // Containment passed: the request reached the Redis idempotency claim, which
  // fails against the deliberately closed port — a 500, never a 400/401.
  assert.equal(res.status, 500)
})
