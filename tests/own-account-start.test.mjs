/**
 * A plain session started in the signed-in person's own account (jgwill/Miadi#1165):
 * POST /api/tide/teams/sessions?account=<user>@<host>, against the real route handler. The plan
 * on screen says who is listed the account's sessions, and Start sends the fingerprint of that
 * answer: when it changed since it was shown, nothing starts. The gate, the door and the wheel
 * are stubs: nothing is started and no real person is named.
 *
 *   node --experimental-transform-types --test tests/own-account-start.test.mjs
 */

import { before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-prepared-api-access.mjs",
    "@/lib/session-gate": "session-gate-own.mjs",
    "@/lib/account-door": "account-door-recording.mjs",
    "@/lib/session-reach": "session-reach-fixed.mjs",
    "@/lib/cockpit-viewer": "cockpit-viewer-nobody.mjs",
    "@/lib/identity": "tide-prepared-identity.mjs",
    "@/lib/api-gate": "tide-prepared-api-gate.mjs",
    "@/lib/tide-annotate-access": "tide-prepared-annotate-access.mjs",
    "@miadi/tide": "tide-prepared-tide.mjs",
  },
})

const OWNER = { id: "node:human:1:owner", name: "An owner" }
const FRIEND = "node:human:2:friend"
const WATCHER = "node:human:3:watcher"
const ACCOUNT = { host: "test", user: "owner" }
const own = { ok: true, viewer: OWNER, account: ACCOUNT, other: true, capability: "own", granted: false }
const relation = (holder_id, kind, state = "active", scope = "all") => ({ holder_id, target_id: OWNER.id, state, grants: [{ kind, scope }] })

let sessions
let words
const start = async (body) => {
  const r = await sessions.POST(new Request("http://miadi.test/api/tide/teams/sessions?account=owner%40test", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }))
  return { status: r.status, body: await r.json() }
}

before(async () => {
  globalThis.__preparedTest = { people: {}, starts: [] }
  sessions = await importRoute("app/api/tide/teams/sessions/route.ts")
  words = await import("../lib/session-reach-words.ts")
})
beforeEach(() => {
  globalThis.__ownStartTest = { gate: own, acts: [], reads: [], reached: [relation(FRIEND, "session_full"), relation(WATCHER, "session_witness")] }
})

const HERE = "owner@test"
test("the fingerprint names each active relation that covers the account, whatever their order, and nothing else", () => {
  const shown = words.listedToFingerprint(globalThis.__ownStartTest.reached, HERE)
  assert.equal(shown, `${FRIEND}=session_full,${WATCHER}=session_witness`)
  assert.equal(words.listedToFingerprint([relation(WATCHER, "session_witness"), relation(FRIEND, "session_full")], HERE), shown)
  assert.equal(words.listedToFingerprint([relation(FRIEND, "session_full", "ended"), relation(WATCHER, "session_witness", "active", "session:owner@test/one")], HERE), "")
  // A relation over the accounts it names is told on those, and on no other of the person's (jgwill/Miadi#1321).
  const named = [relation(WATCHER, "session_witness", "active", "account:owner@test"), relation(FRIEND, "session_witness", "active", "account:owner@elsewhere")]
  assert.equal(words.listedToFingerprint(named, HERE), `${WATCHER}=session_witness`)
  assert.equal(words.listedToFingerprint(named, "owner@elsewhere"), `${FRIEND}=session_witness`)
})

test("Start with the fingerprint of what was shown starts the session, in the account, through the door", async () => {
  const shown = words.listedToFingerprint(globalThis.__ownStartTest.reached, HERE)
  const r = await start({ session: "notes-2612022200", expect_listed_to: shown })
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { state: "started", session: "notes-2612022200", account: "owner@test" })
  assert.deepEqual(globalThis.__ownStartTest.acts, [{ user: "owner", verb: "session-new", name: "notes-2612022200" }])
  assert.deepEqual(globalThis.__ownStartTest.reads, [OWNER.id])
})

test("a relation given after the plan was shown: nothing starts, and the answer is the new fingerprint", async () => {
  const shown = words.listedToFingerprint([relation(WATCHER, "session_witness")], HERE)
  const r = await start({ session: "notes-2612022200", expect_listed_to: shown })
  assert.equal(r.status, 409)
  assert.equal(r.body.state, "changed")
  assert.equal(r.body.listed_to, `${FRIEND}=session_full,${WATCHER}=session_witness`)
  assert.deepEqual(globalThis.__ownStartTest.acts, [])
})

test("a relation ended after the plan was shown: nothing starts either", async () => {
  const shown = words.listedToFingerprint(globalThis.__ownStartTest.reached, HERE)
  globalThis.__ownStartTest.reached = [relation(FRIEND, "session_full", "ended"), relation(WATCHER, "session_witness")]
  const r = await start({ session: "notes-2612022200", expect_listed_to: shown })
  assert.equal(r.status, 409)
  assert.deepEqual(globalThis.__ownStartTest.acts, [])
})

test("a start that sends no fingerprint is admitted as before, and reads no relation", async () => {
  const r = await start({ session: "notes-2612022200" })
  assert.equal(r.status, 200)
  assert.equal(globalThis.__ownStartTest.acts.length, 1)
  assert.deepEqual(globalThis.__ownStartTest.reads, [])
})

test("full trust on another person's account starts nothing there", async () => {
  globalThis.__ownStartTest.gate = { ...own, capability: "session_full", granted: true }
  const r = await start({ session: "notes-2612022200", expect_listed_to: "" })
  assert.equal(r.status, 403)
  assert.equal(r.body.reason, "A session is started in one's own account, or by an agent whose person lets it start there.")
  assert.deepEqual(globalThis.__ownStartTest.acts, [])
})

test("an agent whose person lets it start starts in that person's account, and reads no listing of its own (jgwill/Miadi#1203)", async () => {
  globalThis.__ownStartTest.gate = { ...own, viewer: { id: "node:agent:9:agent", name: "An agent" }, capability: "session_full", granted: true, agent_of: { person_id: OWNER.id, person_holds: "own", start: true } }
  const r = await start({ session: "notes-2612061700", expect_listed_to: "" })
  assert.equal(r.status, 200)
  assert.deepEqual(globalThis.__ownStartTest.acts, [{ user: "owner", verb: "session-new", name: "notes-2612061700" }])
  assert.deepEqual(globalThis.__ownStartTest.reads, [])
})

test("an agent given reach without start starts nothing in its person's account", async () => {
  globalThis.__ownStartTest.gate = { ...own, viewer: { id: "node:agent:9:agent", name: "An agent" }, capability: "session_full", granted: true, agent_of: { person_id: OWNER.id, person_holds: "own", start: false } }
  const r = await start({ session: "notes-2612061700" })
  assert.equal(r.status, 403)
  assert.deepEqual(globalThis.__ownStartTest.acts, [])
})

test("a name that is not a session name is refused before anything is read", async () => {
  const r = await start({ session: "two words", expect_listed_to: "" })
  assert.equal(r.status, 400)
  assert.deepEqual(globalThis.__ownStartTest.reads, [])
  assert.deepEqual(globalThis.__ownStartTest.acts, [])
})
