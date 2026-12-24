/**
 * What a person reads of the ceremony they speak in from the companion's phone page (jgwill/Miadi#1197):
 * GET /api/ceremony/<id>/glance, and the one other origin it answers.
 *
 * Run:
 *   node --experimental-transform-types --test tests/ceremony-glance.test.mjs
 *
 * The wheel and phone-capture are stubs in this file. Every name and word in them is invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdirSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" } })

const T0 = "2026-12-08T12:00:00.000Z"
const ANA = "node:human:1789710464906:anaadm"
const BEN = "node:human:1789710466321:benmem"
const CLEO = "node:human:1789710466444:cleoou"
const MIA = "node:agent:1789710466555:miaagt"
const LEFT = "node:human:1789710466666:leftwh"
const CIRCLE = "circle:1796000000000:part01"
const CEREMONY = "22222222-71d8-415f-a3ea-61064bdee6d4"
const QUIET = "33333333-71d8-415f-a3ea-61064bdee6d4"
const PHONE = "https://phone.example:8443"
const INTENTION = "Première phrase. Then everything the river circle gathers for, in more words than one line holds."

const person = (id, name, role, more = {}) => ({ id, name, type: id.split(":")[1], metadata: { kind: "person", role, api_access: false, ...more }, created_at: T0, updated_at: T0 })
const nodes = new Map(
  [
    person(ANA, "Ana", "participant"),
    person(BEN, "Ben", "participant"),
    person(CLEO, "Cleo", "participant"),
    person(MIA, "Mia", "participant", { being: "agent" }),
    circleNode({ id: CIRCLE, name: "The river circle", intention: "a made-up circle", facilitator_id: BEN }, T0),
  ].map((n) => [n.id, n]),
)
const edges = [membershipEdge(BEN, CIRCLE, "facilitator", T0), membershipEdge(MIA, CIRCLE, "member", T0), membershipEdge(ANA, CIRCLE, "member", T0)]
const held = (id, more) => ({ id, type: "talking_circle", direction: "east", participants: [ANA, LEFT], medicines_used: [], intentions: [INTENTION, "And a second reason."], timestamp: T0, circle_id: CIRCLE, ...more })
const ceremonies = [held(CEREMONY), held(QUIET, { participants: [ANA] }), { id: "closing-1", type: "closing", direction: "north", participants: [BEN], medicines_used: [], intentions: ["What the closing says"], timestamp: T0, circle_id: CIRCLE, closes: QUIET }]
const beat = (id, speaker, at, words, origin) => ({ id, ceremonies: [CEREMONY], direction: "east", title: "A turn", description: words, prose: words, speaker, witnesses: [], timestamp: at, ...(origin ? { origin } : {}) })
const beats = [
  beat("beat-2", MIA, "2026-12-08T14:00:00.000Z", "SECRET second words"),
  beat("beat-1", BEN, "2026-12-08T13:00:00.000Z", "SECRET first words"),
  // An answer to a turn is no turn, though it is the latest beat.
  beat("beat-3", ANA, "2026-12-08T15:00:00.000Z", "SECRET answer", { producer: "miadi:turn-response", source_ref: "beat-1", method: "makes-sense" }),
]

const dir = mkdtempSync(join(tmpdir(), "miadi-glance-"))
const tokens = {}
const servers = []
let door
/** What phone-capture's stub says its own address is; null: it answers 500. */
let page
let forget

const listen = async (handle) => {
  const server = createServer((request, response) => {
    handle(new URL(request.url, "http://stub"), (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

before(async () => {
  const wheel = await listen((u, send) => {
    const one = (from) => decodeURIComponent(u.pathname.slice(from.length))
    if (u.pathname === "/api/nodes") return send(200, { nodes: [...nodes.values()] })
    if (u.pathname.startsWith("/api/nodes/")) return nodes.has(one("/api/nodes/")) ? send(200, { node: nodes.get(one("/api/nodes/")) }) : send(404, { error: "Node not found" })
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname === "/api/narrative/beats") return send(200, beats)
    if (u.pathname === "/api/ceremonies") {
      const closes = u.searchParams.get("closes")
      const list = ceremonies.filter((c) => !closes || c.closes === closes)
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) {
      const ceremony = ceremonies.find((c) => c.id === one("/api/ceremonies/"))
      return ceremony ? send(200, { ceremony }) : send(404, { error: "Ceremony not found" })
    }
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  const phone = await listen((u, send) => (page === null ? send(500, {}) : send(u.pathname === "/api/links" ? 200 : 404, { success: true, page })))
  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_API_TOKEN_WRITER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_TRUST_TAILNET_SERVICE"]) delete process.env[name]
  Object.assign(process.env, { MIADI_CHRONICLE_MW_URL: wheel, MIADI_IDENTITY_DIR: join(dir, "identity"), MIADI_PHONE_CAPTURE_URL: phone })
  mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ ana: ANA, cleo: CLEO })) tokens[name] = (await credentials.issue(id, "test")).token
  door = await importRoute("app/api/ceremony/[id]/glance/route.ts")
  const { phonePageOrigin } = await importRoute("lib/phone-page-origin.ts")
  let later = Date.now()
  forget = () => phonePageOrigin((later += 3_600_000)) // past what it keeps, so the stub is asked again
})

beforeEach(async () => {
  page = `${PHONE}/`
  await forget()
})

after(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))
  rmSync(dir, { recursive: true, force: true })
})

/** Asked as a browser does from a page: the sign-in is the cookie, and `origin` the page's address. */
async function glance(who, { id = CEREMONY, origin = PHONE } = {}) {
  const r = await door.GET(
    new Request(`https://miadi.test/api/ceremony/${id}/glance`, { headers: { ...(who ? { cookie: `miadi_identity=${tokens[who]}` } : {}), ...(origin ? { origin } : {}) } }),
    { params: Promise.resolve({ id }) },
  )
  const text = await r.text()
  return { status: r.status, text, body: JSON.parse(text), allowed: r.headers.get("access-control-allow-origin"), credentials: r.headers.get("access-control-allow-credentials"), vary: r.headers.get("vary"), cache: r.headers.get("cache-control") }
}

test("a person of the circle reads its intentions in full, who is seated, and that someone spoke", async () => {
  const { status, body, cache } = await glance("ana")
  assert.equal(status, 200)
  assert.equal(cache, "no-store")
  assert.deepEqual(body.ceremony, { id: CEREMONY, type: "talking_circle", direction: "east", opened: T0, closed: false, intentions: [INTENTION, "And a second reason."] })
  assert.deepEqual(body.circle, { id: CIRCLE, name: "The river circle" })
  assert.deepEqual(body.seated, [
    { name: "Ben", being: "human", facilitates: true },
    { name: "Ana", being: "human", facilitates: false },
    { name: "Mia", being: "agent", facilitates: false },
  ])
  assert.equal(body.unnamed, 1, "a seat whose person left the wheel is counted")
  assert.deepEqual(body.turns, { count: 2, last: { by: "Mia", at: "2026-12-08T14:00:00.000Z" } }, "an answer to a turn is no turn")
})

test("no word of a turn and no id of a person leaves through it", async () => {
  const { text } = await glance("ana")
  assert.doesNotMatch(text, /SECRET|node:/)
  const quiet = await glance("ana", { id: QUIET })
  assert.equal(quiet.body.ceremony.closed, true)
  assert.deepEqual(quiet.body.turns, { count: 0, last: null })
  assert.doesNotMatch(quiet.text, /What the closing says/)
})

test("a visitor and a person outside the circle read nothing of it, and the phone page can tell which", async () => {
  const visitor = await glance(null)
  assert.equal(visitor.status, 401)
  const outside = await glance("cleo")
  assert.equal(outside.status, 403)
  assert.equal(outside.body.reader, "Cleo")
  for (const refused of [visitor, outside]) {
    assert.doesNotMatch(refused.text, /river|Première|Ana|Ben|Mia/)
    assert.deepEqual([refused.allowed, refused.credentials], [PHONE, "true"])
  }
  assert.equal((await glance("ana", { id: "99999999-71d8-415f-a3ea-61064bdee6d4" })).status, 404)
})

test("the phone page's own address is let read, and no other", async () => {
  const from = await glance("ana")
  assert.deepEqual([from.allowed, from.credentials], [PHONE, "true"])
  assert.match(from.vary, /origin/i)
  for (const origin of ["https://phone.example", "https://phone.example:8444", "http://phone.example:8443", "https://elsewhere.example", "null", null]) {
    const other = await glance("ana", { origin })
    assert.deepEqual([other.allowed, other.credentials], [null, null], String(origin))
    assert.match(other.vary, /origin/i)
  }
})

test("while phone-capture names no address, or an unsafe one, no other origin reads", async () => {
  for (const said of [null, "", "http://phone.example:8443", "*", 7]) {
    page = said
    await forget()
    const { status, allowed } = await glance("ana", { origin: typeof said === "string" && said.startsWith("http") ? said : PHONE })
    assert.deepEqual([status, allowed], [200, null], String(said))
  }
})
