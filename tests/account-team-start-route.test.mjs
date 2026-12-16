/**
 * The account a session on a team runs in, at POST and GET /api/tide/teams/sessions
 * (jgwill/Miadi#1301, rispecs/community/11-account-choice-in-team-session-form.spec.md), against
 * the real route handler. The gate, the two starts and the identity are stubs: nothing is started.
 *
 *   node --experimental-transform-types --test tests/account-team-start-route.test.mjs
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-prepared-api-access.mjs",
    "@/lib/session-gate": "session-gate-accounts.mjs",
    "@/lib/account-team-start": "account-team-start-recording.mjs",
    "@/lib/account-door": "account-door-recording.mjs",
    "@/lib/cockpit-viewer": "cockpit-viewer-nobody.mjs",
    "@/lib/identity": "tide-prepared-identity.mjs",
    "@/lib/api-gate": "tide-prepared-api-gate.mjs",
    "@/lib/tide-annotate-access": "tide-prepared-annotate-access.mjs",
    "@miadi/tide": "tide-prepared-tide.mjs",
  },
})

const STARTER = { id: "node:human:1:starter", name: "A starter", role: "participant", tier: "write", permissions: ["tide_submit"] }
const WRITER = { id: "node:human:2:writer", name: "A writer", role: "participant", tier: "write", permissions: [] }
const READER = { id: "node:human:3:reader", name: "A reader", role: "participant", tier: "read", permissions: [] }

let base
let sessions
const good = { team: "T2", session: "t2-x-2612152200", cwd: "/srv/t2", launch: "miadia2", remote: false, prompt: "Read this." }
const post = async (over = {}, who = STARTER) => {
  const r = await sessions.POST(new Request("http://miadi.test/api/tide/teams/sessions", { method: "POST", headers: { "content-type": "application/json", "x-test-person": who.id }, body: JSON.stringify({ ...good, ...over }) }))
  return { status: r.status, body: await r.json() }
}
const ledger = () => fs.readFileSync(path.join(base, "factory", "team-assignments.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "account-team-start-route-"))
  process.env.MIADI_FACTORY_DIR = path.join(base, "factory")
  process.env.MIADI_TIDE_PREPARED_DIR = path.join(base, "prepared")
  sessions = await importRoute("app/api/tide/teams/sessions/route.ts")
})
after(() => fs.rmSync(base, { recursive: true, force: true }))
beforeEach(() => {
  globalThis.__preparedTest = { people: Object.fromEntries([STARTER, WRITER, READER].map((p) => [p.id, p])), starts: [] }
  globalThis.__accountStartTest = { viewer: STARTER, here: true, accounts: { "owner@test": "own", "friend@test": "session_full", "watched@test": "session_witness" }, asked: [], elsewhere: [] }
})

test("no account named: the session starts in the service's own, and the plan says so", async () => {
  for (const over of [{}, { account: null }]) {
    const r = await post(over)
    assert.equal(r.status, 200)
    assert.deepEqual([r.body.state, r.body.account, r.body.account_default], ["ready", "factory@test", true])
  }
  assert.equal(globalThis.__preparedTest.starts.length, 2)
  assert.deepEqual(globalThis.__accountStartTest.elsewhere, [])
})

test("the account chosen is the one the plan names and the session starts in, for the own seat and for full trust", async () => {
  for (const address of ["owner@test", "friend@test"]) {
    const plan = await post({ account: address })
    assert.equal(plan.status, 200)
    assert.deepEqual([plan.body.state, plan.body.account, plan.body.account_default], ["ready", address, false])
    const started = await post({ account: address, run: true, expect: plan.body.fingerprint })
    assert.deepEqual([started.status, started.body.state, started.body.pane, started.body.account], [200, "started", "%7", address])
    const [user, host] = address.split("@")
    const { account, opts } = globalThis.__accountStartTest.elsewhere.at(-1)
    assert.deepEqual(account, { host, user })
    assert.deepEqual([opts.team, opts.session, opts.cwd, opts.launch, opts.prompt, opts.run, opts.expect], ["T2", good.session, "/srv/t2", "miadia2", "Read this.", true, plan.body.fingerprint])
    assert.equal(ledger().at(-1).started.account, address)
  }
  // Nothing of it ran in the service's own account.
  assert.deepEqual(globalThis.__preparedTest.starts, [])
})

test("an account with no relation, or one of a witness, plans and starts nothing", async () => {
  assert.equal((await post({ account: "stranger@test" })).status, 404)
  assert.equal((await post({ account: "watched@test" })).status, 403)
  assert.equal((await post({ account: "watched@test", run: true, expect: "fedcba9876543210" })).status, 403)
  assert.deepEqual(globalThis.__accountStartTest.elsewhere, [])
  assert.deepEqual(globalThis.__preparedTest.starts, [])
})

test("who may start on no team here starts on none elsewhere, as GET offers them none", async () => {
  globalThis.__accountStartTest.here = false
  assert.equal((await post({ account: "owner@test" })).status, 403)
  assert.deepEqual(globalThis.__accountStartTest.elsewhere, [])
})

test("the other gates hold in another account: the write tier, and the permission that starts", async () => {
  assert.equal((await post({ account: "owner@test" }, READER)).status, 403)
  assert.equal((await post({ account: "owner@test", run: true, expect: "fedcba9876543210" }, WRITER)).status, 403)
  assert.deepEqual(globalThis.__accountStartTest.elsewhere, [])
})

test("an account that is not an address is refused before anything is planned", async () => {
  assert.equal((await post({ account: 7 })).status, 400)
  assert.deepEqual(globalThis.__accountStartTest.elsewhere, [])
})

test("GET names the accounts a session may run in, the default marked", async () => {
  const r = await sessions.GET(new Request("http://miadi.test/api/tide/teams/sessions", { headers: { "x-test-person": STARTER.id } }))
  const body = await r.json()
  assert.deepEqual(body.accounts, [{ address: "factory@test", own: false, default: true }])
})
