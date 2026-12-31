/**
 * The two doors a person writes through on /plans/<id>, against the real handlers: an answer that types into
 * an agent, and a request that has Miette write to it (jgwill/Miadi#1512). Both carry the steer route's gate.
 *
 * Run:
 *   node --experimental-transform-types --test tests/plan-room-doors.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs", "@miadi/voice": "voice-ledger.mjs", "@/lib/session-gate": "session-gate-open.mjs" } })

const WRITER = "test-writer-token-jgwill-miadi-1512-writer0"
const READER = "test-reader-token-jgwill-miadi-1512-reader0"
let root
const routes = {}

before(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), "miadi1512-"))
  Object.assign(process.env, { NODE_ENV: "development", KV_REST_API_URL: "http://127.0.0.1:1", KV_REST_API_TOKEN: "test-kv-token", MIADI_API_TOKEN_READER: READER, MIADI_API_TOKEN_WRITER: WRITER, MIADI_MIETTE_STATE_DIR: path.join(root, "seats"), MIADI_SESSIONDATA_ROOT: path.join(root, "captures"), TIDE_TMUX_BIN: "/bin/false" })
  delete process.env.NEXT_PUBLIC_MIADI_API_TOKEN_READER
  await fs.mkdir(path.join(root, "seats", "work"), { recursive: true })
  await fs.writeFile(path.join(root, "seats", "work", "seat.json"), JSON.stringify({ planning_tmux: "work", seat: "work-miette-insight" }))
  routes.answer = await importRoute("app/api/plans/[id]/answer/route.ts")
  routes.acts = await importRoute("app/api/plans/[id]/acts/route.ts")
})
after(() => fs.rm(root, { recursive: true, force: true }))

const post = (door, body, { token = WRITER, id = "work" } = {}) =>
  routes[door].POST(new Request(`http://localhost:3335/api/plans/${id}/${door}`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }), { params: Promise.resolve({ id }) })
const answer = { expect: "x", option: 1, reading: null, changes: [], words: "", text: null }
const act = { act: "offered", code: "M1", reading: "insight-1.md", changes: [], words: "", text: "M1. Ask." }

test("neither door opens without a writer", async () => {
  for (const [door, body] of [["answer", answer], ["acts", act]]) for (const token of [null, READER]) assert.ok([401, 403].includes((await post(door, body, { token })).status), `${door} ${token}`)
})

test("a body that is not an answer or a request is refused before anything is read", async () => {
  for (const [door, body] of [["answer", { ...answer, option: "1" }], ["answer", { ...answer, changes: [{ code: "V1", choice: "maybe", note: "" }] }], ["acts", { ...act, act: "approve" }], ["acts", { ...act, code: null }], ["acts", { ...act, act: "carry" }]]) assert.equal((await post(door, body)).status, 400, JSON.stringify(body))
  assert.equal((await post("acts", act, { id: "..%2F" })).status, 400)
})

test("with no session running, both say so and nothing is kept", async () => {
  for (const [door, body] of [["answer", answer], ["acts", act]]) {
    const r = await post(door, body)
    assert.equal(r.status, 409, door)
    assert.equal((await r.json()).code, "not_running")
  }
  await assert.rejects(fs.access(path.join(root, "seats", "work", "work", "plans")))
})
