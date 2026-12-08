/**
 * Weaverbird opens a drawing an episode keeps: miadi-chronicle://<episode>/diagrams/<file>
 * (rispecs/shared-drawing/SPEC.md, phase 2; jgwill/Miadi#1216).
 *
 * The claims: the address names the episode by its number or its folder, and anything else is
 * 400; a number several episodes share opens the first folder by name and names the others, as
 * the room does; the drawing comes with its marks and the room's full-screen view; a link, a file
 * that is not there and a hidden episode are 404 and say nothing more; a file over 1.5 MB is 413;
 * the route keeps its gate (401 with no token, 403 without weaverbird_read) and asks GitHub
 * nothing for an episode's drawing.
 *
 * The chronicle is a temporary MIADI_CHRONICLE_ROOT; people come from real credentials in a
 * temporary MIADI_IDENTITY_DIR, the wheel is the stub that answers their nodes.
 *
 * Run: node --experimental-transform-types --test tests/weaverbird-episode-drawing.test.mjs
 */
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-weaverbird-ep"
const IGGY = "node:human:test:iggy"
const PARTICIPANT = "node:human:test:participant"
const FIRST = "2026-12-03-episode-587-the-threshold"
const SECOND = "2026-12-05-episode-587-a-second-with-the-same-number"
const COMMUNITY = "2026-12-04-episode-588-for-the-community"
const ERD = { settings: { name: "InterpretationLayer" }, entities: [{ name: "Episode", attributes: [{ name: "id", key: "pk", type: "string" }] }], relationships: [] }
const MARKS = {
  doc: "flow.erdf.json",
  marks: [
    { id: "m1", kind: "question", elements: ["entity:Episode"], text: "Is an episode its own interpretation?", author: { id: "mia", name: "Mia", role: "agent" }, at: "2026-12-07T20:00:00.000Z", status: "open" },
    { id: "m2", kind: "comment", text: "Read it twice.", author: { id: "node:human:guillaume", name: "Guillaume", role: "person" }, at: "2026-12-07T20:05:00.000Z", status: "resolved" },
  ],
}

let root, outside, identityDir, route, lib, realFetch
let fetched = 0
const tokens = {}

const person = (id, name, role, grants = []) => ({ id, name, type: "human", metadata: { kind: "person", role, status: "active", grants }, created_at: "2026-12-06T00:00:00.000Z", updated_at: "2026-12-06T00:00:00.000Z" })
const put = (file, body) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, typeof body === "string" ? body : JSON.stringify(body))
}

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "weaverbird-chronicle-"))
  outside = fs.mkdtempSync(path.join(os.tmpdir(), "weaverbird-outside-"))
  const first = path.join(root, FIRST, "diagrams")
  put(path.join(first, "flow.erdf.json"), ERD)
  put(path.join(first, "flow.erdf.marks.json"), MARKS)
  put(path.join(first, "read-gate.dmdf.json"), { settings: { name: "read-gate" }, decisions: [] })
  put(path.join(first, "wrapped.smdf.json"), { stateMachine: { settings: { name: "Wrapped" }, states: [] } })
  put(path.join(first, "broken.smdf.json"), "{ not json")
  put(path.join(first, "large.smdf.json"), JSON.stringify({ pad: "x".repeat(1_600_000) }))
  put(path.join(outside, "secret.erdf.json"), { settings: { name: "Outside" }, entities: [] })
  fs.symlinkSync(path.join(outside, "secret.erdf.json"), path.join(first, "linked.erdf.json"))
  put(path.join(root, SECOND, "diagrams", "flow.erdf.json"), { ...ERD, settings: { name: "TheSecond" } })
  put(path.join(root, COMMUNITY, "episode.yaml"), "audience: community\n")
  put(path.join(root, COMMUNITY, "diagrams", "circle.smdf.json"), { settings: { name: "Circle" }, states: [] })
  process.env.MIADI_CHRONICLE_ROOT = root

  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  identityDir = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-identity-"))
  process.env.MIADI_IDENTITY_DIR = identityDir
  const store = new JsonlCredentialStore(path.join(identityDir, "credentials.jsonl"))
  tokens.iggy = (await store.issue(IGGY, "test")).token
  tokens.participant = (await store.issue(PARTICIPANT, "test")).token
  globalThis.__testWheelNodes = {
    [IGGY]: person(IGGY, "Iggy", "participant", ["weaverbird_read"]),
    [PARTICIPANT]: person(PARTICIPANT, "Participant", "participant"),
  }
  realFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    if (String(input).includes("api.github.com")) fetched++
    return new Response("{}", { status: 404 })
  }
  lib = await importRoute("lib/weaverbird/episode-drawing.ts")
  route = await importRoute("app/api/weaverbird/drawing/route.ts")
})

after(() => {
  globalThis.fetch = realFetch
  for (const dir of [root, outside, identityDir]) fs.rmSync(dir, { recursive: true, force: true })
})

const ask = (address, token) =>
  route.GET(new Request(`http://127.0.0.1:3335/api/weaverbird/drawing?address=${encodeURIComponent(address)}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }))

test("an episode's drawing is named by the episode's number or folder, then diagrams/, then its file", () => {
  const byNumber = lib.parseEpisodeDrawingAddress("miadi-chronicle://587/diagrams/flow.erdf.json")
  assert.equal(byNumber.ok, true)
  assert.deepEqual(byNumber.value, { address: "miadi-chronicle://587/diagrams/flow.erdf.json", episode: "587", file: "flow.erdf.json", kind: "erd" })
  assert.equal(lib.parseEpisodeDrawingAddress(`miadi-chronicle://${FIRST}/diagrams/read-gate.dmdf.json`).value.kind, "decision")
  assert.equal(lib.parseEpisodeDrawingAddress("miadi-chronicle:587/diagrams/flow.erdf.json").ok, true, "the rootless form reads too")
  for (const bad of ["miadi-chronicle://587", "miadi-chronicle://587/captures/flow.erdf.json", "miadi-chronicle://587/diagrams/notes.md", "miadi-chronicle://587/diagrams/sub/flow.erdf.json", "miadi-chronicle://..%2F/diagrams/flow.erdf.json", "miadi-chronicle://the-threshold/diagrams/flow.erdf.json"]) {
    const refused = lib.parseEpisodeDrawingAddress(bad)
    assert.equal(refused.ok, false, bad)
    assert.equal(refused.status, 400, bad)
  }
})

test("a number several episodes share opens the first folder by name and names the others", () => {
  assert.deepEqual(lib.episodeFolderOf("587"), { folder: FIRST, number: 587, alternates: [SECOND] })
  assert.deepEqual(lib.episodeFolderOf(SECOND), { folder: SECOND, number: 587 })
  assert.equal(lib.episodeFolderOf("999"), null)
})

test("the drawing comes with its marks and the room's full-screen view", async () => {
  const before = fetched
  const res = await ask("miadi-chronicle://587/diagrams/flow.erdf.json", tokens.iggy)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("cache-control"), "no-store")
  const body = await res.json()
  assert.equal(body.from, "episode")
  assert.equal(body.kind, "erd")
  assert.equal(body.name, "InterpretationLayer")
  assert.deepEqual(body.definition, ERD)
  assert.deepEqual(body.marks.map((m) => [m.id, m.status]), [["m1", "open"], ["m2", "resolved"]])
  assert.equal(body.source.episode, FIRST)
  assert.equal(body.source.number, 587)
  assert.deepEqual(body.source.alternates, [SECOND])
  assert.equal(body.source.full, true)
  assert.equal(body.source.url, `/chronicle/${FIRST}?diagram=flow.erdf.json`)
  assert.equal(body.open, `/weaverbird?address=${encodeURIComponent("miadi-chronicle://587/diagrams/flow.erdf.json")}`)
  assert.deepEqual(body.read_by, { id: IGGY, name: "Iggy" })
  assert.equal(fetched, before, "GitHub is not asked for an episode's drawing")
})

test("a kind the room does not show opens the room; a wrapped machine is drawn unwrapped", async () => {
  const decision = await (await ask(`miadi-chronicle://${FIRST}/diagrams/read-gate.dmdf.json`, tokens.iggy)).json()
  assert.equal(decision.source.full, false)
  assert.equal(decision.source.url, `/chronicle/${FIRST}`)
  assert.deepEqual(decision.marks, [])
  const machine = await (await ask("miadi-chronicle://587/diagrams/wrapped.smdf.json", tokens.iggy)).json()
  assert.equal(machine.name, "Wrapped")
  assert.deepEqual(machine.definition, { settings: { name: "Wrapped" }, states: [] })
})

test("a link, a file that is not there and an episode that is not there are 404; a broken file 422; a large one 413", async () => {
  const linked = await ask("miadi-chronicle://587/diagrams/linked.erdf.json", tokens.iggy)
  assert.equal(linked.status, 404)
  assert.ok(!(await linked.text()).includes("Outside"))
  const absent = await ask("miadi-chronicle://587/diagrams/absent.erdf.json", tokens.iggy)
  assert.equal(absent.status, 404)
  assert.deepEqual((await absent.json()).room, { url: `/chronicle/${FIRST}`, number: 587 }, "a drawing missing from an episode that exists names its room")
  const nowhere = await ask("miadi-chronicle://999/diagrams/flow.erdf.json", tokens.iggy)
  assert.equal(nowhere.status, 404)
  assert.equal((await nowhere.json()).room, undefined)
  assert.equal((await ask("miadi-chronicle://587/diagrams/broken.smdf.json", tokens.iggy)).status, 422)
  assert.equal((await ask("miadi-chronicle://587/diagrams/large.smdf.json", tokens.iggy)).status, 413)
})

test("an episode hidden from the caller answers as one that is not there", async () => {
  const address = lib.parseEpisodeDrawingAddress(`miadi-chronicle://${COMMUNITY}/diagrams/circle.smdf.json`).value
  const hidden = await lib.readEpisodeDrawing(address, { hidden: (folder) => folder === COMMUNITY })
  assert.deepEqual(hidden, { ok: false, status: 404, error: `No episode ${COMMUNITY}` }, "and names no room")
  // A reader the gate admits is signed in, and a community episode is theirs to read.
  assert.equal((await ask(`miadi-chronicle://${COMMUNITY}/diagrams/circle.smdf.json`, tokens.iggy)).status, 200)
})

test("the gate holds for an episode's drawing: 401 with no token, 403 without weaverbird_read, the writer token opens it", async () => {
  const address = "miadi-chronicle://587/diagrams/flow.erdf.json"
  assert.equal((await ask(address, null)).status, 401)
  const refused = await ask(address, tokens.participant)
  assert.equal(refused.status, 403)
  assert.equal((await refused.json()).permission, "weaverbird_read")
  assert.equal((await ask(address, WRITER)).status, 200)
})

test("an address of neither kind is 400 with both forms in the hint", async () => {
  const res = await ask("https://example.com/flow.erdf.json", tokens.iggy)
  assert.equal(res.status, 400)
  const body = await res.json()
  assert.match(body.hint, /rise:\/\//)
  assert.match(body.hint, /miadi-chronicle:\/\/<episode>\/diagrams\/<file>/)
})
