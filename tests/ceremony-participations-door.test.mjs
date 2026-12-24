/**
 * The participations door of a ceremony, and the kind of work on opening one
 * (wheel 0.28.0, jgwill/medicine-wheel#198; jgwill/Miadi#1124).
 *
 *   GET  /api/ceremony/<id>/participations   the sessions that take part in it
 *   POST /api/ceremony/<id>/participations   a session's participation, with the diary's write rule
 *   POST /api/circles/<id>/ceremonies and POST /api/ceremony/list accept work_kind from WORK_KINDS
 *
 * Run:
 *   node --experimental-transform-types --test tests/ceremony-participations-door.test.mjs
 *
 * The wheel is a stub in this file that numbers participations as the wheel
 * does (<ceremony>/p<n>). People hold real credentials in a temporary
 * MIADI_IDENTITY_DIR. Nothing here reaches http://127.0.0.1:8040.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-1124-participations"
const T0 = "2026-12-08T12:00:00.000Z"
const MIA = "node:human:1789710466321:95nnhl"
const GERICO = "node:human:1793570069310:y730vf"
const GUILLAUME = "node:human:1789710464906:v02y5m"
const STRANGER = "node:human:1796000000009:strngr"
const CIRCLE = "circle:1796000000000:part01"
const CEREMONY = "f584400b-71d8-415f-a3ea-61064bdee6d4"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })

let server
let store
let door
let circleDoor
let listDoor
const tokens = {}

function reset() {
  store = {
    nodes: new Map(
      [
        person(MIA, "Mia", "ceremony_facilitator"),
        person(GERICO, "Gerico", "participant"),
        person(GUILLAUME, "Guillaume", "admin"),
        person(STRANGER, "Stranger", "participant"),
        circleNode({ id: CIRCLE, name: "Episode 583 Root Circle", intention: "sessions take their place", facilitator_id: MIA }, T0),
      ].map((n) => [n.id, n]),
    ),
    edges: [membershipEdge(MIA, CIRCLE, "facilitator", T0), membershipEdge(GERICO, CIRCLE, "member", T0)],
    ceremonies: new Map([[CEREMONY, { id: CEREMONY, type: "talking_circle", direction: "east", participants: [MIA, GERICO], medicines_used: [], intentions: ["the day's orchestration"], timestamp: T0, circle_id: CIRCLE }]]),
    participations: [],
  }
}

before(async () => {
  reset()
  server = createServer(async (request, response) => {
    const u = new URL(request.url, "http://stub")
    let raw = ""
    for await (const chunk of request) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }
    if (request.method === "GET" && u.pathname === "/api/nodes") return send(200, { nodes: [...store.nodes.values()] })
    if (request.method === "GET" && u.pathname.startsWith("/api/nodes/")) {
      const id = decodeURIComponent(u.pathname.slice("/api/nodes/".length))
      return store.nodes.has(id) ? send(200, { node: store.nodes.get(id) }) : send(404, { error: `Node not found: ${id}` })
    }
    if (request.method === "GET" && u.pathname === "/api/edges") return send(200, { edges: store.edges })
    if (request.method === "GET" && u.pathname.startsWith("/api/ceremonies/")) {
      const id = decodeURIComponent(u.pathname.slice("/api/ceremonies/".length))
      return store.ceremonies.has(id) ? send(200, { ceremony: store.ceremonies.get(id) }) : send(404, { error: "Ceremony not found" })
    }
    if (request.method === "POST" && u.pathname === "/api/ceremonies") {
      const ceremony = { ...body, id: `cer-1124-${store.ceremonies.size + 1}`, timestamp: new Date().toISOString() }
      store.ceremonies.set(ceremony.id, ceremony)
      return send(201, { ceremony })
    }
    if (request.method === "GET" && u.pathname === "/api/participations") {
      const c = u.searchParams.get("ceremony_id")
      const s = u.searchParams.get("session_id")
      const list = store.participations.filter((p) => (!c || p.ceremony_id === c) && (!s || p.session.session_id === s))
      return send(200, { participations: list, count: list.length, matched: list.length, truncated: false })
    }
    if (request.method === "POST" && u.pathname === "/api/participations") {
      if (!store.ceremonies.has(body.ceremony_id)) return send(404, { error: "no ceremony" })
      if (body.origin === "moved" && !body.moved_from) return send(400, { error: "Not a participation" })
      const n = store.participations.filter((p) => p.ceremony_id === body.ceremony_id).length + 1
      const participation = { ...body, id: `${body.ceremony_id}/p${n}`, joined_at: body.joined_at ?? new Date().toISOString() }
      store.participations.push(participation)
      return send(201, { success: true, participation })
    }
    send(404, { error: `stub wheel has no ${request.method} ${u.pathname}` })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  process.env.MIADI_CHRONICLE_MW_URL = `http://127.0.0.1:${server.address().port}`
  delete process.env.MW_API_URL
  delete process.env.MW_API_URL_OVERRIDE
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-participations-"))
  delete process.env.MIADI_CHRONICLE_ROOT
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_FACTORY_PERSON
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ mia: MIA, gerico: GERICO, guillaume: GUILLAUME, stranger: STRANGER })) tokens[name] = (await credentials.issue(id, "test")).token
  door = await importRoute("app/api/ceremony/[id]/participations/route.ts")
  circleDoor = await importRoute("app/api/circles/[id]/ceremonies/route.ts")
  listDoor = await importRoute("app/api/ceremony/list/route.ts")
})

beforeEach(reset)

after(async () => {
  await new Promise((resolve) => server?.close(resolve))
})

const req = (method, path, token, body) =>
  new Request(`http://localhost:3335${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const at = (id) => ({ params: Promise.resolve({ id }) })
const write = (who, body, ceremony = CEREMONY) => door.POST(req("POST", `/api/ceremony/${ceremony}/participations`, tokens[who] ?? who, body), at(ceremony))
const read = (who, ceremony = CEREMONY) => door.GET(req("GET", `/api/ceremony/${ceremony}/participations`, tokens[who] ?? who), at(ceremony))

const P5 = { session: { session_id: "05bddf12-1284-4342-992f-d49743b71d4f", agent: "claude", host: "gaia", tmux: "t8-miadi-chronicle-019-tide-release-2612080708" }, role: "worker", session_type: "T8 on claude", origin: "routed", routing_decision_id: "brief-261208-gaia-tide-0.9.105-release.md", state: "Returned", joined_at: "2026-12-08T12:02Z" }

test("a seated person records a session's participation; the wheel numbers it and the door reads it back", async () => {
  const res = await write("mia", P5)
  assert.equal(res.status, 201)
  const { participation } = await res.json()
  assert.equal(participation.id, `${CEREMONY}/p1`)
  assert.equal(participation.ceremony_id, CEREMONY)
  assert.equal(participation.speaks_as, MIA, "a session speaks as its caller unless named")
  assert.deepEqual(participation.session, P5.session)
  assert.equal(participation.session_type, "T8 on claude")
  assert.equal(participation.routing_decision_id, P5.routing_decision_id)
  assert.equal(participation.joined_at, "2026-12-08T12:02Z")
  const listed = await read("gerico")
  assert.equal(listed.status, 200)
  const body = await listed.json()
  assert.equal(body.count, 1)
  assert.equal(body.participations[0].id, participation.id)
})

test("session_id alone names the session", async () => {
  const res = await write("gerico", { session_id: "303bba26-8cd6-4d0a-9159-f9c6073a84a7", role: "worker", origin: "named", state: "Working" })
  assert.equal(res.status, 201)
  const { participation } = await res.json()
  assert.deepEqual(participation.session, { session_id: "303bba26-8cd6-4d0a-9159-f9c6073a84a7" })
  assert.equal(participation.speaks_as, GERICO)
})

test("the vocabularies and the move rule are checked before the wheel is asked", async () => {
  for (const [body, pattern] of [
    [{ ...P5, role: "observer" }, /role must be one of worker, witness, coordinator, companion/],
    [{ ...P5, origin: "launched" }, /origin must be one of named, default, moved, routed/],
    [{ ...P5, origin: "moved" }, /moved_from/],
    [{ ...P5, moved_from: `${CEREMONY}/p1` }, /only when origin is 'moved'/],
    [{ ...P5, session: {} }, /session_id/],
    [{ ...P5, state: "" }, /state is required/],
  ]) {
    const res = await write("mia", body)
    assert.equal(res.status, 400, JSON.stringify(body))
    assert.match((await res.json()).error, pattern)
  }
  assert.equal(store.participations.length, 0)
})

test("a move is a new participation that names the first, and the first stays", async () => {
  await write("mia", { ...P5, origin: "named", routing_decision_id: undefined })
  const res = await write("mia", { ...P5, origin: "moved", routing_decision_id: undefined, moved_from: `${CEREMONY}/p1`, state: "Working" })
  assert.equal(res.status, 201)
  const { participation } = await res.json()
  assert.equal(participation.id, `${CEREMONY}/p2`)
  assert.equal(participation.moved_from, `${CEREMONY}/p1`)
  const { participations } = await (await read("mia")).json()
  assert.deepEqual(participations.map((p) => [p.id, p.origin, p.state]), [[`${CEREMONY}/p1`, "named", "Returned"], [`${CEREMONY}/p2`, "moved", "Working"]])
})

test("naming whose voice a session carries is an admin's act", async () => {
  const refused = await write("mia", { ...P5, speaks_as: GERICO })
  assert.equal(refused.status, 403)
  assert.equal(store.participations.length, 0)
  const admitted = await write("guillaume", { ...P5, speaks_as: GERICO })
  assert.equal(admitted.status, 201)
  assert.equal((await admitted.json()).participation.speaks_as, GERICO)
  const writer = await write(WRITER, { ...P5, speaks_as: MIA })
  assert.equal(writer.status, 201)
})

test("a session is never written as a node that is nobody's", async () => {
  store.nodes.get(GERICO).metadata.status = "deactivated"
  for (const speaks_as of ["node:agent:0:nobody", CIRCLE, GERICO]) {
    const refused = await write("guillaume", { ...P5, speaks_as })
    assert.equal(refused.status, 400, speaks_as)
    assert.match((await refused.json()).error, /names no active person or agent/)
  }
  assert.equal(store.participations.length, 0)
})

test("a person who cannot read the ceremony neither reads nor writes its participations", async () => {
  assert.equal((await read("stranger")).status, 403)
  assert.equal((await write("stranger", P5)).status, 403)
  assert.equal(store.participations.length, 0)
})

test("an unknown ceremony answers 404", async () => {
  assert.equal((await read("mia", "no-such-ceremony")).status, 404)
  assert.equal((await write("mia", P5, "no-such-ceremony")).status, 404)
})

test("opening a ceremony in a circle carries its kind of work, from WORK_KINDS only", async () => {
  const open = (body) => circleDoor.POST(req("POST", `/api/circles/${CIRCLE}/ceremonies`, tokens.mia, body), at(CIRCLE))
  const opened = await open({ intention: "build the participations door", work_kind: "software_development" })
  assert.equal(opened.status, 201)
  assert.equal((await opened.json()).ceremony.work_kind, "software_development")
  const before = store.ceremonies.size
  const refused = await open({ intention: "x", work_kind: "gardening" })
  assert.equal(refused.status, 400)
  assert.match((await refused.json()).error, /work_kind must be one of software_development/)
  assert.equal(store.ceremonies.size, before)
  const plain = await open({ intention: "a ceremony with no kind named" })
  assert.equal((await plain.json()).ceremony.work_kind, undefined)
})

test("POST /api/ceremony/list carries work_kind too, from WORK_KINDS only", async () => {
  const create = (body) => listDoor.POST(req("POST", "/api/ceremony/list", WRITER, body))
  const created = await create({ type: "opening", direction: "east", work_kind: "software_development" })
  assert.equal(created.status, 201)
  assert.equal((await created.json()).created.work_kind, "software_development")
  const refused = await create({ type: "opening", direction: "east", work_kind: 7 })
  assert.equal(refused.status, 400)
})
