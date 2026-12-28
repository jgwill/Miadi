/**
 * A ceremony as a shared creation: the text, who accepted it, and the one answer code reads (jgwill/Miadi#1440):
 *
 *   docs/agreements/shared-creation/<version>.json   the words, one file for each version
 *   lib/shared-creation.ts                           the checksum, the acts, where each person stands
 *   GET /api/ceremony/<id>/agreement                 the answer, for whoever may read the ceremony
 *
 * Run:
 *   node --experimental-transform-types --test tests/shared-creation.test.mjs
 *
 * The wheel and the companion's page are stubs of this file. Every name, login and word but the agreement's is invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { REPO_ROOT, registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const T0 = "2026-12-08T12:00:00.000Z"
const id = (n) => `node:human:17897104${n}:person`
/** ana facilitates, ben and dov sit there, eve took part once without a seat, fay is elsewhere, ori is an agent there. */
const PEOPLE = { ana: id("64906"), ben: id("66321"), dov: id("66400"), eve: id("66500"), fay: id("66600"), ori: id("66700") }
const CIRCLE = "circle:1796000000000:made01"
const HERE = "11111111-71d8-415f-a3ea-61064bdee6d4"
const THERE = "22222222-71d8-415f-a3ea-61064bdee6d4"
const PAGE = "https://page.example:8443"

const person = (key, name, more = {}) => ({ id: PEOPLE[key], name, type: "human", metadata: { kind: "person", role: "participant", email: `${key}@example.org`, ...more }, created_at: T0, updated_at: T0 })
const held = (ceremony, participants = []) => ({ id: ceremony, type: "talking_circle", direction: "east", participants, medicines_used: [], intentions: ["a made-up circle"], timestamp: T0, circle_id: CIRCLE })
const nodes = new Map(
  [person("ana", "Ana"), person("ben", "Ben"), person("dov", "Dov"), person("eve", "Eve"), person("fay", "Fay", { role: "admin" }), { ...person("ori", "Ori", { role: "companion_ai" }), type: "agent" }, circleNode({ id: CIRCLE, name: "A made-up circle", intention: "a made-up circle", facilitator_id: PEOPLE.ana }, T0)].map((n) => [n.id, n]),
)
const edges = [membershipEdge(PEOPLE.ana, CIRCLE, "facilitator", T0), membershipEdge(PEOPLE.ben, CIRCLE, "member", T0), membershipEdge(PEOPLE.dov, CIRCLE, "member", T0), membershipEdge(PEOPLE.ori, CIRCLE, "member", T0)]
const ceremonies = new Map([[HERE, held(HERE, [PEOPLE.eve])], [THERE, held(THERE)]])

const dir = mkdtempSync(join(tmpdir(), "shared-creation-"))
const identity = join(dir, "identity")
const file = join(identity, "agreements.jsonl")
const servers = [], tokens = {}
let door, shared, wheelUp = true, methods = []

const listen = async (answer) => {
  const server = createServer((request, response) => {
    methods.push(request.method)
    answer(new URL(request.url, "http://stub"), (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

before(async () => {
  mkdirSync(identity, { recursive: true })
  const wheel = await listen((u, send) => {
    if (!wheelUp) return send(503, { error: "the stub wheel is away" })
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname.startsWith("/api/nodes/")) {
      const node = nodes.get(decodeURIComponent(u.pathname.slice("/api/nodes/".length)))
      return node ? send(200, { node }) : send(404, { error: "Node not found" })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) {
      const ceremony = ceremonies.get(decodeURIComponent(u.pathname.slice("/api/ceremonies/".length)))
      return ceremony ? send(200, { ceremony }) : send(404, { error: "Ceremony not found" })
    }
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  const page = await listen((u, send) => (u.pathname === "/api/links" ? send(200, { page: `${PAGE}/` }) : send(404, {})))
  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_FACTORY_PERSON"]) delete process.env[name]
  Object.assign(process.env, { MIADI_CHRONICLE_MW_URL: wheel, MIADI_IDENTITY_DIR: identity, MIADI_PHONE_CAPTURE_URL: page, MIADI_API_TOKEN_WRITER: "test-writer-token-shared-creation" })
  const credentials = new JsonlCredentialStore(join(identity, "credentials.jsonl"))
  for (const key of Object.keys(PEOPLE)) tokens[key] = (await credentials.issue(PEOPLE[key], "test")).token
  tokens.writer = process.env.MIADI_API_TOKEN_WRITER
  shared = await importRoute("lib/shared-creation.ts")
  door = await importRoute("app/api/ceremony/[id]/agreement/route.ts")
})
beforeEach(() => {
  wheelUp = true
  methods = []
  rmSync(file, { force: true })
})
after(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))
  rmSync(dir, { recursive: true, force: true })
})

let n = 0
const act = (key, at, more = {}) => ({ schema: "miadi.agreement-acceptance.v1", id: `made-up-${n++}`, at, act: "accept", ceremony: HERE, person: { id: PEOPLE[key], name: key }, login: `${key}@tail.example`, text: { id: "shared-creation", version: 1, sha256: shared.AGREEMENT_TEXT.sha256, lang: "en" }, by: { door: "companion-page", device: "a phone" }, ...more })
const keep = (...acts) => writeFileSync(file, acts.map((one) => (typeof one === "string" ? one : JSON.stringify(one))).join("\n") + "\n")
const ask = async (who, ceremony = HERE) => {
  const r = await door.GET(new Request(`https://miadi.test/api/ceremony/${ceremony}/agreement`, { headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} }), { params: Promise.resolve({ id: ceremony }) })
  return { status: r.status, cache: r.headers.get("cache-control"), body: await r.json() }
}
const standing = (body) => Object.fromEntries(body.people.map((one) => [one.name, one.holds]))

test("the words of a version never change: a changed word is a new file with its own checksum", () => {
  const PINNED = { 1: "48982dd0a528784a12884cdf31492d7af00adf7b0aa121d33520f2bd28176644" }
  const files = readdirSync(join(REPO_ROOT, "docs/agreements/shared-creation")).sort((a, b) => parseInt(a) - parseInt(b))
  assert.deepEqual(files, Object.keys(PINNED).map((version) => `${version}.json`))
  assert.deepEqual(shared.AGREEMENT_TEXTS.map((text) => [text.version, text.sha256]), Object.entries(PINNED).map(([version, sha256]) => [Number(version), sha256]))
  for (const text of shared.AGREEMENT_TEXTS) {
    assert.equal(text.points.en.length, text.points.fr.length)
    const [written] = [JSON.parse(readFileSync(join(REPO_ROOT, "docs/agreements/shared-creation", `${text.version}.json`), "utf8"))]
    assert.notEqual(shared.checksumOf({ ...written, points: { ...written.points, fr: [...written.points.fr.slice(1), "autre"] } }), text.sha256, "a word of either language counts")
  }
})

test("nobody has accepted: every person seated there is listed as not having, and no agent is", async () => {
  const { status, cache, body } = await ask("ben")
  assert.equal(status, 200)
  assert.equal(cache, "no-store")
  assert.equal(body.shared_creation, false)
  assert.deepEqual(standing(body), { Ana: false, Ben: false, Dov: false, Eve: false })
  assert.ok(body.people.every((one) => one.seat && one.accepted === null && one.stopped_at === null && one.before.length === 0))
  assert.deepEqual(body.you, { person: PEOPLE.ben, name: "Ben", seat: true })
  assert.equal(body.accept_at, `${PAGE}/api/agreement`)
  assert.equal(body.text.version, 1)
  assert.deepEqual(body.earlier_texts, [])
})

test("one person accepts: the ceremony is a shared creation, and the others have still not accepted", async () => {
  keep(act("ben", "2026-12-26T00:10:00.000Z"), act("dov", "2026-12-26T00:11:00.000Z", { ceremony: THERE }))
  const { body } = await ask("ana")
  assert.equal(body.shared_creation, true)
  assert.deepEqual(standing(body), { Ben: true, Ana: false, Dov: false, Eve: false })
  assert.deepEqual(body.people[0].accepted, { at: "2026-12-26T00:10:00.000Z", version: 1, sha256: body.text.sha256, current: true })
  assert.deepEqual(standing((await ask("ana", THERE)).body), { Dov: true, Ana: false, Ben: false }, "another ceremony is met separately")
})

test("no login leaves this host, and nothing of the device either", async () => {
  keep(act("ben", "2026-12-26T00:10:00.000Z"))
  const text = JSON.stringify((await ask("ana")).body)
  for (const kept of ["tail.example", "a phone", "example.org"]) assert.ok(!text.includes(kept), kept)
})

test("stopping ends what comes after and keeps what was accepted, and accepting again holds again", async () => {
  keep(act("ben", "2026-12-26T00:10:00.000Z"), act("ben", "2026-12-27T00:10:00.000Z", { act: "stop" }))
  let ben = (await ask("ana")).body.people.find((one) => one.name === "Ben")
  assert.equal(ben.holds, false)
  assert.equal(ben.accepted.at, "2026-12-26T00:10:00.000Z")
  assert.equal(ben.stopped_at, "2026-12-27T00:10:00.000Z")
  keep(act("ben", "2026-12-26T00:10:00.000Z"), act("ben", "2026-12-27T00:10:00.000Z", { act: "stop" }), act("ben", "2026-12-28T00:10:00.000Z"))
  ben = (await ask("ana")).body.people.find((one) => one.name === "Ben")
  assert.deepEqual([ben.holds, ben.stopped_at, ben.before.map((one) => one.at)], [true, null, ["2026-12-26T00:10:00.000Z"]])
  assert.deepEqual(shared.standingOf([act("dov", T0, { act: "stop" })]), { holds: false, accepted: null, stopped_at: null, before: [] }, "nobody stops what they never accepted")
})

test("an acceptance of another version holds and is not the current one", () => {
  const older = act("ben", T0, { text: { id: "shared-creation", version: 0, sha256: "0".repeat(64) } })
  const { holds, accepted } = shared.standingOf([older])
  assert.deepEqual([holds, accepted.current], [true, false])
})

test("a person who left stays named with what they accepted, without a seat", async () => {
  keep(act("fay", "2026-12-26T00:10:00.000Z"))
  const fay = (await ask("ana")).body.people.find((one) => one.person === PEOPLE.fay)
  assert.deepEqual([fay.seat, fay.holds], [false, true])
})

test("a line that is not an acceptance counts for nothing", async () => {
  const good = act("ben", "2026-12-26T00:10:00.000Z")
  keep("not json", { ...good, schema: "other" }, { ...good, login: "" }, { ...good, person: { name: "Ben" } }, { ...good, act: "yes" }, { ...good, at: "soon" }, { ...good, text: { id: "terms", version: 1, sha256: "x" } }, "null")
  assert.equal((await ask("ana")).body.shared_creation, false)
})

test("whoever reads the ceremony reads the answer, and nobody else", async () => {
  assert.equal((await ask(null)).status, 401)
  assert.equal((await ask("eve")).status, 200, "she took part in it")
  assert.equal((await ask("eve", THERE)).status, 403)
  assert.equal((await ask("ori")).status, 200, "an agent with a seat reads it")
  assert.equal((await ask("fay")).body.you.seat, false, "an administrator reads it, and has no seat")
  assert.equal((await ask("writer")).body.you, null)
  assert.equal((await ask("ana", "33333333-71d8-415f-a3ea-61064bdee6d4")).status, 404)
})

test("when the wheel or the record cannot be read, the answer is an error and never 'nobody accepted'", async () => {
  wheelUp = false
  assert.ok((await ask("ana")).status >= 500)
  wheelUp = true
  mkdirSync(file)
  assert.ok((await ask("ana")).status >= 500)
  rmSync(file, { recursive: true })
})

test("its card takes the top of the page only where somebody holds it, and one line says who", async () => {
  const { agreementPlace, agreementLine } = await importRoute("lib/agreement-line.ts")
  assert.equal(agreementPlace({ shared: true, seated: false, closed: true }), "top")
  assert.equal(agreementPlace({ shared: false, seated: true, closed: false }), "foot", "nobody makes a piece together there")
  assert.equal(agreementPlace({ shared: false, seated: true, closed: true }), null)
  assert.equal(agreementPlace({ shared: false, seated: false, closed: false }), null)
  const said = (more) => ["en", "fr"].map((lang) => agreementLine(lang, { holding: [], ...more }))
  assert.deepEqual(said({}), ["read the text", "lire le texte"])
  assert.deepEqual(said({ holding: ["Ana"] }), ["Ana accepted", "Ana a accepté"])
  assert.deepEqual(said({ holding: ["Ana", "Ben"] }), ["Ana and Ben accepted", "Ana et Ben ont accepté"])
  assert.deepEqual(said({ holding: ["Ana", "Ben", "Dov"] }), ["Ana and 2 others accepted", "Ana et 2 autres ont accepté"])
  assert.deepEqual(said({ holding: ["Ana", "Ben"], accepted: "2026-12-26T15:10:00.000Z" }), ["you accepted 26 Dec", "accepté le 26 déc."])
  assert.deepEqual(said({ holding: ["Ben"], accepted: "2026-12-26T15:10:00.000Z", waits: true }), ["a new version to read", "nouvelle version"])
})

test("no door of this application accepts: the route only reads, whatever token is presented", async () => {
  assert.deepEqual(Object.keys(door).filter((name) => /^[A-Z]+$/.test(name)), ["GET"])
  await ask("writer")
  assert.ok(methods.every((method) => method === "GET"))
})
