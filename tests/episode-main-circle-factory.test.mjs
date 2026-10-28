/**
 * The Miadi Factory holds an episode's Root Circle (jgwill/Miadi#867,
 * Guillaume 2026-10-28: the Root Circle is owned by the system user).
 *
 * Run:
 *   node --experimental-transform-types --test tests/episode-main-circle-factory.test.mjs
 *
 * A stub wheel in this file answers nodes, edges and ceremonies; audits land
 * in a throwaway MIADI_IDENTITY_DIR. Nothing here touches http://127.0.0.1:8040.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const FACTORY = "node:agent:1793200000000:fctry1"
const GUILLAUME = "node:human:1789710464906:v02y5m"
const MIA = "node:human:1789710466321:95nnhl"
const NADIA = "node:human:1793200000001:nadia1"
const EPISODE = "2026-10-28-episode-570-the-factory-holds-the-root-circle"

const person = (id, name, role, type, extra = {}) => ({ id, name, type, metadata: { kind: "person", role, api_access: false, ...extra }, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-01T00:00:00.000Z" })

let store
let server
let url
let dir
let lib
let factoryLib
let circlesRoute
let membersRoute
let circleRoute
const WRITER_TOKEN = "test-writer-token-jgwill-miadi-867-factory"

function reset() {
  store = {
    nodes: new Map(
      [
        person(FACTORY, "Miadi Factory", "integration_ai", "agent", { email: "miadi@sanctuaireagentique.com", github_handle: "miadifactory" }),
        person(GUILLAUME, "Guillaume", "admin", "human"),
        person(MIA, "Mia", "ceremony_facilitator", "human"),
        person(NADIA, "Nadia", "ceremony_facilitator", "human"),
      ].map((n) => [n.id, n]),
    ),
    edges: [],
    ceremonies: [],
    /** A person id whose next seat write the stub refuses, once. */
    refuseSeatOf: null,
  }
}

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "miadi-factory-circle-"))
  server = createServer(async (request, response) => {
    const u = new URL(request.url, "http://stub")
    let raw = ""
    for await (const chunk of request) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }
    const nodeId = u.pathname.startsWith("/api/nodes/") ? decodeURIComponent(u.pathname.slice("/api/nodes/".length)) : null
    if (request.method === "GET" && u.pathname === "/api/nodes") {
      const type = u.searchParams.get("type")
      return send(200, { nodes: [...store.nodes.values()].filter((n) => !type || n.type === type) })
    }
    if (request.method === "GET" && nodeId) return store.nodes.has(nodeId) ? send(200, { node: store.nodes.get(nodeId) }) : send(404, { error: "no node" })
    if (request.method === "POST" && u.pathname === "/api/nodes") {
      const node = { ...body, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }
      store.nodes.set(node.id, node)
      return send(201, { node })
    }
    if (request.method === "DELETE" && nodeId) {
      store.nodes.delete(nodeId)
      return send(200, { removed: true })
    }
    if (request.method === "PATCH" && nodeId) {
      const node = store.nodes.get(nodeId)
      if (!node) return send(404, { error: "no node" })
      const merged = { ...node, ...body, metadata: { ...node.metadata, ...(body.metadata ?? {}) }, updated_at: new Date().toISOString() }
      store.nodes.set(nodeId, merged)
      return send(200, { node: merged })
    }
    if (request.method === "GET" && u.pathname === "/api/edges") return send(200, { edges: store.edges })
    if (request.method === "POST" && u.pathname === "/api/edges") {
      if (store.refuseSeatOf && body.from_id === store.refuseSeatOf) {
        store.refuseSeatOf = null
        return send(500, { error: "stub refuses this seat" })
      }
      store.edges.push(body)
      return send(201, { edge: body })
    }
    if (request.method === "DELETE" && u.pathname === "/api/edges") {
      const [from, to] = [u.searchParams.get("from"), u.searchParams.get("to")]
      store.edges = store.edges.filter((e) => !(e.from_id === from && e.to_id === to))
      return send(200, { removed: true })
    }
    if (request.method === "GET" && u.pathname === "/api/ceremonies") {
      const circle = u.searchParams.get("circle_id")
      return send(200, { ceremonies: store.ceremonies.filter((c) => !circle || c.circle_id === circle) })
    }
    if (request.method === "POST" && u.pathname === "/api/ceremonies") {
      const ceremony = { ...body, id: `cer-${store.ceremonies.length + 1}`, timestamp: new Date().toISOString() }
      store.ceremonies.push(ceremony)
      return send(201, { ceremony })
    }
    send(404, { error: `stub wheel has no ${request.method} ${u.pathname}` })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  url = `http://127.0.0.1:${server.address().port}`
  process.env.MIADI_CHRONICLE_MW_URL = url
  delete process.env.MW_API_URL
  delete process.env.MW_API_URL_OVERRIDE
  process.env.MIADI_IDENTITY_DIR = dir
  process.env.MIADI_CHRONICLE_ROOT = join(dir, "chronicle")
  process.env.MIADI_EPISODE_AUTHOR = "Guillaume"
  process.env.MIADI_EPISODE_SPIRITS = "Mia"
  process.env.MIADI_API_TOKEN_WRITER = WRITER_TOKEN
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  lib = await importRoute("lib/episode-main-circle.ts")
  factoryLib = await importRoute("lib/miadi-factory.ts")
  circlesRoute = await importRoute("app/api/circles/route.ts")
  membersRoute = await importRoute("app/api/circles/[id]/members/route.ts")
  circleRoute = await importRoute("app/api/circles/[id]/route.ts")
})

beforeEach(() => {
  reset()
  process.env.MIADI_FACTORY_PERSON = FACTORY
})

after(async () => {
  await new Promise((resolve) => server?.close(resolve))
  await rm(dir, { recursive: true, force: true })
})

const writer = { system: "writer", person: { id: "system:writer", name: "Miadi (writer token)", role: "admin", being: "agent", status: "active", api_access: false, created_at: "", updated_at: "" } }
const guillaume = { person: { id: GUILLAUME, name: "Guillaume", role: "admin", being: "human", status: "active", api_access: false, created_at: "", updated_at: "" } }
const seatOf = (personId, circleId) => store.edges.find((e) => e.from_id === personId && e.to_id === circleId)
const isFacilitatorSeat = (edge) => Boolean(edge?.obligations?.includes("facilitate"))

test("the Factory's seat is the person MIADI_FACTORY_PERSON names; without it the Factory is system:factory", async () => {
  assert.equal((await factoryLib.factoryIdentity()).person.id, FACTORY)
  delete process.env.MIADI_FACTORY_PERSON
  assert.equal((await factoryLib.factoryIdentity()).person.id, "system:factory")
  process.env.MIADI_FACTORY_PERSON = "node:agent:missing"
  assert.equal((await factoryLib.factoryIdentity()).person.id, "system:factory")
})

test("the Factory opens a Root Circle it holds, the author seated as a facilitator, and is no participant of the ceremony", async () => {
  const hold = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, title: "The Factory holds the Root Circle" })
  assert.equal(hold.state, "opened")
  assert.equal(hold.circle.facilitator_id, FACTORY)
  const node = store.nodes.get(hold.circle.id)
  assert.equal(node.metadata.facilitator_id, FACTORY)
  assert.equal(node.metadata.episode_role, "main")
  assert.ok(isFacilitatorSeat(seatOf(FACTORY, hold.circle.id)))
  assert.ok(isFacilitatorSeat(seatOf(GUILLAUME, hold.circle.id)))
  assert.ok(seatOf(MIA, hold.circle.id) && !isFacilitatorSeat(seatOf(MIA, hold.circle.id)))
  assert.deepEqual(store.ceremonies[0].participants.sort(), [GUILLAUME, MIA].sort())
  assert.deepEqual(store.ceremonies[0].relations_honored, [GUILLAUME])
  const audit = (await readFile(join(dir, "audit.jsonl"), "utf8")).trim().split("\n").map((l) => JSON.parse(l))
  const created = audit.find((a) => a.action === "circle.created")
  assert.equal(created.actor_id, FACTORY)
  assert.equal(created.metadata.facilitator_id, FACTORY)
  assert.equal(created.metadata.seated_facilitator, GUILLAUME)

  const again = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(again.state, "already-open")
  assert.equal(again.circle.handed, undefined)
  assert.equal(store.ceremonies.length, 1)
})

test("a person's call opens it held by the Factory too, the person in a facilitator's seat", async () => {
  const hold = await lib.openEpisodeMainCircle(guillaume, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(hold.state, "opened")
  assert.equal(hold.circle.facilitator_id, FACTORY)
  assert.ok(isFacilitatorSeat(seatOf(GUILLAUME, hold.circle.id)))
})

test("an older Root Circle held by its author is handed to the Factory only when asked, the author kept in a facilitator's seat", async () => {
  delete process.env.MIADI_FACTORY_PERSON
  const before = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(before.circle.facilitator_id, GUILLAUME)
  assert.equal(seatOf(FACTORY, before.circle.id), undefined)

  process.env.MIADI_FACTORY_PERSON = FACTORY
  const unasked = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(unasked.circle.handed, undefined)
  assert.equal(store.nodes.get(before.circle.id).metadata.facilitator_id, GUILLAUME)

  const handed = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, handToFactory: true })
  assert.equal(handed.state, "already-open")
  assert.equal(handed.circle.handed, true)
  assert.equal(handed.circle.facilitator_id, FACTORY)
  assert.equal(store.nodes.get(before.circle.id).metadata.facilitator_id, FACTORY)
  assert.ok(isFacilitatorSeat(seatOf(FACTORY, before.circle.id)))
  assert.ok(isFacilitatorSeat(seatOf(GUILLAUME, before.circle.id)))
  assert.equal(store.edges.filter((e) => e.from_id === GUILLAUME && e.to_id === before.circle.id).length, 1)
  assert.equal(store.ceremonies.length, 1)

  const settled = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, handToFactory: true })
  assert.equal(settled.circle.handed, undefined)
})

test("a circle handed back to a person on purpose stays with them when the door is called to seat a spirit", async () => {
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  // What PATCH /api/circles/<id> {facilitator_id} leaves: the person holds it again.
  const node = store.nodes.get(opened.circle.id)
  store.nodes.set(opened.circle.id, { ...node, metadata: { ...node.metadata, facilitator_id: GUILLAUME } })
  const again = await lib.openEpisodeMainCircle(guillaume, { episodePath: EPISODE, episodeNumber: 570, spirits: ["Mia"] })
  assert.equal(again.circle.handed, undefined)
  assert.equal(store.nodes.get(opened.circle.id).metadata.facilitator_id, GUILLAUME)
})

test("a member who does not facilitate does not hand the circle over, even asking", async () => {
  delete process.env.MIADI_FACTORY_PERSON
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  process.env.MIADI_FACTORY_PERSON = FACTORY
  const mia = { person: { id: MIA, name: "Mia", role: "ceremony_facilitator", being: "agent", status: "active", api_access: false, created_at: "", updated_at: "" } }
  const seen = await lib.openEpisodeMainCircle(mia, { episodePath: EPISODE, episodeNumber: 570, handToFactory: true })
  assert.equal(seen.state, "already-open")
  assert.equal(seen.circle.handed, undefined)
  assert.equal(store.nodes.get(opened.circle.id).metadata.facilitator_id, GUILLAUME)
})

test("a hand-over goes on when the former facilitator's node left the wheel", async () => {
  delete process.env.MIADI_FACTORY_PERSON
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  const node = store.nodes.get(opened.circle.id)
  store.nodes.set(opened.circle.id, { ...node, metadata: { ...node.metadata, facilitator_id: "node:human:gone" } })
  process.env.MIADI_FACTORY_PERSON = FACTORY
  const handed = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, handToFactory: true })
  assert.equal(handed.circle.handed, true)
  assert.equal(seatOf("node:human:gone", opened.circle.id), undefined)
})

test("a Factory call seats the author again when an earlier call never wrote the seat", async () => {
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  // A mint whose seat write failed: the circle and its ceremony exist, the author's seat does not.
  store.edges = store.edges.filter((e) => e.from_id !== GUILLAUME)
  store.ceremonies = []
  const repaired = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(repaired.state, "opened")
  assert.ok(isFacilitatorSeat(seatOf(GUILLAUME, opened.circle.id)))
  assert.ok(store.ceremonies[0].participants.includes(GUILLAUME))
})

test("a MIADI_FACTORY_PERSON the wheel does not answer leaves the circle owed, never held by someone else", async () => {
  process.env.MIADI_FACTORY_PERSON = "node:agent:missing"
  const hold = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(hold.state, "owed")
  assert.match(hold.reason, /MIADI_FACTORY_PERSON/)
  assert.equal([...store.nodes.values()].filter((n) => n.metadata?.kind === "circle").length, 0)
})

test("the last facilitator's seat in a circle the Factory holds is kept; the Factory is no ceremony participant", async () => {
  const circle = { facilitator_id: FACTORY }
  const members = [{ person_id: FACTORY, role: "facilitator" }, { person_id: GUILLAUME, role: "facilitator" }, { person_id: MIA, role: "member" }]
  assert.equal(factoryLib.holdsLastFacilitatorSeat(circle, members, GUILLAUME), true)
  assert.equal(factoryLib.holdsLastFacilitatorSeat(circle, members, MIA), false)
  assert.equal(factoryLib.holdsLastFacilitatorSeat(circle, [...members, { person_id: "node:human:x", role: "facilitator" }], GUILLAUME), false)
  assert.equal(factoryLib.holdsLastFacilitatorSeat({ facilitator_id: GUILLAUME }, members, GUILLAUME), false)
  assert.deepEqual(factoryLib.withoutFactory([FACTORY, GUILLAUME, MIA]), [GUILLAUME, MIA])

  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  const removal = await membersRoute.DELETE(
    new Request(`http://localhost:3335/api/circles/${opened.circle.id}/members?person_id=${encodeURIComponent(GUILLAUME)}`, { method: "DELETE", headers: { authorization: `Bearer ${WRITER_TOKEN}` } }),
    { params: Promise.resolve({ id: opened.circle.id }) },
  )
  assert.equal(removal.status, 409)
  assert.ok(isFacilitatorSeat(seatOf(GUILLAUME, opened.circle.id)))
})

test("POST /api/circles does not open a Root Circle: the episode's door does", async () => {
  const res = await circlesRoute.POST(
    new Request("http://localhost:3335/api/circles", {
      method: "POST",
      headers: { authorization: `Bearer ${WRITER_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify({ name: "Episode 570 Root Circle", intention: "x", episode_path: EPISODE, episode_role: "main" }),
    }),
  )
  assert.equal(res.status, 409)
  assert.match((await res.json()).error, /episodes\/<ref>\/circle/)
  assert.equal([...store.nodes.values()].filter((n) => n.metadata?.kind === "circle").length, 0)
})

test("a circle whose person's seat cannot be written is taken back, never left held by the Factory alone", async () => {
  const nadia = { person: { id: NADIA, name: "Nadia", role: "ceremony_facilitator", being: "human", status: "active", api_access: false, created_at: "", updated_at: "" } }
  store.refuseSeatOf = NADIA
  await assert.rejects(lib.openEpisodeMainCircle(nadia, { episodePath: EPISODE, episodeNumber: 570 }))
  assert.equal([...store.nodes.values()].filter((n) => n.metadata?.kind === "circle").length, 0)
  const retry = await lib.openEpisodeMainCircle(nadia, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(retry.state, "opened")
  assert.ok(isFacilitatorSeat(seatOf(NADIA, retry.circle.id)))
})

test("a Factory call does not seat the host's author in a circle someone else facilitates", async () => {
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, author: "Nadia" })
  assert.ok(isFacilitatorSeat(seatOf(NADIA, opened.circle.id)))
  const later = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570, spirits: ["Mia"] })
  assert.equal(later.state, "already-open")
  assert.equal(seatOf(GUILLAUME, opened.circle.id), undefined)
})

test("an unanswered MIADI_FACTORY_PERSON does not stop a circle a person already holds", async () => {
  delete process.env.MIADI_FACTORY_PERSON
  await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  process.env.MIADI_FACTORY_PERSON = "node:agent:missing"
  const seen = await lib.openEpisodeMainCircle(guillaume, { episodePath: EPISODE, episodeNumber: 570 })
  assert.equal(seen.state, "already-open")
})

test("asking to hand a circle the Factory already holds changes nothing", async () => {
  const opened = await lib.openEpisodeMainCircle(writer, { episodePath: EPISODE, episodeNumber: 570 })
  const again = await lib.openEpisodeMainCircle(guillaume, { episodePath: EPISODE, episodeNumber: 570, handToFactory: true })
  assert.equal(again.circle.handed, undefined)
  assert.equal(store.nodes.get(opened.circle.id).metadata.facilitator_id, FACTORY)
})

test("PATCH /api/circles/<id> does not turn a circle into a Root Circle", async () => {
  const id = "circle:1793200000002:other1"
  store.nodes.set(id, { id, name: "Episode 570 screenwalk circle", type: "circle", metadata: { kind: "circle", intention: "x", facilitator_id: GUILLAUME, circle_type: "ongoing", is_public: false, active: true, episode_path: EPISODE }, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-01T00:00:00.000Z" })
  const res = await circleRoute.PATCH(
    new Request(`http://localhost:3335/api/circles/${id}`, { method: "PATCH", headers: { authorization: `Bearer ${WRITER_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ episode_role: "main" }) }),
    { params: Promise.resolve({ id }) },
  )
  assert.equal(res.status, 409)
  assert.equal(store.nodes.get(id).metadata.episode_role, undefined)
})
