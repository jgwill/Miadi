/**
 * GET /api/weaverbird/drawing: an agent opens a repository drawing with its own Miadi token
 * (rispecs/weaverbird/SPEC.md, D1 and D2).
 *
 * The claims: no token is 401 from any network, loopback included; a person who neither holds
 * weaverbird_read nor reads the API is 403 naming the permission; the permission, the API read
 * tier and the shared writer token each open the drawing; taking the permission back refuses
 * the next request; a repository outside WEAVERBIRD_REPOSITORIES is 404 and GitHub is not asked;
 * the factory's GitHub token is sent to GitHub and appears in no answer.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the wheel is a stub
 * that answers their nodes; GitHub is tests/helpers/fake-github.mjs behind globalThis.fetch.
 *
 * Run: node --experimental-transform-types --test tests/weaverbird-drawing-route.test.mjs
 */
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { fakeGithub, ERD, ERD_PATH, SHA } from "./helpers/fake-github.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-weaverbird-w0"
const GH = "test-factory-github-token-weaverbird"
const IGGY = "node:human:test:iggy"
const PARTICIPANT = "node:human:test:participant"
const AI = "node:human:test:integration-ai"
const ADDRESS = `rise://jgwill/Miadi/${ERD_PATH}@feature/shorts-registration-spec`

let route, identityDir, github, realFetch
const tokens = {}

const person = (id, name, role, grants = []) => ({ id, name, type: "human", metadata: { kind: "person", role, status: "active", grants }, created_at: "2026-12-06T00:00:00.000Z", updated_at: "2026-12-06T00:00:00.000Z" })

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.WEAVERBIRD_REPOSITORIES
  delete process.env.WEAVERBIRD_GITHUB_TOKEN
  process.env.MIADI_FACTORY_GITHUB_TOKEN = GH
  identityDir = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-identity-"))
  process.env.MIADI_IDENTITY_DIR = identityDir
  const store = new JsonlCredentialStore(path.join(identityDir, "credentials.jsonl"))
  tokens.iggy = (await store.issue(IGGY, "test")).token
  tokens.participant = (await store.issue(PARTICIPANT, "test")).token
  tokens.ai = (await store.issue(AI, "test")).token
  globalThis.__testWheelNodes = {
    [IGGY]: person(IGGY, "Iggy", "participant", ["weaverbird_read"]),
    [PARTICIPANT]: person(PARTICIPANT, "Participant", "participant"),
    [AI]: person(AI, "Integration", "integration_ai"),
  }
  github = fakeGithub()
  realFetch = globalThis.fetch
  globalThis.fetch = github.impl
  route = await importRoute("app/api/weaverbird/drawing/route.ts")
})

after(() => {
  globalThis.fetch = realFetch
  fs.rmSync(identityDir, { recursive: true, force: true })
})

const ask = (address, token, origin = "http://127.0.0.1:3335", extra = {}) =>
  route.GET(new Request(`${origin}/api/weaverbird/drawing${address === null ? "" : `?address=${encodeURIComponent(address)}`}`, { headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra } }))

test("no token is 401, from loopback as from the tailnet", async () => {
  const loopback = await ask(ADDRESS, null)
  assert.equal(loopback.status, 401)
  assert.match((await loopback.json()).error, /Sign in first/)
  const tailnet = await ask(ADDRESS, null, "https://miadi.tail3b11eb.ts.net", { "x-forwarded-for": "100.101.102.103", "tailscale-user-login": "someone@example.com" })
  assert.equal(tailnet.status, 401)
})

test("a person without weaverbird_read and without the API tier is 403, naming the permission", async () => {
  const res = await ask(ADDRESS, tokens.participant)
  assert.equal(res.status, 403)
  const body = await res.json()
  assert.equal(body.permission, "weaverbird_read")
  assert.match(body.message, /participant/)
})

test("with weaverbird_read, the agent receives the drawing, pinned, with where to open it on the canvas", async () => {
  const before = github.calls.length
  const res = await ask(ADDRESS, tokens.iggy)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("cache-control"), "no-store")
  const text = await res.text()
  assert.ok(!text.includes(GH), "the factory's GitHub token is in no answer")
  const body = JSON.parse(text)
  assert.equal(body.kind, "erd")
  assert.deepEqual(body.definition, ERD)
  assert.equal(body.source.repository, "jgwill/Miadi")
  assert.equal(body.source.commit, SHA)
  assert.equal(body.open, `/weaverbird?address=${encodeURIComponent(ADDRESS)}`)
  assert.deepEqual(body.read_by, { id: IGGY, name: "Iggy" })
  const sent = github.calls.slice(before)
  assert.ok(sent.length > 0 && sent.every((c) => c.authorization === `Bearer ${GH}`))
})

test("the API read tier and the shared writer token open it too", async () => {
  assert.equal((await ask(ADDRESS, tokens.ai)).status, 200)
  assert.equal((await ask(ADDRESS, WRITER)).status, 200)
})

test("taking weaverbird_read back refuses the very next request", async () => {
  globalThis.__testWheelNodes[IGGY].metadata.grants = []
  assert.equal((await ask(ADDRESS, tokens.iggy)).status, 403)
  globalThis.__testWheelNodes[IGGY].metadata.grants = ["weaverbird_read"]
  assert.equal((await ask(ADDRESS, tokens.iggy)).status, 200)
})

test("an address that is missing or not a drawing's is 400, with the form to use", async () => {
  const missing = await ask(null, tokens.iggy)
  assert.equal(missing.status, 400)
  assert.match((await missing.json()).hint, /rise:\/\//)
  assert.equal((await ask("rise://jgwill/Miadi/rispecs/AGENTS.md", tokens.iggy)).status, 400)
})

test("a repository outside WEAVERBIRD_REPOSITORIES is 404 and GitHub is not asked", async () => {
  const before = github.calls.length
  const res = await ask("rise://someone/private/rispecs/x.erdf.json@main", tokens.iggy)
  assert.equal(res.status, 404)
  assert.equal(github.calls.length, before)
})
