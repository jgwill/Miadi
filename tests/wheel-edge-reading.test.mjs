/**
 * The door to the chronicle wheel (lib/wheel.ts, jgwill/Miadi#1254): one reading of every
 * relation answers the callers that ask together, a write ends that reading, the wait is
 * long enough for a slow tunnel, and a wait cut in the middle of a body answers 504 with words.
 *
 *   node --experimental-transform-types --test tests/wheel-edge-reading.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const EDGES = [
  { id: "a", from_id: "node:human:1", to_id: "circle:1", relationship_type: "member_of", created_at: "2026-12-09T00:00:00Z" },
  { id: "b", from_id: "node:human:2", to_id: "circle:1", relationship_type: "facilitates", created_at: "2026-12-09T00:00:01Z" },
]

/** A wheel that counts what it is asked. `slowBody` holds the end of the edge list back that many ms. */
const fake = { reads: [], writes: 0, failNext: false, slowBody: 0 }
const server = createServer((req, res) => {
  const url = new URL(req.url, "http://wheel")
  if (url.pathname === "/api/edges" && req.method === "GET") {
    fake.reads.push(url.search)
    if (fake.failNext) {
      fake.failNext = false
      res.writeHead(500, { "content-type": "application/json" }).end('{"error":"boom"}')
      return
    }
    const body = JSON.stringify({ edges: EDGES, count: EDGES.length, total: EDGES.length })
    res.writeHead(200, { "content-type": "application/json" })
    if (!fake.slowBody) return void res.end(body)
    res.write(body.slice(0, 10))
    setTimeout(() => res.end(body.slice(10)), fake.slowBody)
    return
  }
  if (url.pathname === "/api/edges" && req.method === "POST") {
    fake.writes++
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ edge: EDGES[0] }))
    return
  }
  res.writeHead(404).end()
})

let wheelMod
let identity
before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  process.env.MIADI_CHRONICLE_MW_URL = `http://127.0.0.1:${server.address().port}`
  delete process.env.MIADI_CHRONICLE_MW_TIMEOUT_MS
  wheelMod = await importRoute("lib/wheel.ts")
  identity = await importRoute("lib/identity.ts")
})
after(() => server.close())

const reset = () => { fake.reads = []; fake.writes = 0; fake.failNext = false; fake.slowBody = 0 }

test("the callers that ask together share one reading of every relation, each with its own list", async () => {
  reset()
  // A write first ends any reading an earlier test left.
  await wheelMod.wheel().edges.create({ from_id: "x", to_id: "y", relationship_type: "knows" })
  fake.reads = []
  const pages = await Promise.all([1, 2, 3, 4].map(() => wheelMod.wheel().edges.list({ limit: "all" })))
  assert.equal(fake.reads.length, 1, "the wheel was asked once")
  for (const page of pages) assert.deepEqual(page.items.map((e) => e.id), ["a", "b"])
  pages[0].items.pop()
  assert.equal(pages[1].items.length, 2, "one caller's list is not another's")
  await wheelMod.wheel().edges.list({ limit: "all" })
  assert.equal(fake.reads.length, 1, "a caller just after is answered by the same reading")
})

test("a filtered or limited list still goes to the wheel", async () => {
  reset()
  await wheelMod.wheel().edges.list({ limit: "all", to: "circle:1" })
  await wheelMod.wheel().edges.list({ limit: 5 })
  assert.deepEqual(fake.reads, ["?to=circle%3A1&limit=all", "?limit=5"])
})

test("a relation written through this door ends the reading", async () => {
  reset()
  await wheelMod.wheel().edges.create({ from_id: "x", to_id: "y", relationship_type: "knows" })
  fake.reads = []
  fake.writes = 0
  await wheelMod.wheel().edges.list({ limit: "all" })
  await wheelMod.wheel().edges.list({ limit: "all" })
  assert.equal(fake.reads.length, 1)
  await wheelMod.wheel().edges.create({ from_id: "node:human:3", to_id: "circle:1", relationship_type: "member_of" })
  await wheelMod.wheel().edges.list({ limit: "all" })
  assert.equal(fake.writes, 1)
  assert.equal(fake.reads.length, 2, "the list after the write is read again")
})

test("a failed reading is not kept", async () => {
  reset()
  await wheelMod.wheel().edges.create({ from_id: "x", to_id: "y", relationship_type: "knows" })
  fake.reads = []
  fake.failNext = true
  await assert.rejects(wheelMod.wheel().edges.list({ limit: "all" }), (err) => err.status === 502)
  const page = await wheelMod.wheel().edges.list({ limit: "all" })
  assert.equal(page.items.length, 2)
  assert.equal(fake.reads.length, 2, "the next caller asks the wheel again")
})

test("the wait is 30 s unless MIADI_CHRONICLE_MW_TIMEOUT_MS names another", () => {
  assert.equal(wheelMod.wheelTimeoutMs({}), 30_000)
  assert.equal(wheelMod.wheelTimeoutMs({ MIADI_CHRONICLE_MW_TIMEOUT_MS: "45000" }), 45_000)
  assert.equal(wheelMod.wheelTimeoutMs({ MIADI_CHRONICLE_MW_TIMEOUT_MS: "nonsense" }), 30_000)
  assert.equal(wheelMod.wheelTimeoutMs({ MIADI_CHRONICLE_MW_TIMEOUT_MS: "0" }), 30_000)
})

test("a wait cut in the middle of the body answers 504 with words, not a bare 500", async () => {
  reset()
  process.env.MIADI_CHRONICLE_MW_TIMEOUT_MS = "200"
  try {
    fake.slowBody = 1_000
    let caught
    try {
      await wheelMod.wheel().edges.list({ limit: "all" })
    } catch (err) {
      caught = err
    }
    assert.ok(caught, "the cut wait is an error")
    assert.equal(caught.name, "TimeoutError")
    const res = identity.wheelFailure(caught, "circle read")
    assert.equal(res.status, 504)
    assert.deepEqual(await res.json(), { error: "The wheel did not finish its answer in time", store: "chronicle-wheel" })
  } finally {
    delete process.env.MIADI_CHRONICLE_MW_TIMEOUT_MS
  }
})

test("a listing answers from the last reading while the wheel is read again; an act waits for it", async () => {
  reset()
  const reach = await importRoute("lib/session-reach.ts")
  await wheelMod.wheel().edges.create({ from_id: "x", to_id: "y", relationship_type: "knows" })
  fake.reads = []
  await reach.viewerRelations("node:human:1")
  assert.equal(fake.reads.length, 1)
  // The clock moves past the reading's freshness only for the moment the listing looks at it:
  // undici keeps its own timers on Date.now.
  const realNow = Date.now
  fake.slowBody = 800
  try {
    const started = realNow()
    Date.now = () => realNow() + 25_000
    const listing = reach.viewerRelations("node:human:1")
    Date.now = realNow
    assert.notEqual(await listing, null)
    assert.ok(realNow() - started < 400, "the listing did not wait for the slow wheel")
    const actStarted = realNow()
    await reach.viewerRelations("node:human:1", { fresh: true })
    assert.ok(realNow() - actStarted >= 600, "an act waited for the wheel")
    // The person's own relations are asked for by name since 0.30.1 (jgwill/medicine-wheel#194).
    assert.deepEqual(fake.reads, Array(3).fill("?from=node%3Ahuman%3A1&kinship_type=reaches-sessions-of&limit=all"))
  } finally {
    Date.now = realNow
    fake.slowBody = 0
  }
})
