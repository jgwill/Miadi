/**
 * /api/tide/prepared, /api/tide/prepared/{id}, and a start that names a prepared session
 * (jgwill/Miadi#1022), proven against the real route handlers on a temporary store. The identity,
 * the gate and `mct` are stubs: nothing is started and no real person is named.
 *
 *   node --experimental-transform-types --test tests/tide-prepared-route.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-prepared-api-access.mjs",
    "@/lib/session-gate": "session-gate-open.mjs",
    "@/lib/cockpit-viewer": "cockpit-viewer-nobody.mjs",
    "@/lib/identity": "tide-prepared-identity.mjs",
    "@/lib/api-gate": "tide-prepared-api-gate.mjs",
    "@/lib/tide-annotate-access": "tide-prepared-annotate-access.mjs",
    "@miadi/tide": "tide-prepared-tide.mjs",
  },
})

// A person who starts sessions, an admin who does not hold the permission, a participant who only reads, a stranger.
const STARTER = { id: "node:human:1:starter", name: "A starter", role: "participant", tier: "write", permissions: ["tide_submit"] }
const ADMIN = { id: "node:human:2:admin", name: "An admin", role: "admin", tier: "write", permissions: [] }
const READER = { id: "node:human:3:reader", name: "A reader", role: "participant", tier: "read", permissions: [] }
const STRANGER = { id: "node:human:4:stranger", name: "A stranger", role: "participant", tier: "write", permissions: ["tide_submit"] }
globalThis.__preparedTest = { people: Object.fromEntries([STARTER, ADMIN, READER, STRANGER].map((p) => [p.id, p])), starts: [] }

const PROMPT = "Read the brief and do what its section 'The task' says."
const good = { team: "T2", session: "t2-jerry-handle-events", folder: "/srv/t2", launch: "miadia2", model: "claude-fable-5-2", remote: true, prompt: PROMPT, note: "The handle.", shown_to: [STARTER.id, READER.id] }

let base
let list
let one
let sessions

const as = (who) => (who === "writer" ? { "x-test-writer": "1" } : who ? { "x-test-person": who.id } : {})
const req = (url, { method = "GET", who = null, body, headers = {} } = {}) =>
  new Request(`http://miadi.test${url}`, {
    method,
    headers: { ...as(who), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  })
const ctx = (id) => ({ params: Promise.resolve({ id }) })
const create = async (who, over = {}) => {
  const r = await list.POST(req("/api/tide/prepared", { method: "POST", who, body: { ...good, ...over } }))
  return { status: r.status, body: await r.json() }
}
const read = async (who, id) => {
  const r = await one.GET(req(`/api/tide/prepared/${id}`, { who }), ctx(id))
  return { status: r.status, body: await r.json() }
}
const start = async (who, over = {}) => {
  const r = await sessions.POST(req("/api/tide/teams/sessions", { method: "POST", who, body: { team: "T2", session: "t2-jerry-handle-events-2611142300", cwd: "/srv/t2", launch: "miadia2", model: "claude-fable-5-2", remote: true, prompt: PROMPT, run: true, expect: "0123456789abcdef", ...over } }))
  return { status: r.status, body: await r.json() }
}
const ledger = () => fs.readFileSync(path.join(process.env.MIADI_TIDE_PREPARED_DIR, "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "tide-prepared-route-"))
  process.env.MIADI_TIDE_PREPARED_DIR = path.join(base, "prepared")
  process.env.MIADI_FACTORY_DIR = path.join(base, "factory")
  // The models a session starts on, beside the teams list (lib/factory-models.ts).
  process.env.MIADI_TEAMS_FILE = path.join(base, "teams.json")
  fs.writeFileSync(path.join(base, "models.json"), JSON.stringify({ models: [{ id: "claude-fable-5-2", name: "Fable 5.2" }] }))
  // The viewer serves one folder here, and the store is not in it.
  process.env.MIADI_VIEW_ROOTS = path.join(base, "served")
  list = await importRoute("app/api/tide/prepared/route.ts")
  one = await importRoute("app/api/tide/prepared/[id]/route.ts")
  sessions = await importRoute("app/api/tide/teams/sessions/route.ts")
})
after(() => fs.rmSync(base, { recursive: true, force: true }))

test("preparing takes the write tier, JSON, and this site", async () => {
  assert.equal((await create(null)).status, 401)
  assert.equal((await create(READER)).status, 403)
  const foreign = await list.POST(req("/api/tide/prepared", { method: "POST", who: STARTER, body: good, headers: { "sec-fetch-site": "cross-site" } }))
  assert.equal(foreign.status, 403)
  const form = await list.POST(new Request("http://miadi.test/api/tide/prepared", { method: "POST", headers: { ...as(STARTER), "content-type": "text/plain" }, body: JSON.stringify(good) }))
  assert.equal(form.status, 415)
  assert.equal((await list.POST(req("/api/tide/prepared", { method: "POST", who: STARTER, body: "{not json" }))).status, 400)
  assert.equal(fs.existsSync(process.env.MIADI_TIDE_PREPARED_DIR), false)
})

test("a body that breaks a rule of a start is refused, and nothing is kept", async () => {
  for (const [over, said] of [
    [{ launch: "bash -c id" }, /This host starts/],
    [{ model: "claude-fable-5-2; id" }, /model must be one of/],
    [{ team: "T9" }, /no team T9/],
    [{ session: "a:b" }, /session's name/],
    [{ folder: "relative" }, /full path/],
  ]) {
    const answer = await create(STARTER, over)
    assert.equal(answer.status, 400, JSON.stringify(over))
    assert.match(answer.body.error, said)
  }
  // Software names who sees it: a record nobody is shown would wait for nobody.
  const nobody = await create("writer", { shown_to: [] })
  assert.equal(nobody.status, 400)
  assert.match(nobody.body.error, /shown_to names at least one person/)
  assert.equal(fs.existsSync(process.env.MIADI_TIDE_PREPARED_DIR), false)
})

test("software prepares a record for people, and the answer is the record and its link", async () => {
  const made = await create("writer")
  assert.equal(made.status, 201)
  const record = made.body.prepared
  assert.match(record.id, /^[0-9a-f]{32}$/)
  assert.equal(made.body.href, `/tide?view=new&prepared=${record.id}`)
  assert.equal(made.body.href.includes("Read"), false)
  assert.deepEqual(record.prepared_by, { kind: "writer token" })
  assert.equal(record.state, "waiting")
  assert.equal(record.prompt, PROMPT)
  globalThis.__preparedTest.factoryRecord = record.id
})

test("the list is what waits for whoever asks, without a prompt", async () => {
  const listed = async (who) => {
    const r = await list.GET(req("/api/tide/prepared", { who }))
    return { status: r.status, body: await r.json() }
  }
  const id = globalThis.__preparedTest.factoryRecord
  const starter = await listed(STARTER)
  assert.equal(starter.status, 200)
  assert.deepEqual(starter.body.prepared.map((r) => r.id), [id])
  assert.equal("prompt" in starter.body.prepared[0], false)
  assert.equal(starter.body.prepared[0].prompt_bytes, Buffer.byteLength(PROMPT))
  assert.equal(JSON.stringify(starter.body).includes(PROMPT), false)
  // Shown to a reader too: seeing it is not starting it. An admin and a stranger it does not name see nothing.
  assert.deepEqual((await listed(READER)).body.prepared.map((r) => r.id), [id])
  assert.deepEqual((await listed(ADMIN)).body.prepared, [])
  assert.deepEqual((await listed(STRANGER)).body.prepared, [])
  assert.deepEqual((await listed("writer")).body.prepared.map((r) => r.id), [id])
  assert.equal((await listed(null)).status, 401)
  // Whoever may withdraw it is told so on the row.
  assert.equal(starter.body.prepared[0].may_withdraw, false)
  assert.equal((await listed("writer")).body.prepared[0].may_withdraw, true)
  assert.equal(starter.body.models.some((m) => m.id === "claude-fable-5-2"), true)
})

test("one record is read with its prompt by a person it is shown to, and is the same 404 for anyone else and for no record", async () => {
  const id = globalThis.__preparedTest.factoryRecord
  const mine = await read(STARTER, id)
  assert.equal(mine.status, 200)
  assert.equal(mine.body.prepared.prompt, PROMPT)
  assert.equal(mine.body.may_withdraw, false)
  const hidden = await read(STRANGER, id)
  const absent = await read(STRANGER, "f".repeat(32))
  const notAnId = await read(STARTER, "..%2Fledger")
  assert.equal(hidden.status, 404)
  assert.deepEqual(hidden.body, absent.body)
  assert.deepEqual(hidden.body, notAnId.body)
  assert.equal((await read(ADMIN, id)).status, 404)
  assert.equal((await read(null, id)).status, 401)
})

test("a start that names a record is the same start: the permission first, then the record", async () => {
  const id = globalThis.__preparedTest.factoryRecord
  const before = globalThis.__preparedTest.starts.length
  // Shown the record, without tide_submit: refused as any start, and nothing runs.
  const reader = await start(READER, { prepared: id })
  assert.equal(reader.status, 403)
  // Holds tide_submit, not shown the record: nothing about the record is said, and nothing runs.
  const stranger = await start(STRANGER, { prepared: id })
  assert.equal(stranger.status, 404)
  assert.equal(stranger.body.state, "refused")
  // The writer token names nobody: no start.
  assert.equal((await start("writer", { prepared: id })).status, 401)
  assert.equal((await start(STARTER, { prepared: "f".repeat(32) })).status, 404)
  assert.equal((await start(STARTER, { prepared: "not-an-id" })).status, 400)
  assert.equal(globalThis.__preparedTest.starts.length, before)
  assert.equal((await read(STARTER, id)).body.prepared.state, "waiting")
})

test("the plan of a prepared session is asked without naming it, and the model reaches mct as a flag of the list", async () => {
  const plan = await start(STARTER, { run: false, expect: undefined })
  assert.equal(plan.status, 200)
  assert.equal(plan.body.state, "ready")
  const asked = globalThis.__preparedTest.starts.at(-1)
  assert.equal(asked.launch, "miadia2 --model claude-fable-5-2")
  assert.equal(asked.run, false)
  const refused = await start(STARTER, { run: false, expect: undefined, model: "claude-fable-5-2 --dangerously-skip-permissions" })
  assert.equal(refused.status, 400)
})

test("the person it is shown to starts it once: the record says who and as which session, and the ledger has one line", async () => {
  const id = globalThis.__preparedTest.factoryRecord
  const started = await start(STARTER, { prepared: id, session: "t2-the-name-he-chose-2611142301" })
  assert.equal(started.status, 200)
  assert.equal(started.body.state, "started")
  assert.equal(started.body.ledger, undefined)
  assert.equal(started.body.prepared, undefined)
  const asked = globalThis.__preparedTest.starts.at(-1)
  assert.equal(asked.session, "t2-the-name-he-chose-2611142301")
  assert.equal(asked.prompt, PROMPT)
  assert.equal("prepared" in asked, false)
  const after = await read(STARTER, id)
  assert.equal(after.body.prepared.state, "started")
  assert.equal(after.body.prepared.started.session, "t2-the-name-he-chose-2611142301")
  assert.equal(after.body.prepared.started.pane, "%42")
  assert.deepEqual(after.body.prepared.started.by, { kind: "person", id: STARTER.id, name: STARTER.name })
  // A record that no longer waits is answered without its prompt, and is off the list.
  assert.equal("prompt" in after.body.prepared, false)
  const waiting = await (await list.GET(req("/api/tide/prepared", { who: STARTER }))).json()
  assert.deepEqual(waiting.prepared, [])
  const lines = ledger().filter((l) => l.id === id)
  assert.deepEqual(lines.map((l) => l.act), ["prepared", "started"])
  assert.deepEqual(lines[1].by, { kind: "person", id: STARTER.id, name: STARTER.name })
  assert.equal(lines[1].as, "t2-the-name-he-chose-2611142301")
  // The team ledger has its line too, as for any start.
  const team = fs.readFileSync(path.join(process.env.MIADI_FACTORY_DIR, "team-assignments.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  assert.equal(team.length, 1)
  assert.equal(team[0].started.launch, "miadia2 --model claude-fable-5-2")
  // A second start from the same record is refused before anything runs.
  const count = globalThis.__preparedTest.starts.length
  const again = await start(STARTER, { prepared: id })
  assert.equal(again.status, 409)
  assert.match(again.body.reason, /no longer waits: it was started/)
  assert.equal(globalThis.__preparedTest.starts.length, count)
})

test("a withdrawal is its preparer's, or an admin's it is shown to, and nothing is deleted", async () => {
  const mine = (await create(STARTER, { shown_to: [ADMIN.id, READER.id], session: "t2-to-withdraw" })).body.prepared
  const del = async (who, id, headers = {}) => {
    const r = await one.DELETE(req(`/api/tide/prepared/${id}`, { method: "DELETE", who, headers }), ctx(id))
    return { status: r.status, body: await r.json() }
  }
  assert.equal((await del(null, mine.id)).status, 401)
  assert.equal((await del(STRANGER, mine.id)).status, 404)
  // Shown it, with the read tier: the write gate refuses first.
  assert.equal((await del(READER, mine.id)).status, 403)
  assert.equal((await del(STARTER, mine.id, { "sec-fetch-site": "cross-site" })).status, 403)
  // Software did not prepare it: it does not see it.
  assert.equal((await del("writer", mine.id)).status, 404)
  assert.equal((await read(ADMIN, mine.id)).body.may_withdraw, true)
  const done = await del(ADMIN, mine.id)
  assert.equal(done.status, 200)
  assert.equal(done.body.prepared.state, "withdrawn")
  assert.deepEqual(done.body.prepared.withdrawn.by, { kind: "person", id: ADMIN.id, name: ADMIN.name })
  assert.equal("prompt" in done.body.prepared, false)
  assert.equal(fs.existsSync(path.join(process.env.MIADI_TIDE_PREPARED_DIR, `${mine.id}.json`)), true)
  assert.equal((await del(STARTER, mine.id)).status, 409)
  assert.equal((await start(STARTER, { prepared: mine.id })).status, 409)
  // A participant it is shown to, who did not prepare it and is no admin, may not withdraw.
  const theirs = (await create(ADMIN, { shown_to: [STARTER.id], session: "t2-not-his" })).body.prepared
  assert.equal((await del(STARTER, theirs.id)).status, 403)
  assert.equal((await read(STARTER, theirs.id)).body.prepared.state, "waiting")
})

test("a store under a root the viewer serves answers 500 and keeps nothing", async () => {
  const was = process.env.MIADI_TIDE_PREPARED_DIR
  process.env.MIADI_TIDE_PREPARED_DIR = path.join(process.env.MIADI_VIEW_ROOTS, "prepared")
  try {
    const made = await create(STARTER)
    assert.equal(made.status, 500)
    assert.match(made.body.error, /under a root the viewer serves/)
    assert.equal(fs.existsSync(process.env.MIADI_TIDE_PREPARED_DIR), false)
  } finally {
    process.env.MIADI_TIDE_PREPARED_DIR = was
  }
})
