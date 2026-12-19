/**
 * The check every act on a session passes (jgwill/Miadi#1165, B6; lib/session-gate.ts).
 *
 * Of the build brief's "Tests the build owes":
 *   3. A witness's write answers 403 with "witness: observe only", whatever role they hold, and
 *      a session the viewer holds nothing on answers as one that does not exist.
 *   6. The check runs at every act: a write reads the viewer's relations then, and a relation
 *      that ended gives nothing at the next act.
 *
 *   node --experimental-transform-types --test tests/session-gate.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const GUILLAUME = "node:human:1789710464906:v02y5m"
const MIA = "node:human:1789710466321:95nnhl"
const AVA = "node:human:1789786084482:np9i46"
const TWIN = "node:human:1790000000000:twin00"

const at = (address) => {
  const [user, host] = address.split("@")
  return { host, user }
}
const person = (id, name, accounts) => ({ id, type: "human", name, metadata: { kind: "person", role: "participant", status: "active", local_accounts: accounts.map(at) } })
const NODES = [person(GUILLAUME, "Guillaume", ["guillaume@gaia", "jgi@hu"]), person(MIA, "Mia", ["mia@gaia"]), person(AVA, "Ava", ["ava@gaia"]), person(TWIN, "Twin", [])]
const FACTORY = at("mia@gaia")

const relationsOf = (wide = {}, one = {}) => async () => ({
  owners: () => [...new Set([...Object.keys(wide), ...Object.keys(one)])],
  grantFor: (ownerId, key) => {
    const onThis = key ? one[ownerId]?.[key] : undefined
    if (onThis) return { kind: onThis, scope: `session:${key}` }
    return wide[ownerId] ? { kind: wide[ownerId], scope: "all" } : null
  },
  scoped: (ownerId) => Boolean(one[ownerId]),
})
/** Guillaume's four records of 2026-12-01 (jgwill/Miadi#1164). */
const RECORDS = {
  [GUILLAUME]: relationsOf({ [MIA]: "session_full" }),
  [MIA]: relationsOf({ [GUILLAUME]: "session_full" }),
  [AVA]: relationsOf({ [MIA]: "session_witness", [GUILLAUME]: "session_witness" }),
}
/** The door reaches the accounts of this host that are named here. */
const reader = (...reachable) => ({
  reach: (account) => (reachable.includes(`${account.user}@${account.host}`) ? { reachable: true } : { reachable: false, reason: "no door in this fixture" }),
  read: async () => ({ reachable: true, rows: [] }),
})

let gate
before(async () => {
  gate = await importRoute("lib/session-gate.ts")
})

/** The gate's sources from fixtures. `asked` receives the options of each call: a write asks for fresh relations. */
const deps = (who, { records = RECORDS, role = "participant", asked, paneSession, door = reader("guillaume@gaia", "ava@gaia") } = {}) => {
  const node = NODES.find((n) => n.id === who)
  const identity = node ? { person: { id: node.id, name: node.name, role, local_accounts: node.metadata.local_accounts } } : null
  return {
    identity: async () => identity,
    sources: (_identity, options) => {
      asked?.push(options)
      return { viewer: identity ? identity.person : null, nodes: async () => NODES, ...(identity && records[who] ? { relations: records[who] } : {}), factory: FACTORY, reader: door }
    },
    ...(paneSession ? { paneSession } : {}),
  }
}
const request = new Request("https://miadi.example.test/api/tide/steer", { method: "POST" })
const ask = (who, target, act, options) => gate.sessionGate(request, target, act, deps(who, options))
const brief = (g) => (g.ok ? { ok: true, capability: g.capability, granted: g.granted, other: g.other, account: `${g.account.user}@${g.account.host}` } : { ok: false, status: g.response.status })

test("the decision, row by row", () => {
  assert.equal(gate.gateDecision({ capability: null, act: "read" }), "none")
  assert.equal(gate.gateDecision({ capability: null, act: "write" }), "none")
  assert.equal(gate.gateDecision({ capability: "session_witness", act: "read" }), "allow")
  assert.equal(gate.gateDecision({ capability: "session_witness", act: "write" }), "witness")
  assert.equal(gate.gateDecision({ capability: "session_full", act: "write" }), "allow")
  assert.equal(gate.gateDecision({ capability: "own", act: "write" }), "allow")
})

test("a request with no person is the service's own caller on the factory's account, and reaches no other", async () => {
  assert.deepEqual(brief(await ask(null, {}, "write")), { ok: true, capability: null, granted: false, other: false, account: "mia@gaia" })
  assert.deepEqual(brief(await ask(null, { account: "mia@gaia", pane: "%0" }, "write")), { ok: true, capability: null, granted: false, other: false, account: "mia@gaia" })
  assert.deepEqual(brief(await ask(null, { account: "guillaume@gaia", pane: "%0" }, "read")), { ok: false, status: 404 })
})

test("the own seat: the route's own gates decide, in the factory's account and in the person's other account", async () => {
  assert.deepEqual(brief(await ask(MIA, { pane: "%0" }, "write")), { ok: true, capability: "own", granted: false, other: false, account: "mia@gaia" })
  assert.deepEqual(brief(await ask(GUILLAUME, { account: "guillaume@gaia", pane: "%0" }, "write")), { ok: true, capability: "own", granted: false, other: true, account: "guillaume@gaia" })
})

test("full trust: Guillaume steers mia@gaia and Mia steers guillaume@gaia, by the relation alone", async () => {
  assert.deepEqual(brief(await ask(GUILLAUME, { pane: "%0" }, "write")), { ok: true, capability: "session_full", granted: true, other: false, account: "mia@gaia" })
  assert.deepEqual(brief(await ask(MIA, { account: "guillaume@gaia", pane: "%1" }, "write")), { ok: true, capability: "session_full", granted: true, other: true, account: "guillaume@gaia" })
})

test("remote account reads and steering use the same trust, while remote starts are refused", async () => {
  const target = { account: "jgi@hu", pane: "%17" }
  const options = { door: reader("jgi@hu") }
  assert.equal((await ask(GUILLAUME, target, "write", options)).capability, "own")
  assert.equal((await ask(MIA, target, "write", options)).capability, "session_full")
  assert.equal((await ask(AVA, target, "read", options)).capability, "session_witness")
  assert.equal((await ask(AVA, target, "write", options)).response.status, 403)
  assert.equal((await ask(TWIN, target, "read", options)).response.status, 404)
  assert.equal((await ask(null, target, "read", options)).response.status, 404)
  assert.equal((await ask(GUILLAUME, target, "read")).response.status, 404)
  assert.equal((await gate.startGate(request, { account: target.account, team: true }, deps(GUILLAUME, options))).response.status, 403)
  assert.equal((await gate.startGate(request, { account: "mia@gaia.example", team: true }, deps(MIA, options))).ok, true)
})

test("test 3, witness: Ava reads Mia's and Guillaume's sessions, and every write answers 403 'witness: observe only', admin or not", async () => {
  for (const role of ["participant", "admin"]) {
    for (const target of [{ pane: "%0" }, { account: "guillaume@gaia", pane: "%1" }]) {
      const read = await ask(AVA, target, "read", { role })
      assert.deepEqual([read.ok, read.capability, read.granted], [true, "session_witness", true])
      const write = await ask(AVA, target, "write", { role })
      assert.equal(write.ok, false)
      assert.equal(write.response.status, 403)
      assert.deepEqual(await write.response.json(), { error: "witness: observe only", reason: "witness: observe only" })
    }
  }
  const seat = await gate.factorySeatDenied(request, "write", deps(AVA))
  assert.equal(seat.status, 403)
  assert.equal(await gate.factorySeatDenied(request, "read", deps(AVA)), null)
})

test("a start on a team in another account: the own seat or full trust, while a plain shell there stays with the own seat (jgwill/Miadi#1301)", async () => {
  const start = async (who, target) => brief(await gate.startGate(request, target, deps(who)))
  const there = { account: "guillaume@gaia" }
  const allowed = (capability) => ({ ok: true, capability, granted: capability !== "own", other: true, account: "guillaume@gaia" })
  const shown = ({ ok, status, other, account }) => (ok ? { ok, other, account } : { ok, status })
  assert.deepEqual(shown(await start(GUILLAUME, { ...there, team: true })), shown(allowed("own")))
  assert.deepEqual(shown(await start(MIA, { ...there, team: true })), shown(allowed("session_full")))
  assert.deepEqual(shown(await start(MIA, there)), { ok: false, status: 403 })
  // A witness observes: she starts nothing in either way. An account that resolves to nothing is one that does not exist.
  assert.deepEqual(shown(await start(AVA, { ...there, team: true })), { ok: false, status: 403 })
  assert.deepEqual(shown(await start(GUILLAUME, { account: "ava@gaia", team: true })), { ok: false, status: 404 })
  assert.deepEqual(shown(await start(null, { ...there, team: true })), { ok: false, status: 404 })
})

test("test 3, none: a session the viewer holds nothing on answers as one that does not exist", async () => {
  const answers = []
  for (const target of [{ pane: "%0" }, { account: "guillaume@gaia", pane: "%0" }, { account: "nobody@gaia", pane: "%0" }, { account: "guillaume@another-host", pane: "%0" }, { account: "not an address" }]) {
    for (const act of ["read", "write"]) {
      const g = await ask(TWIN, target, act, { role: "admin" })
      assert.equal(g.ok, false)
      answers.push([g.response.status, JSON.stringify(await g.response.json())])
    }
  }
  assert.deepEqual([...new Set(answers.map((a) => a.join(" ")))], ['404 {"error":"No such session."}'])
  // A relation gives nothing on an account the door does not reach: the answer is the same.
  assert.deepEqual(brief(await ask(MIA, { account: "guillaume@gaia", pane: "%0" }, "write", { door: reader() })), { ok: false, status: 404 })
  assert.equal((await gate.factorySeatDenied(request, "read", deps(TWIN))).status, 404)
  assert.equal(await gate.factorySeatDenied(request, "write", deps(null)), null)
})

test("test 6, every act: a write reads the relations then, and an ended relation gives nothing at the next act", async () => {
  const asked = []
  await ask(GUILLAUME, { pane: "%0" }, "read", { asked })
  await ask(GUILLAUME, { pane: "%0" }, "write", { asked })
  assert.deepEqual(asked, [{ fresh: false }, { fresh: true }])
  // The same person, the relation ended on the wheel between two acts.
  const records = { ...RECORDS }
  assert.deepEqual(brief(await ask(GUILLAUME, { pane: "%0" }, "write", { records })).capability, "session_full")
  records[GUILLAUME] = relationsOf({})
  assert.deepEqual(brief(await ask(GUILLAUME, { pane: "%0" }, "write", { records })), { ok: false, status: 404 })
})

test("a grant on one session governs that session: its name is asked of tmux, never read from the request", async () => {
  const records = { [AVA]: relationsOf({ [GUILLAUME]: "session_witness" }, { [GUILLAUME]: { "guillaume@gaia/work": "session_full" } }) }
  const sessionOf = (name, seen) => async (account, other, pane) => {
    seen?.push(`${account.user}@${account.host} ${other} ${pane}`)
    return name
  }
  const seen = []
  const inWork = await ask(AVA, { account: "guillaume@gaia", pane: "%0", session: "elsewhere" }, "write", { records, paneSession: sessionOf("work", seen) })
  assert.deepEqual(brief(inWork), { ok: true, capability: "session_full", granted: true, other: true, account: "guillaume@gaia" })
  assert.deepEqual(seen, ["guillaume@gaia true %0"])
  // Another pane of the same account is the relation's wide grant: witness, so a write is refused.
  const inOther = await ask(AVA, { account: "guillaume@gaia", pane: "%1", session: "work" }, "write", { records, paneSession: sessionOf("other") })
  assert.equal(inOther.response.status, 403)
  // With the grant on one session alone, every other session of the account does not exist for the viewer.
  const alone = { [AVA]: relationsOf({}, { [GUILLAUME]: { "guillaume@gaia/work": "session_witness" } }) }
  assert.deepEqual(brief(await ask(AVA, { account: "guillaume@gaia", pane: "%0" }, "read", { records: alone, paneSession: sessionOf("work") })).capability, "session_witness")
  assert.deepEqual(brief(await ask(AVA, { account: "guillaume@gaia", pane: "%1" }, "read", { records: alone, paneSession: sessionOf("other") })), { ok: false, status: 404 })
  assert.deepEqual(brief(await ask(AVA, { account: "guillaume@gaia", pane: "%9" }, "read", { records: alone, paneSession: sessionOf(null) })), { ok: false, status: 404 })
  // A viewer who holds no grant on one session costs no tmux call.
  const none = []
  await ask(AVA, { pane: "%0" }, "read", { paneSession: sessionOf("work", none) })
  assert.deepEqual(none, [])
})
