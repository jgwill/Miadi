/**
 * Reading an episode's foundation documents with one narrow grant (jgwill/Miadi#905, #906).
 *
 * The claim: a person given only `chronicle_foundations_read` reads a
 * foundation's Markdown whole through GET …/foundations/<topic>/<file>.md,
 * and nothing else. The same token carries no API tier, so `requireApiAccess`,
 * the gate of every protected route, still refuses it. Unticking the grant
 * refuses the very next read. The room's public file door is unchanged.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the
 * wheel is a stub that answers their nodes. The chronicle root is a temporary
 * folder holding one episode.
 *
 * Run: node --experimental-transform-types --test tests/foundations-read-grant.test.mjs
 */
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-foundations-read-905-w0"
const READER_NODE = "node:human:test:foundation-reader"
const OTHER_NODE = "node:human:test:other-person"
const EPISODE = "2026-09-27-episode-548-before-choosing-a-broker"
const README = "# Broker adapters\n\nNATS, Kafka, Cloudflare Queues, Hookdeck — « une question » 🌸\n"
const SOURCES = "# Sources\n\n- https://nats.io\n"

let root, foundations, files, apiAccess, catalog
let readerToken, otherToken

function person(id, name, grants) {
  return { id, name, type: "human", metadata: { kind: "person", role: "participant", grants }, created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z" }
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  process.env.MIADI_IDENTITY_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-identity-"))
  root = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-chronicle-"))
  process.env.MIADI_CHRONICLE_ROOT = root
  const ep = path.join(root, EPISODE)
  fs.mkdirSync(path.join(ep, "foundations", "broker-adapters"), { recursive: true })
  fs.mkdirSync(path.join(ep, "ceremonies"), { recursive: true })
  fs.writeFileSync(path.join(ep, "episode.yaml"), "episode: 548\ntitle: Before Choosing a Broker\nstatus: open\n")
  fs.writeFileSync(path.join(ep, "foundations", "broker-adapters", "README.md"), README)
  fs.writeFileSync(path.join(ep, "foundations", "broker-adapters", "sources.md"), SOURCES)
  fs.writeFileSync(path.join(ep, "foundations", "broker-adapters", "data.json"), "{}\n")
  fs.writeFileSync(path.join(ep, "ceremonies", "note.md"), "a ceremony's note\n")
  fs.writeFileSync(path.join(ep, "script.md"), "not a foundation\n")
  fs.symlinkSync(path.join(ep, "ceremonies", "note.md"), path.join(ep, "foundations", "broker-adapters", "linked.md"))
  const store = new JsonlCredentialStore(path.join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  readerToken = (await store.issue(READER_NODE, "test")).token
  otherToken = (await store.issue(OTHER_NODE, "test")).token
  globalThis.__testWheelNodes = {
    [READER_NODE]: person(READER_NODE, "Reader", ["chronicle_foundations_read"]),
    [OTHER_NODE]: person(OTHER_NODE, "Other", []),
  }
  foundations = await importRoute("app/api/chronicle/episodes/[ref]/foundations/[...path]/route.ts")
  files = await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts")
  apiAccess = await importRoute("lib/api-access.ts")
  catalog = await importRoute("lib/community/permissions.ts")
})

after(() => fs.rmSync(root, { recursive: true, force: true }))

const req = (url, token) => new Request(`http://localhost:3335${url}`, { headers: token ? { authorization: `Bearer ${token}` } : {} })
const ctx = (p, ref = "548") => ({ params: Promise.resolve({ ref, path: p.split("/") }) })
const read = (p, token, ref) => foundations.GET(req(`/api/chronicle/episodes/548/foundations/${p}`, token), ctx(p, ref))
const sha = (t) => createHash("sha256").update(t, "utf8").digest("hex")

test("the permission is in the catalog, grantable to one person, and named for what it reads", () => {
  const entry = catalog.PERMISSION_CATALOG.find((p) => p.id === "chronicle_foundations_read")
  assert.equal(entry.label, "Read Chronicle foundations")
  assert.equal(entry.source, "miadi")
  assert.ok(catalog.isGrantable("chronicle_foundations_read"))
  assert.deepEqual(catalog.personGrantsOf({ grants: ["chronicle_foundations_read"] }), ["chronicle_foundations_read"])
})

test("with only the grant, a foundation's Markdown is read whole, and no API tier comes with it", async () => {
  for (const [p, text] of [["broker-adapters/README.md", README], ["broker-adapters/sources.md", SOURCES]]) {
    const res = await read(p, readerToken)
    assert.equal(res.status, 200, p)
    const body = await res.json()
    assert.equal(body.content, text)
    assert.equal(body.size, Buffer.byteLength(text))
    assert.equal(body.revision.sha256, sha(text))
    assert.equal(body.episode, EPISODE)
    assert.equal(body.file, `foundations/${p}`)
  }
  // The gate of every protected route still refuses this token.
  const identity = await (await importRoute("lib/identity.ts")).identityOf(req("/", readerToken))
  assert.equal(await apiAccess.tierOfIdentity(identity), null)
  const denied = await apiAccess.requireApiAccess(req("/api/session", readerToken))
  assert.equal(denied?.status, 403)
})

test("no token is 401, a person without the grant is 403 naming it, an admin reads through the role", async () => {
  assert.equal((await read("broker-adapters/README.md", null)).status, 401)
  const other = await read("broker-adapters/README.md", otherToken)
  assert.equal(other.status, 403)
  assert.match((await other.json()).error, /chronicle_foundations_read/)
  assert.equal((await read("broker-adapters/README.md", WRITER)).status, 200)
})

test("only foundations/<topic>/*.md inside the vessel: other kinds, traversal, symlinks and absent files are refused", async () => {
  assert.equal((await read("broker-adapters/data.json", readerToken)).status, 415)
  assert.equal((await read("README.md", readerToken)).status, 415)
  assert.equal((await read("../ceremonies/note.md", readerToken)).status, 400)
  assert.equal((await read("broker-adapters/../../script.md", readerToken)).status, 400)
  assert.equal((await read("broker-adapters/linked.md", readerToken)).status, 400)
  assert.equal((await read("broker-adapters/none.md", readerToken)).status, 404)
  assert.equal((await read("broker-adapters/README.md", readerToken, "9999")).status, 404)
})

test("unticking the grant refuses the very next read; another person's token is untouched", async () => {
  globalThis.__testWheelNodes[OTHER_NODE].metadata.grants = ["chronicle_foundations_read"]
  assert.equal((await read("broker-adapters/README.md", otherToken)).status, 200)
  globalThis.__testWheelNodes[READER_NODE].metadata.grants = []
  assert.equal((await read("broker-adapters/README.md", readerToken)).status, 403)
  assert.equal((await read("broker-adapters/README.md", otherToken)).status, 200)
  globalThis.__testWheelNodes[READER_NODE].metadata.grants = ["chronicle_foundations_read"]
  globalThis.__testWheelNodes[OTHER_NODE].metadata.grants = []
})

test("the room's own file door keeps its public reads", async () => {
  const res = await files.GET(req(`/api/chronicle/episodes/${EPISODE}/files/foundations/broker-adapters/README.md`, null), { params: Promise.resolve({ ref: EPISODE, path: ["foundations", "broker-adapters", "README.md"] }) })
  assert.equal(res.status, 200)
  assert.equal((await res.json()).content, README)
  const ceremony = await files.GET(req(`/api/chronicle/episodes/${EPISODE}/files/ceremonies/note.md`, null), { params: Promise.resolve({ ref: EPISODE, path: ["ceremonies", "note.md"] }) })
  assert.equal(ceremony.status, 404)
})
