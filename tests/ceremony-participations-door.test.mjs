/**
 * The participations door of a ceremony, and the kind of work on opening one
 * (wheel 0.28.0, jgwill/medicine-wheel#198; jgwill/Miadi#1124).
 *
 *   GET  /api/ceremony/<id>/participations   the sessions that take part in it
 *   POST /api/ceremony/<id>/participations   a session's participation, with the diary's write rule, once per session
 *   PATCH /api/ceremony/<id>/participations  where a session is now, kept as a correction beside its line
 *   GET  /api/participations?session_id=     the ceremonies one session takes part in, those the caller may read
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
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { hostname, tmpdir, uptime } from "node:os"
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
const AGENT = "node:agent:1796000000010:agent1"
const CIRCLE = "circle:1796000000000:part01"
const CEREMONY = "f584400b-71d8-415f-a3ea-61064bdee6d4"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })

let server
let store
let door
let circleDoor
let listDoor
let sessionDoor
const tokens = {}

function reset() {
  store = {
    nodes: new Map(
      [
        person(MIA, "Mia", "ceremony_facilitator"),
        person(GERICO, "Gerico", "participant"),
        person(GUILLAUME, "Guillaume", "admin"),
        person(STRANGER, "Stranger", "participant"),
        { ...person(AGENT, "An Agent", "participant"), type: "agent", metadata: { kind: "person", being: "agent", role: "participant", api_access: false } },
        circleNode({ id: CIRCLE, name: "Episode 583 Root Circle", intention: "sessions take their place", facilitator_id: MIA }, T0),
      ].map((n) => [n.id, n]),
    ),
    edges: [membershipEdge(MIA, CIRCLE, "facilitator", T0), membershipEdge(GERICO, CIRCLE, "member", T0)],
    ceremonies: new Map([[CEREMONY, { id: CEREMONY, type: "talking_circle", direction: "east", participants: [MIA, GERICO], medicines_used: [], intentions: ["the day's orchestration"], timestamp: T0, circle_id: CIRCLE }]]),
    participations: [],
    corrections: [],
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
    if (request.method === "GET" && u.pathname === "/api/ceremonies") {
      const closes = u.searchParams.get("closes")
      const list = [...store.ceremonies.values()].filter((c) => !closes || c.closes === closes)
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (request.method === "POST" && u.pathname === "/api/corrections") {
      const index = store.participations.findIndex((p) => p.id === body.target_id)
      if (index < 0) return send(404, { error: `No participation ${body.target_id}` })
      const { session, ...fields } = body.replacement
      const next = { ...store.participations[index], ...fields, session: { ...store.participations[index].session, ...session } }
      for (const [key, value] of Object.entries(next)) if (value === null) delete next[key]
      store.participations[index] = next
      const correction = { ...body, id: `participation:${body.target_id}/c${store.corrections.length + 1}`, standing: "writer", at: new Date().toISOString() }
      store.corrections.push(correction)
      return send(201, { success: true, correction, current: next, retracted: false })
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
  process.env.MIADI_SESSION_DIR = mkdtempSync(join(tmpdir(), "miadi-sessions-"))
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
  sessionDoor = await importRoute("app/api/participations/route.ts")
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

const P5 = { session: { session_id: "05bddf12-1284-4342-992f-d49743b71d4f", agent: "claude", host: "a-host", tmux: "t8-miadi-chronicle-019-tide-release-2612080708" }, role: "worker", session_type: "T8 on claude", origin: "routed", routing_decision_id: "brief-261208-gaia-tide-0.9.105-release.md", state: "Returned", joined_at: "2026-12-08T12:02Z" }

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
  const refused = await write("stranger", P5)
  assert.equal(refused.status, 403)
  assert.match((await refused.json()).error, /^Your account may not read this ceremony/, "a launcher and a session print the door's words")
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

// --- A session from its start to its end (jgwill/Miadi#1124) ---

const SESSION = "d3d11294-d15b-4e7b-9067-9fdec81bc8e9"
const START = { session: { session_id: SESSION, agent: "claude", host: "a-host", tmux: "t8-a-seat" }, role: "worker", origin: "named", state: "Joined" }
const change = (who, body, ceremony = CEREMONY) => door.PATCH(req("PATCH", `/api/ceremony/${ceremony}/participations`, tokens[who] ?? who, body), at(ceremony))
const ofSession = (who, session = SESSION) => sessionDoor.GET(req("GET", `/api/participations?session_id=${session}`, tokens[who] ?? who))
const close = () => store.ceremonies.set("closing", { id: "closing", type: "closing", direction: "north", participants: [MIA], medicines_used: [], intentions: [], timestamp: T0, circle_id: CIRCLE, closes: CEREMONY })

test("a session that starts again joins once: the door answers the participation it holds", async () => {
  const first = await write("mia", START)
  assert.equal(first.status, 201)
  const again = await write("mia", START)
  assert.equal(again.status, 200)
  const body = await again.json()
  assert.equal(body.existing, true)
  assert.equal(body.participation.id, `${CEREMONY}/p1`)
  assert.equal(store.participations.length, 1)
  assert.equal((await write("gerico", START)).status, 201, "another voice is another participation")
})

test("the end of a session, then its return, change one record and keep why", async () => {
  await write("mia", START)
  const ended = await change("mia", { participation: `${CEREMONY}/p1`, state: "Suspended", left_at: "2026-12-25T18:00:00.000Z", resumption: "claude --resume", reason: "The session ended" })
  assert.equal(ended.status, 200)
  const { participation, changed } = await ended.json()
  assert.equal(changed, true)
  assert.deepEqual([participation.state, participation.left_at, participation.resumption], ["Suspended", "2026-12-25T18:00:00.000Z", "claude --resume"])
  const back = await change("mia", { participation: `${CEREMONY}/p1`, state: "Working", left_at: null, resumption: null, session: { tmux: "t8-another-pane" }, reason: "The session came back" })
  const after = (await back.json()).participation
  assert.deepEqual([after.state, after.left_at, after.resumption, after.session.tmux, after.session.host], ["Working", undefined, undefined, "t8-another-pane", "a-host"])
  assert.deepEqual(store.corrections.map((c) => [c.by, c.reason]), [[MIA, "The session ended"], [MIA, "The session came back"]])
})

test("the same change asked twice is written once", async () => {
  await write("mia", START)
  const end = { participation: `${CEREMONY}/p1`, state: "Suspended", session: { host: "a-host" }, reason: "The session ended" }
  await change("mia", end)
  const again = await change("mia", end)
  assert.equal((await again.json()).changed, false)
  assert.equal(store.corrections.length, 1)
})

test("only the voice it speaks as, or an admin, changes a participation", async () => {
  await write("mia", START)
  const end = { participation: `${CEREMONY}/p1`, state: "Returned", reason: "its work is in the circle" }
  const seated = await change("gerico", end)
  assert.equal(seated.status, 403)
  assert.match((await seated.json()).error, /by the voice it speaks as/)
  const stranger = await change("stranger", { ...end, participation: `${CEREMONY}/p9` })
  assert.equal((await stranger.json()).error, "Forbidden", "a stranger is not told which participations exist")
  assert.equal(store.corrections.length, 0)
  assert.equal((await change("guillaume", end)).status, 200)
})

test("someone who holds no seat any more still ends the session they started", async () => {
  // Written while they were seated. The app shares one reading of every relation for 10 s, so the record is set here.
  store.participations.push({ ...START, id: `${CEREMONY}/p1`, ceremony_id: CEREMONY, speaks_as: STRANGER, joined_at: T0 })
  assert.equal((await read("stranger")).status, 403)
  const ended = await change("stranger", { participation: `${CEREMONY}/p1`, state: "Suspended", reason: "The session ended" })
  assert.equal(ended.status, 200)
  assert.equal(store.corrections[0].by, STRANGER)
})

test("a change says what and why, in the drawn states", async () => {
  await write("mia", START)
  const participation = `${CEREMONY}/p1`
  for (const [body, status, pattern] of [
    [{ state: "Suspended", reason: "x" }, 400, /participation is required/],
    [{ participation, state: "Suspended" }, 400, /reason is required/],
    [{ participation, state: "Finished", reason: "x" }, 400, /state must be one of Proposed, Joined, Working, Waiting, Suspended, Returned, Closed/],
    [{ participation, left_at: 7, reason: "x" }, 400, /left_at is a text/],
    [{ participation, reason: "x" }, 400, /Nothing to change/],
    [{ participation: `${CEREMONY}/p4`, state: "Closed", reason: "x" }, 404, /No participation/],
  ]) {
    const res = await change("mia", body)
    assert.equal(res.status, status, JSON.stringify(body))
    assert.match((await res.json()).error, pattern)
  }
  assert.equal(store.corrections.length, 0)
})

test("a closed ceremony takes no new session, keeps the ones it has, and records what was done before", async () => {
  await write("mia", START)
  close()
  assert.equal((await write("mia", START)).status, 200)
  const refused = await write("mia", { ...START, session: { session_id: "another" } })
  assert.equal(refused.status, 409)
  assert.match((await refused.json()).error, /closed, and takes no new session/)
  assert.equal((await write("mia", { ...START, session: { session_id: "earlier" }, origin: "routed", state: "Returned" })).status, 201)
})

test("reading a ceremony's sessions says whether a session of the reader may join, and why not", async () => {
  assert.deepEqual((await (await read("mia")).json()).can, { join: true })
  close()
  const can = (await (await read("mia")).json()).can
  assert.equal(can.join, false)
  assert.match(can.why, /closed/)
})

test("a session's ceremonies are read from its side, only those the reader may open", async () => {
  await write("mia", START)
  store.ceremonies.set("elsewhere", { ...store.ceremonies.get(CEREMONY), id: "elsewhere", circle_id: undefined, participants: [MIA] })
  await write("mia", START, "elsewhere")
  const mine = await (await ofSession("mia")).json()
  assert.deepEqual(mine.participations.map((p) => p.ceremony_id), [CEREMONY, "elsewhere"])
  const seated = await (await ofSession("gerico")).json()
  assert.deepEqual([seated.count, seated.participations.map((p) => p.ceremony_id)], [1, [CEREMONY]])
  assert.equal((await (await ofSession("stranger")).json()).count, 0)
  assert.equal((await sessionDoor.GET(req("GET", "/api/participations", tokens.mia))).status, 400)
  assert.equal((await sessionDoor.GET(req("GET", `/api/participations?session_id=${SESSION}`, "nobody"))).status, 401)
})

// --- What the ceremony's page says of each session ---

const seatsFor = async (who) => (await (await read(who)).json()).seats
const bind = (session, lines) => {
  mkdirSync(join(process.env.MIADI_SESSION_DIR, session), { recursive: true })
  writeFileSync(join(process.env.MIADI_SESSION_DIR, session, "_terminal_binding.jsonl"), lines.map((line) => JSON.stringify({ event: "session.start", session_id: session, at: T0, ...line })).join("\n") + "\n")
}

test("a session in a person's account is said to be that account's, an agent is said by its name", async () => {
  await write("mia", START)
  await write("guillaume", { ...START, session: { session_id: "an-agents" }, speaks_as: AGENT })
  const seats = await seatsFor("gerico")
  assert.deepEqual(seats[`${CEREMONY}/p1`].who, { name: "Mia", being: "human" })
  assert.deepEqual(seats[`${CEREMONY}/p2`].who, { name: "An Agent", being: "agent" })
})

test("the address names the account: from the record, or for a session of this host from its binding line", async () => {
  await write("mia", { ...START, session: { ...START.session, account: "someone" } })
  await write("mia", { ...START, session: { session_id: "elsewhere-1", host: "a-host", tmux: "t8-no-account" } })
  bind("here-1", [{ user: "someone", host: hostname(), tmux: { session: "t8-first-name" } }, { user: "someone", host: hostname(), tmux: { session: "t8-renamed" } }])
  await write("mia", { ...START, session: { session_id: "here-1", host: hostname(), tmux: "t8-first-name" } })
  const seats = await seatsFor("gerico")
  assert.equal(seats[`${CEREMONY}/p1`].address, "miadi-tmux://someone@a-host:t8-a-seat")
  assert.equal(seats[`${CEREMONY}/p2`].address, undefined, "nothing says in which account it runs")
  assert.equal(seats[`${CEREMONY}/p3`].address, `miadi-tmux://someone@${hostname().split(".")[0].toLowerCase()}:t8-renamed`)
  for (const id of ["p1", "p3"]) assert.equal(seats[`${CEREMONY}/${id}`].opens, false, "being listed opens a session to no one")
})

test("a session of this host that stopped without saying so is said to be gone, from both sides", async () => {
  const started = Date.now() - uptime() * 1000, minute = 60_000
  const before = new Date(started - minute).toISOString(), since = new Date(started + (Date.now() - started) / 2).toISOString()
  const cases = {
    "lost-power": [[{ at: before }], true],
    "came-back": [[{ at: before }, { at: since, source: "resume" }], undefined],
    "ended-unsaid": [[{ at: since }, { at: since, event: "session.end", source: "prompt_input_exit" }], true],
    "runs": [[{ at: since }], undefined],
    "no-line": [null, undefined],
  }
  for (const [session, [lines]] of Object.entries(cases)) {
    if (lines) bind(session, lines)
    await write("mia", { ...START, session: { session_id: session, host: hostname(), tmux: "t8" } })
  }
  bind("of-another-host", [{ at: before }])
  await write("mia", { ...START, session: { session_id: "of-another-host", host: "a-host", tmux: "t8" } })
  const { participations } = await (await read("gerico")).json()
  const gone = Object.fromEntries(participations.map((one) => [one.session.session_id, one.gone]))
  assert.deepEqual(gone, { ...Object.fromEntries(Object.entries(cases).map(([session, [, said]]) => [session, said])), "of-another-host": undefined })
  assert.equal((await (await ofSession("mia", "lost-power")).json()).participations[0].gone, true, "its own voice is told too")
  assert.ok(store.participations.every((one) => !("gone" in one)), "the wheel's record is not changed")
})

test("the folder and the line that brings a session back are told to its own voice and to an admin, to no other reader", async () => {
  await write("mia", { ...START, session: { ...START.session, cwd: "/a/folder", resume_command: "claude --resume x" }, resumption: "claude --resume x" })
  const seen = async (who) => (await (await read(who)).json()).participations[0]
  const other = await seen("gerico")
  assert.deepEqual([other.session.cwd, other.session.resume_command, other.resumption], [undefined, undefined, undefined])
  assert.equal(other.session.tmux, "t8-a-seat")
  for (const who of ["mia", "guillaume"]) assert.equal((await seen(who)).session.cwd, "/a/folder", who)
  const fromItsSide = (await (await ofSession("gerico")).json()).participations[0]
  assert.equal(fromItsSide.session.cwd, undefined)
})

test("a session's own record tells one ceremony from another", async () => {
  await write("mia", START)
  const { ceremonies } = await (await ofSession("gerico")).json()
  assert.deepEqual(ceremonies, { [CEREMONY]: { type: "talking_circle", timestamp: T0, circle: { id: CIRCLE, name: "Episode 583 Root Circle" } } })
})

test("a session stays in the account it started in: a change that names another keeps the first", async () => {
  await write("mia", { ...START, session: { ...START.session, account: "someone" } })
  const only = await change("mia", { participation: `${CEREMONY}/p1`, session: { account: "another" }, reason: "x" })
  assert.equal(only.status, 400)
  const both = await change("mia", { participation: `${CEREMONY}/p1`, state: "Working", session: { account: "another", tmux: "t8-new" }, reason: "x" })
  const { participation } = await both.json()
  assert.deepEqual([participation.state, participation.session.account, participation.session.tmux], ["Working", "someone", "t8-new"])
})
