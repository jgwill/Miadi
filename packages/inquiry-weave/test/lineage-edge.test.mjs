import { test } from "node:test"
import assert from "node:assert/strict"
import { projectLineageEdge } from "../dist/lineage-edge.js"
import { makeWheel } from "./door-fixtures.mjs"

// The stub pages a bare GET /api/edges at 100 rows and replaces a pair on POST, as the wheel does.
const filler = Array.from({ length: 150 }, (_, i) => ({ from_id: `x:${i}`, to_id: `y:${i}`, relationship_type: "relates_to" }))
const INPUT = { fromNodeId: "chronicle:b", toNodeId: "chronicle:a", relationshipType: "continues_from", description: "b continues a" }

test("an edge past the wheel's first 100 rows is found, not re-posted (jgwill/Miadi#682)", async (t) => {
  const wheel = await makeWheel({ edges: [...filler, { from_id: "chronicle:b", to_id: "chronicle:a", relationship_type: "continues_from" }] })
  t.after(() => wheel.close())
  const outcome = await projectLineageEdge(wheel.url, INPUT)
  assert.equal(outcome.state, "already-present")
  assert.equal(wheel.requests.filter((r) => r.method === "POST").length, 0)
})

test("an edge of another type for the same pair is reported and left as it is", async (t) => {
  const wheel = await makeWheel({ edges: [...filler, { from_id: "chronicle:b", to_id: "chronicle:a", relationship_type: "relates_to" }] })
  t.after(() => wheel.close())
  const outcome = await projectLineageEdge(wheel.url, INPUT)
  assert.equal(outcome.state, "pending")
  assert.match(outcome.error, /already holds a 'relates_to' edge/)
  assert.equal(wheel.store.edges.at(-1).relationship_type, "relates_to")
  assert.equal(wheel.requests.filter((r) => r.method === "POST").length, 0)
})

test("a new edge is created once", async (t) => {
  const wheel = await makeWheel({ edges: filler })
  t.after(() => wheel.close())
  assert.equal((await projectLineageEdge(wheel.url, INPUT)).state, "created")
  assert.equal((await projectLineageEdge(wheel.url, INPUT)).state, "already-present")
  assert.equal(wheel.store.edges.length, 151)
})

test("an edge already on the wheel without words receives the description, once (jgwill/Miadi#702)", async (t) => {
  const wheel = await makeWheel({ edges: [...filler, { from_id: "chronicle:b", to_id: "chronicle:a", relationship_type: "continues_from" }] })
  t.after(() => wheel.close())
  const first = await projectLineageEdge(wheel.url, INPUT)
  assert.equal(first.state, "already-present")
  assert.equal(first.described, true)
  assert.equal(wheel.store.edges.at(-1).description, "b continues a")
  const second = await projectLineageEdge(wheel.url, INPUT)
  assert.equal(second.described, undefined)
  assert.equal(wheel.requests.filter((r) => r.method === "PATCH").length, 1)
  assert.equal(wheel.requests.filter((r) => r.method === "POST").length, 0)
})

test("a wheel that refuses the description leaves the edge standing and says why", async (t) => {
  const wheel = await makeWheel({ edges: [{ from_id: "chronicle:x", to_id: "chronicle:y", relationship_type: "continues_from" }] })
  t.after(() => wheel.close())
  const outcome = await projectLineageEdge(wheel.url, { ...INPUT, fromNodeId: "chronicle:x", toNodeId: "chronicle:y" }, {
    fetchImpl: (url, init) => (init?.method === "PATCH" ? Promise.resolve(new Response(JSON.stringify({ error: "Unrecognized key(s) in object: 'description'" }), { status: 400 })) : fetch(url, init)),
  })
  assert.equal(outcome.state, "already-present")
  assert.match(outcome.note, /HTTP 400 — Unrecognized key/)
})
