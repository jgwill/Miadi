/**
 * Answering an episode's Attention, given one person at a time (jgwill/Miadi#631).
 *
 * The claim: a person given "Address Episode Attention" answers an open item
 * through POST /api/chronicle/attention without the writer token, and the item
 * is answered in the episode's attention.json. `capabilities.answer` says the
 * same thing to the room and the board. A person without it is refused with
 * 403 naming the permission, no token is 401, and the writer token passes.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the
 * wheel is a stub that answers their nodes. The chronicle root is a temporary
 * folder holding one episode with open items; no wheel URL is set, so the
 * answer is not projected.
 *
 * Run: node --experimental-strip-types --test tests/attention-answer-grant.test.mjs
 */
import { test, before } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-attention-answer-writer0"
const READER = "test-reader-token-attention-answer-reader0"
const ADDRESSER = "node:human:test:addresser"
const GUEST = "node:human:test:guest"
const EPISODE = "2026-10-25-episode-999-attention-answer-grant"

let catalog, route, episodeDir
let addresserToken, guestToken

function person(id, name, role, extra = {}) {
  return { id, name, type: "human", metadata: { kind: "person", role, api_access: true, ...extra }, created_at: "2026-10-25T00:00:00.000Z", updated_at: "2026-10-25T00:00:00.000Z" }
}

const open = (id) => ({ id, question: `Question ${id}?`, state: "open", asked: "2026-10-25" })

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-identity-"))
  process.env.MIADI_CHRONICLE_ROOT = mkdtempSync(join(tmpdir(), "miadi-chronicle-"))
  for (const name of ["MW_API_URL_OVERRIDE", "MW_API_URL", "MIADI_CHRONICLE_MW_URL", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_TAILNET_LOGINS", "MIADI_GATE_TRUST_LOOPBACK_HOST"]) delete process.env[name]
  episodeDir = join(process.env.MIADI_CHRONICLE_ROOT, EPISODE)
  mkdirSync(episodeDir)
  writeFileSync(join(episodeDir, "attention.json"), JSON.stringify({ attention: 1, items: [open("by-addresser"), open("by-guest"), open("by-writer")] }, null, 2))
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  addresserToken = (await store.issue(ADDRESSER, "test")).token
  guestToken = (await store.issue(GUEST, "test")).token
  globalThis.__testWheelNodes = {
    [ADDRESSER]: person(ADDRESSER, "Addresser", "participant", { grants: ["address_episode_attention"] }),
    [GUEST]: person(GUEST, "Guest", "participant"),
  }
  catalog = await importRoute("lib/community/permissions.ts")
  route = await importRoute("app/api/chronicle/attention/route.ts")
})

function req({ token, body, method = "POST", query = "" } = {}) {
  const headers = { host: "miadi.example.test", "content-type": "application/json", "x-forwarded-for": "203.0.113.9" }
  if (token) headers.authorization = `Bearer ${token}`
  const r = new Request(`https://miadi.example.test/api/chronicle/attention${query}`, { method, headers, ...(method === "GET" ? {} : { body: JSON.stringify(body ?? {}) }) })
  return Object.assign(r, { nextUrl: new URL(r.url) })
}

const answer = (token, id) => route.POST(req({ token, body: { episode: EPISODE, id, answer: `Answered ${id}.`, expectedState: "open" } }))

function stateOf(id) {
  return JSON.parse(readFileSync(join(episodeDir, "attention.json"), "utf8")).items.find((item) => item.id === id)
}

async function canAnswer(token) {
  const res = await route.GET(req({ token, method: "GET", query: "?capabilities=1" }))
  return (await res.json()).capabilities.answer
}

test("catalog: Address Episode Attention is a grantable Miadi permission outside what episodes hold", () => {
  const entry = catalog.PERMISSION_CATALOG.find((p) => p.id === catalog.ADDRESS_ATTENTION_PERMISSION)
  assert.ok(entry)
  assert.equal(entry.label, "Address Episode Attention")
  assert.equal(entry.source, "miadi")
  assert.equal(entry.group, undefined)
  assert.equal(entry.reserved, undefined)
  assert.equal(catalog.isGrantable("address_episode_attention"), true)
})

test("capabilities.answer: true for the permission and the writer, false for a person without it and a visitor", async () => {
  assert.equal(await canAnswer(addresserToken), true)
  assert.equal(await canAnswer(WRITER), true)
  assert.equal(await canAnswer(guestToken), false)
  assert.equal(await canAnswer(undefined), false)
})

test("a person with the permission answers an open item, and the episode records it", async () => {
  const res = await answer(addresserToken, "by-addresser")
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.ok, true)
  assert.equal(body.result.item.state, "answered")
  assert.equal(stateOf("by-addresser").state, "answered")
  assert.equal(stateOf("by-addresser").answer, "Answered by-addresser.")
})

test("a person without it is refused with 403 naming the permission; the item stays open", async () => {
  const res = await answer(guestToken, "by-guest")
  assert.equal(res.status, 403)
  const body = await res.json()
  assert.match(body.message, /Address Episode Attention/)
  assert.deepEqual(body.needs, ["address_episode_attention"])
  assert.equal(stateOf("by-guest").state, "open")
})

test("no token is 401, the reader token is refused, the writer token answers", async () => {
  assert.equal((await answer(undefined, "by-guest")).status, 401)
  assert.ok([401, 403].includes((await answer(READER, "by-guest")).status))
  assert.equal(stateOf("by-guest").state, "open")
  assert.equal((await answer(WRITER, "by-writer")).status, 200)
  assert.equal(stateOf("by-writer").state, "answered")
})
