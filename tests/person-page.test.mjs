/**
 * lib/person-page.ts: what /people/<id> shows a signed-in reader about one person
 * (jgwill/Miadi#1061). The wheel is a stub; @medicine-wheel/community-identity is the
 * real one, so nodes and membership edges are read exactly as the circle routes read them.
 *
 *   node --experimental-transform-types --test tests/person-page.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "person-page-wheel.mjs" } })

const G = "node:human:1:guil"
const JERRY = "node:human:2:jer"
const AVA = "node:agent:3:ava"
const GONE = "node:human:4:gone"
const person = (id, type, name, status = "active") => ({ id, type, name, metadata: { kind: "person", email: `${name}@example.org`, role: "participant", status } })
const circle = (id, name, extra = {}) => ({ id, type: "circle", name, metadata: { kind: "circle", intention: `Hold ${name}`, facilitator_id: G, circle_type: "ongoing", active: true, created_at: "2026-11-01T00:00:00Z", ...extra } })
const edge = (pid, cid, role = "member") => ({ id: `${pid}-${cid}`, ...membershipEdge(pid, cid, role, "2026-11-01T00:00:00Z") })

globalThis.__personPageTest = {
  nodes: [person(G, "human", "Guillaume"), person(JERRY, "human", "Jerry (Gerico)"), person(AVA, "agent", "Ava"), person(GONE, "human", "Gone", "deactivated"), circle("circle:1:shared", "Episode 575 Root Circle", { episode_path: "2026-11-13-episode-575-x" }), circle("circle:2:theirs", "Jerry's own circle")],
  edges: [edge(G, "circle:1:shared", "facilitator"), edge(JERRY, "circle:1:shared"), edge(JERRY, "circle:2:theirs", "facilitator"), edge(AVA, "circle:2:theirs")],
  ceremonies: [
    { id: "c-old", circle_id: "circle:1:shared", type: "talking_circle", direction: "east", intentions: ["The first sitting"], participants: [G], timestamp: "2026-11-10T10:00:00Z" },
    { id: "c-new", circle_id: "circle:1:shared", type: "talking_circle", direction: "west", intentions: ["The second sitting"], participants: [G, JERRY], timestamp: "2026-11-13T10:00:00Z" },
    { id: "close-old", circle_id: "circle:1:shared", type: "closing", direction: "north", intentions: [], participants: [G], closes: "c-old", timestamp: "2026-11-11T10:00:00Z" },
    { id: "c-private", circle_id: "circle:2:theirs", type: "talking_circle", direction: "south", intentions: ["Not for Guillaume"], participants: [JERRY, AVA], timestamp: "2026-11-14T10:00:00Z" },
  ],
}

let lib
before(async () => {
  lib = await importRoute("lib/person-page.ts")
})

test("a reader sees the name, the being and only the circles both sit in", async () => {
  const page = await lib.personPageOf({ id: G }, JERRY)
  assert.equal(page.name, "Jerry (Gerico)")
  assert.equal(page.being, "human")
  assert.equal(page.self, false)
  assert.deepEqual(page.shared_circles.map((c) => [c.id, c.their_role, c.episode_path]), [["circle:1:shared", "member", "2026-11-13-episode-575-x"]])
  assert.doesNotMatch(JSON.stringify(page), /Jerry's own circle|Not for Guillaume|example\.org|participant/)
})

test("the ceremonies of the shared circles come newest first, closings folded in, both-present marked", async () => {
  const page = await lib.personPageOf({ id: G }, JERRY)
  assert.deepEqual(page.shared_ceremonies.map((c) => [c.id, c.closed, c.both_present]), [["c-new", false, true], ["c-old", true, false]])
})

test("an agent reads as an agent, and nobody in common is an empty list, not an error", async () => {
  const page = await lib.personPageOf({ id: G }, AVA)
  assert.equal(page.being, "agent")
  assert.deepEqual(page.shared_circles, [])
  assert.deepEqual(page.shared_ceremonies, [])
})

test("a deactivated person, a circle and an unknown id are not found", async () => {
  assert.equal(await lib.personPageOf({ id: G }, GONE), null)
  assert.equal(await lib.personPageOf({ id: G }, "circle:1:shared"), null)
  assert.equal(await lib.personPageOf({ id: G }, "node:human:9:none"), null)
})

test("the reader's own page says so", async () => {
  const page = await lib.personPageOf({ id: G }, G)
  assert.equal(page.self, true)
  assert.deepEqual(page.shared_circles.map((c) => [c.id, c.their_role]), [["circle:1:shared", "facilitator"]])
})
