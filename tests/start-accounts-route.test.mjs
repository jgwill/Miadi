/**
 * GET /api/tide/start-accounts (jgwill/Miadi#1301): the accounts the request's person may start an
 * agent in, which the connector offers for a Mission. The route handler and the account rules are the
 * real ones; the identity, the wheel's nodes and the relations are fixtures.
 *
 *   node --experimental-transform-types --test tests/start-accounts-route.test.mjs
 */

import { before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-prepared-api-access.mjs",
    "@/lib/cockpit-viewer": "start-accounts-viewer.mjs",
  },
})

const GUILLAUME = { id: "node:human:1:guillaume", name: "Guillaume", role: "admin", tier: "write" }
const VISITOR = { id: "node:human:9:visitor", name: "A visitor", role: "participant", tier: null }

let route
const get = async (headers = {}) => {
  const r = await route.GET(new Request("http://miadi.test/api/tide/start-accounts", { headers }))
  return { status: r.status, body: await r.json(), cache: r.headers.get("cache-control") }
}

before(async () => {
  route = await importRoute("app/api/tide/start-accounts/route.ts")
})
beforeEach(() => {
  globalThis.__preparedTest = { people: { [GUILLAUME.id]: GUILLAUME, [VISITOR.id]: VISITOR }, starts: [] }
  globalThis.__startAccountsTest = { asked: [], fail: false }
})

test("a person is answered their own accounts and those of full trust, read from the wheel now", async () => {
  const r = await get({ "x-test-person": GUILLAUME.id })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body.accounts, [
    { address: "factory@test", owner: "Mia", own: false, default: true },
    { address: "guillaume@test", owner: "Guillaume", own: true, default: false },
  ])
  assert.equal(typeof r.body.host, "string")
  assert.equal(r.cache, "no-store")
  assert.deepEqual(globalThis.__startAccountsTest.asked, [{ person: GUILLAUME.id, fresh: true }])
})

test("a person with no account and no trust is answered none, whatever their tier", async () => {
  const r = await get({ "x-test-person": VISITOR.id })
  assert.deepEqual([r.status, r.body.accounts], [200, []])
})

test("a request with no person needs the reader tier and is answered the service's own account", async () => {
  assert.equal((await get()).status, 401)
  const r = await get({ "x-test-writer": "1" })
  assert.deepEqual([r.status, r.body.accounts], [200, [{ address: "factory@test", own: false, default: true }]])
})

test("a wheel that does not answer is an error, never an empty list", async () => {
  globalThis.__startAccountsTest.fail = true
  const r = await get({ "x-test-person": GUILLAUME.id })
  assert.equal(r.status, 502)
  assert.equal(r.body.accounts, undefined)
})
