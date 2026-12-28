/**
 * A person's token on the Tide annotate routes (Episode 339, 2026-09-21).
 *
 * The claim: a person who holds `tide_annotate` (given to them alone in
 * /admin → Additional permissions) may fetch and mark a reply without being an
 * admin, and the mark carries their own name. A person without it is refused
 * even over loopback, and a body author naming someone else is refused. The
 * legacy paths (writer token, reader token, no token) answer exactly as in
 * tests/annotate-routes.test.mjs.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the
 * wheel is a stub that answers their nodes. Doc and pane validation (400) is
 * the proof a request passed the gate: no plannotator binary is run.
 *
 * Run: node --experimental-strip-types --test tests/annotate-person-grant.test.mjs
 */
import { test, before } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { seatHolderIs } from "./helpers/factory-seat.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-person-grant-writer0000"
const READER = "test-reader-token-person-grant-reader0000"
const MIA = "node:human:test:mia"
const GUEST = "node:human:test:guest"
const COURIER = "node:human:test:courier"
const STARTER = "node:human:test:starter"

let markRoute, resolveRoute, marksRoute, exportRoute, deliverRoute, grants, identity, viewer
/**
 * A reply is the factory account's: the person under test holds that account, so the permissions
 * of jgwill/Miadi#1106 decide for their own seat (jgwill/Miadi#1165). The last test is the other case.
 */
const seat = (id) => seatHolderIs(id, viewer)
let miaToken, guestToken, courierToken, starterToken

function person(id, name, role, extra = {}) {
  return { id, name, type: "human", metadata: { kind: "person", role, api_access: true, ...extra }, created_at: "2026-09-21T00:00:00.000Z", updated_at: "2026-09-21T00:00:00.000Z" }
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-identity-"))
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  miaToken = (await store.issue(MIA, "test")).token
  guestToken = (await store.issue(GUEST, "test")).token
  courierToken = (await store.issue(COURIER, "test")).token
  starterToken = (await store.issue(STARTER, "test")).token
  globalThis.__testWheelNodes = {
    [MIA]: person(MIA, "Mia", "ceremony_facilitator", { grants: ["tide_annotate", "not_a_permission"] }),
    [GUEST]: person(GUEST, "Guest", "participant"),
    [COURIER]: person(COURIER, "Courier", "participant", { grants: ["tide_deliver"] }),
    [STARTER]: person(STARTER, "Starter", "participant", { grants: ["tide_deliver", "tide_submit"] }),
  }
  markRoute = await importRoute("app/api/tide/annotate/mark/route.ts")
  resolveRoute = await importRoute("app/api/tide/annotate/resolve/route.ts")
  marksRoute = await importRoute("app/api/tide/annotate/marks/route.ts")
  exportRoute = await importRoute("app/api/tide/annotate/export/route.ts")
  deliverRoute = await importRoute("app/api/tide/annotate/deliver/route.ts")
  grants = await importRoute("lib/community/permissions.ts")
  identity = await importRoute("lib/identity.ts")
  viewer = await importRoute("lib/cockpit-viewer.ts")
})

function req(path, { token, body, loopback = false, method = "POST" } = {}) {
  if (loopback) process.env.MIADI_GATE_TRUST_LOOPBACK_HOST = "1"
  else delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const origin = loopback ? "http://localhost:3335" : "https://miadi.example.test"
  const headers = { host: loopback ? "localhost:3335" : "miadi.example.test", "content-type": "application/json" }
  if (!loopback) headers["x-forwarded-for"] = "203.0.113.9"
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`${origin}${path}`, { method, headers, ...(method === "POST" ? { body: JSON.stringify(body ?? {}) } : {}) })
}

const OUTSIDE_ROOT = { doc: "/etc/hostname.md", block: 0, text: "x" }

test("catalog: a person's grants keep known permissions only, sorted, once", () => {
  assert.deepEqual(grants.personGrantsOf({ grants: ["tide_annotate", "create_beats", "tide_annotate", "*", "manage_people", 3] }), ["create_beats", "tide_annotate"])
  assert.deepEqual(grants.personGrantsOf({}), [])
  assert.equal(grants.isGrantable("manage_people"), false)
})

test("identity: a personal grant is honoured by may(); the role alone does not carry it", async () => {
  const mia = await identity.identityFromToken(miaToken)
  assert.deepEqual(mia.grants, ["tide_annotate"])
  assert.equal(await identity.may(mia, "tide_annotate"), true)
  assert.equal(await identity.may(mia, "manage_people"), false)
  const guest = await identity.identityFromToken(guestToken)
  assert.equal(await identity.may(guest, "tide_annotate"), false)
  assert.equal(await identity.may(guest, "create_beats"), true)
})

test("mark: a person with the grant passes the gate, from outside, with no writer token", async () => {
  seat(MIA)
  const res = await markRoute.POST(req("/api/tide/annotate/mark", { token: miaToken, body: OUTSIDE_ROOT }))
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /vessel root|not found/)
})

test("mark: a body author naming someone else is refused for a person's token", async () => {
  seat(MIA)
  const res = await markRoute.POST(req("/api/tide/annotate/mark", { token: miaToken, body: { ...OUTSIDE_ROOT, author: { id: "william@gaia", name: "William" } } }))
  assert.equal(res.status, 409)
  assert.match((await res.json()).error, /Mia/)
})

test("mark: a body author that is the token's own person is accepted", async () => {
  seat(MIA)
  const res = await markRoute.POST(req("/api/tide/annotate/mark", { token: miaToken, body: { ...OUTSIDE_ROOT, author: { id: MIA, name: "Mia" } } }))
  assert.equal(res.status, 400)
})

test("mark: a person without the grant is refused, even over loopback", async () => {
  seat(GUEST)
  const res = await markRoute.POST(req("/api/tide/annotate/mark", { token: guestToken, body: OUTSIDE_ROOT, loopback: true }))
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /Annotate agent replies/)
})

test("resolve: a person with the grant passes the gate", async () => {
  seat(MIA)
  const res = await resolveRoute.POST(req("/api/tide/annotate/resolve", { token: miaToken, body: { pane: "--not-a-pane" } }))
  assert.equal(res.status, 400)
})

test("resolve: a person without the grant is refused", async () => {
  seat(GUEST)
  const res = await resolveRoute.POST(req("/api/tide/annotate/resolve", { token: guestToken, body: { pane: "--not-a-pane" } }))
  assert.equal(res.status, 403)
})

test("marks: a person with the grant reads; a doc outside the vessel root is refused", async () => {
  seat(MIA)
  const r = req("/api/tide/annotate/marks?doc=%2Fetc%2Fhostname.md", { token: miaToken, method: "GET" })
  const res = await marksRoute.GET(Object.assign(r, { nextUrl: new URL(r.url) }))
  assert.equal(res.status, 400)
})

test("export: the review a delivery would paste is read with the marks' gate, never outside the vessel root", async () => {
  const get = (token) => {
    const r = req("/api/tide/annotate/export?doc=%2Fetc%2Fhostname.md", { token, method: "GET" })
    return exportRoute.GET(Object.assign(r, { nextUrl: new URL(r.url) }))
  }
  seat(MIA)
  assert.equal((await get(miaToken)).status, 400, "a person with the grant passes the gate; the doc is refused")
  seat(GUEST)
  assert.equal((await get(guestToken)).status, 403, "a person without the grant is refused")
  assert.equal((await get(undefined)).status, 401)
})

test("legacy paths unchanged: no token 401, reader 401, writer reaches validation", async () => {
  assert.equal((await markRoute.POST(req("/api/tide/annotate/mark", { body: OUTSIDE_ROOT }))).status, 401)
  assert.equal((await markRoute.POST(req("/api/tide/annotate/mark", { token: READER, body: OUTSIDE_ROOT }))).status, 401)
  const w = await markRoute.POST(req("/api/tide/annotate/mark", { token: WRITER, body: { ...OUTSIDE_ROOT, author: { id: "test@gate", name: "Test" } } }))
  assert.equal(w.status, 400)
})

// ─── deliver: pasting and pressing Enter are granted separately ─────────────

const DELIVER = { pane: "%99999", doc: "/etc/hostname.md" }

test("deliver: annotating alone does not let a person deliver", async () => {
  seat(MIA)
  const res = await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: miaToken, body: DELIVER, loopback: true }))
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /Deliver marks to agents/)
})

test("deliver: tide_deliver passes the gate without Enter", async () => {
  seat(COURIER)
  const res = await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: courierToken, body: DELIVER }))
  assert.equal(res.status, 400)
})

test("deliver: pressing Enter also needs tide_submit", async () => {
  seat(COURIER)
  const res = await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: courierToken, body: { ...DELIVER, submit: true } }))
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /does not hold "Press Enter in a pane"/)
})

test("deliver: tide_deliver and tide_submit together pass the gate with Enter", async () => {
  seat(STARTER)
  const res = await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: starterToken, body: { ...DELIVER, submit: true } }))
  assert.equal(res.status, 400)
})

test("deliver: legacy writer token unchanged; no token 401", async () => {
  assert.equal((await deliverRoute.POST(req("/api/tide/annotate/deliver", { body: DELIVER }))).status, 401)
  assert.equal((await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: WRITER, body: DELIVER }))).status, 400)
})

// ─── the account's seat comes first (jgwill/Miadi#1165) ──────────────────────

test("a person with no seat on the factory's account and no relation toward its holder reaches no reply, whatever they hold", async () => {
  // Guest holds the account. Mia holds tide_annotate and Starter holds tide_deliver and tide_submit:
  // neither permission reaches another person's sessions (M6 D2). The answer is the one for a
  // session that does not exist.
  seat(GUEST)
  const mark = await markRoute.POST(req("/api/tide/annotate/mark", { token: miaToken, body: OUTSIDE_ROOT }))
  assert.equal(mark.status, 404)
  assert.deepEqual(await mark.json(), { error: "No such session." })
  assert.equal((await resolveRoute.POST(req("/api/tide/annotate/resolve", { token: miaToken, body: { pane: "--not-a-pane" } }))).status, 404)
  assert.equal((await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: starterToken, body: { ...DELIVER, submit: true } }))).status, 404)
  // The writer token names no person: it is the service's own caller, as before.
  assert.equal((await deliverRoute.POST(req("/api/tide/annotate/deliver", { token: WRITER, body: DELIVER }))).status, 400)
})
