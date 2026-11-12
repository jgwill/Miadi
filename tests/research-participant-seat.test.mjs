/**
 * A Research Participant seat in Miadi (jgwill/Miadi#976, rispecs/research-participant/participant-seat.spec.md).
 *
 * The claims: an admin brings in a seat with a person who answers for it, and
 * issues it one credential per connection as a grant. The seat's token opens
 * its own who-am-I and nothing else, unless the connector vouches for a read
 * with MIADI_CONNECTOR_KEY. It holds no permission whatever it is given, never
 * writes, and stops working when its grant is revoked or expires, when the
 * person who answers for it is deactivated, or when its credential has no grant.
 *
 * Credentials are real, in a temporary MIADI_IDENTITY_DIR; the wheel is a stub.
 *
 * Run: node --experimental-transform-types --test tests/research-participant-seat.test.mjs
 */
import { test, before } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-seats.mjs" } })

const WRITER = "test-writer-token-research-participant-976"
const KEY = "test-connector-key-research-participant-976-0123456789"
const OWNER = "node:human:test:guillaume"
const OTHER = "node:human:test:other"

let seats, seat, grants, grant, me, peopleTokens, apiAccess, identity
let ownerToken, otherToken, seatId

function human(id, name, extra = {}) {
  return { id, name, type: "human", metadata: { kind: "person", role: "participant", ...extra }, created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z" }
}

const req = (url, { token, method = "GET", body, attested } = {}) =>
  new Request(`http://miadi.example${url}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(attested ? { "x-miadi-connector-key": attested } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
const params = (p) => ({ params: Promise.resolve(p) })
const json = async (res) => ({ status: res.status, body: await res.json() })

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_CONNECTOR_KEY = KEY
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  process.env.MIADI_IDENTITY_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-seats-"))
  const store = new JsonlCredentialStore(path.join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  ownerToken = (await store.issue(OWNER, "test")).token
  otherToken = (await store.issue(OTHER, "test")).token
  globalThis.__testWheelNodes = { [OWNER]: human(OWNER, "Guillaume"), [OTHER]: human(OTHER, "Another person") }
  seats = await importRoute("app/api/identity/seats/route.ts")
  seat = await importRoute("app/api/identity/seats/[id]/route.ts")
  grants = await importRoute("app/api/identity/seats/[id]/grants/route.ts")
  grant = await importRoute("app/api/identity/seats/[id]/grants/[grant]/route.ts")
  me = await importRoute("app/api/identity/me/route.ts")
  peopleTokens = await importRoute("app/api/identity/people/[id]/tokens/route.ts")
  apiAccess = await importRoute("lib/api-access.ts")
  identity = await importRoute("lib/identity.ts")
})

async function issue(audience = ["miadi-chronicle://563"], extra = {}) {
  const res = await json(await grants.POST(req(`/api/identity/seats/${seatId}/grants`, { token: WRITER, method: "POST", body: { client_profile: "perplexity-research", audience, ...extra } }), params({ id: seatId })))
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body
}

test("an admin brings in a seat with a person who answers for it, and no token", async () => {
  const refused = await json(await seats.POST(req("/api/identity/seats", { token: ownerToken, method: "POST", body: { name: "Research Participant", accountable_person_id: OWNER } })))
  assert.equal(refused.status, 403, "creating a seat needs manage_people")
  const noOne = await json(await seats.POST(req("/api/identity/seats", { token: WRITER, method: "POST", body: { name: "Research Participant" } })))
  assert.equal(noOne.status, 400, "a seat needs a person who answers for it")
  const created = await json(await seats.POST(req("/api/identity/seats", { token: WRITER, method: "POST", body: { name: "Research Participant", accountable_person_id: OWNER } })))
  assert.equal(created.status, 201, JSON.stringify(created.body))
  seatId = created.body.seat.id
  assert.equal(created.body.seat.being, "agent")
  assert.equal(created.body.seat.role, "integration_ai")
  assert.equal(created.body.profile.id, "external_research_contributor")
  assert.equal(created.body.accountable_person.id, OWNER)
  assert.deepEqual(created.body.grants, [])
  const node = globalThis.__testWheelNodes[seatId]
  assert.equal(node.type, "agent")
  assert.deepEqual(node.metadata.participation_profile, { id: "external_research_contributor", version: 1 })
})

test("a grant is one credential bound to a client profile, an audience and an expiry", async () => {
  const bad = await json(await grants.POST(req(`/api/identity/seats/${seatId}/grants`, { token: WRITER, method: "POST", body: { client_profile: "perplexity-research", audience: [] } }), params({ id: seatId })))
  assert.equal(bad.status, 400, "an empty audience is refused")
  const unknown = await json(await grants.POST(req(`/api/identity/seats/${seatId}/grants`, { token: WRITER, method: "POST", body: { client_profile: "some-provider", audience: ["563"] } }), params({ id: seatId })))
  assert.equal(unknown.status, 400, "a client profile must be known")
  const issued = await issue(["563", { ref: "miadi-review://5CEAAF3E-EEB9-4AFD-9079-42A6A31A5B08", include_linked: true }])
  assert.ok(issued.token)
  assert.deepEqual(issued.grant.audience, [
    { ref: "miadi-chronicle://563", include_linked: false },
    { ref: "miadi-review:5ceaaf3e-eeb9-4afd-9079-42a6a31a5b08", include_linked: true },
  ])
  assert.equal(issued.grant.client_profile.provider, "Perplexity")
  assert.equal(issued.grant.state, "live")
  const days = (Date.parse(issued.grant.expires_at) - Date.now()) / 86400000
  assert.ok(days > 89 && days <= 90, "90 days by default")
  const ordinary = await json(await peopleTokens.POST(req(`/api/identity/people/${seatId}/tokens`, { token: WRITER, method: "POST", body: {} }), params({ id: seatId })))
  assert.equal(ordinary.status, 409, "a seat gets no ordinary token")
})

test("a seat's token opens its own who-am-I, and reads the API only when the connector vouches for it", async () => {
  const { token } = await issue()
  const plain = await json(await me.GET(req("/api/identity/me", { token })))
  assert.equal(plain.status, 200)
  assert.equal(plain.body.api_tier, null)
  assert.deepEqual(plain.body.permissions, [])
  assert.equal(plain.body.seat.accountable_person.id, OWNER)
  assert.equal(plain.body.seat.client_profile.id, "perplexity-research")
  assert.ok(plain.body.seat.profile.tools.includes("deliver_contribution"))
  assert.ok(!plain.body.seat.profile.tools.includes("save_research"))
  const vouched = await json(await me.GET(req("/api/identity/me", { token, attested: KEY })))
  assert.equal(vouched.body.api_tier, "read")
  const forged = await json(await me.GET(req("/api/identity/me", { token, attested: "not-the-key-not-the-key-not-the-key-000" })))
  assert.equal(forged.body.api_tier, null)

  const elsewhere = await json(await seats.GET(req("/api/identity/seats", { token })))
  assert.equal(elsewhere.status, 403, "a seat used directly reaches nothing else")
  assert.equal(elsewhere.body.seat, true)

  const access = (method, attested) => apiAccess.personAccess(req("/api/session", { token, method, attested }))
  assert.equal((await access("GET")).tier, null)
  assert.equal((await access("GET", KEY)).tier, "read")
  assert.equal((await access("POST", KEY)).tier, null, "a seat never writes, vouched or not")
  assert.equal(await apiAccess.tierOfToken(token), null)
})

test("a seat holds no permission whatever it is given", async () => {
  const { token } = await issue()
  globalThis.__testWheelNodes[seatId].metadata.grants = ["chronicle_foundations_read", "read_public_api"]
  const who = await identity.identityFromToken(token)
  assert.ok(who.participation)
  assert.equal(await identity.may(who, "chronicle_foundations_read"), false)
  assert.equal(await identity.may(who, "manage_people"), false)
  assert.deepEqual(await identity.effectivePermissions(who), [])
  delete globalThis.__testWheelNodes[seatId].metadata.grants
})

test("the person who answers for a seat sees it on who-am-I and can revoke one grant", async () => {
  const { token, grant: g } = await issue()
  const mine = await json(await me.GET(req("/api/identity/me", { token: ownerToken })))
  const entry = mine.body.accountable_for.find((s) => s.seat.id === seatId)
  assert.ok(entry, "the seat is listed for its accountable person")
  assert.ok(entry.grants.some((x) => x.id === g.id))
  const theirs = await json(await me.GET(req("/api/identity/me", { token: otherToken })))
  assert.deepEqual(theirs.body.accountable_for, [])

  const notTheirs = await json(await grant.DELETE(req(`/api/identity/seats/${seatId}/grants/${g.id}`, { token: otherToken, method: "DELETE" }), params({ id: seatId, grant: g.id })))
  assert.equal(notTheirs.status, 403)
  const revoked = await json(await grant.DELETE(req(`/api/identity/seats/${seatId}/grants/${g.id}`, { token: ownerToken, method: "DELETE" }), params({ id: seatId, grant: g.id })))
  assert.equal(revoked.status, 200)
  assert.equal(revoked.body.grant.state, "revoked")
  assert.equal((await me.GET(req("/api/identity/me", { token }))).status, 401, "a revoked grant opens nothing")
})

test("an admin narrows a grant's audience", async () => {
  const { grant: g } = await issue(["563", "564"])
  const res = await json(await grant.PATCH(req(`/api/identity/seats/${seatId}/grants/${g.id}`, { token: WRITER, method: "PATCH", body: { audience: ["564"] } }), params({ id: seatId, grant: g.id })))
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.grant.audience, [{ ref: "miadi-chronicle://564", include_linked: false }])
})

test("a seat stops when its grant expires, when no one answers for it, or when its credential has no grant", async () => {
  const { token, grant: g } = await issue()
  const file = path.join(process.env.MIADI_IDENTITY_DIR, "grants.json")
  const stored = JSON.parse(fs.readFileSync(file, "utf8"))
  stored.grants.find((x) => x.id === g.id).expires_at = "2026-01-01T00:00:00.000Z"
  fs.writeFileSync(file, JSON.stringify(stored))
  assert.equal((await me.GET(req("/api/identity/me", { token }))).status, 401, "an expired grant opens nothing")

  const live = await issue()
  globalThis.__testWheelNodes[OWNER].metadata.status = "deactivated"
  assert.equal((await me.GET(req("/api/identity/me", { token: live.token }))).status, 401, "a seat no one answers for opens nothing")
  globalThis.__testWheelNodes[OWNER].metadata.status = "active"
  assert.equal((await me.GET(req("/api/identity/me", { token: live.token }))).status, 200)

  const store = new JsonlCredentialStore(path.join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  const loose = (await store.issue(seatId, "made around the grants")).token
  assert.equal((await me.GET(req("/api/identity/me", { token: loose }))).status, 401, "a seat's credential without a grant opens nothing")
})

test("the accountable person changes only through manage_people, and only to an active person", async () => {
  const refused = await json(await seat.PATCH(req(`/api/identity/seats/${seatId}`, { token: ownerToken, method: "PATCH", body: { accountable_person_id: OTHER } }), params({ id: seatId })))
  assert.equal(refused.status, 403)
  const toSeat = await json(await seat.PATCH(req(`/api/identity/seats/${seatId}`, { token: WRITER, method: "PATCH", body: { accountable_person_id: seatId } }), params({ id: seatId })))
  assert.equal(toSeat.status, 400, "a seat does not answer for a seat")
  const moved = await json(await seat.PATCH(req(`/api/identity/seats/${seatId}`, { token: WRITER, method: "PATCH", body: { accountable_person_id: OTHER } }), params({ id: seatId })))
  assert.equal(moved.status, 200)
  assert.equal(moved.body.accountable_person.id, OTHER)
  const read = await json(await seat.GET(req(`/api/identity/seats/${seatId}`, { token: otherToken }), params({ id: seatId })))
  assert.equal(read.status, 200, "the new accountable person reads the seat")
})
