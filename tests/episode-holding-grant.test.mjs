/**
 * What episodes hold, given one person at a time (jgwill/Miadi#830).
 *
 * The claim: a person given "Full management of what episodes hold" passes
 * every episode door that attaches a holding, a person given one kind passes
 * that kind's door only, and the tracing door tells a prompt from a trace by
 * the body. Nobody else gets past the writer gate. `capabilities.hold` says
 * the same thing to the room's cards.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the
 * wheel is a stub that answers their nodes. The chronicle root is an empty
 * folder, so a request that passed the gate is answered by the door itself
 * (no such episode, or a body it refuses) and one that did not is answered
 * 401 or 403.
 *
 * Run: node --experimental-strip-types --test tests/episode-holding-grant.test.mjs
 */
import { test, before } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { EPISODE_HOLDING_KINDS } from "@miadi/episodic-memory-schema"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs", "@/app/chronicle/lib/artefactRef": "chronicle-artefact-ref.mjs" } })

const WRITER = "test-writer-token-episode-holding-writer00"
const READER = "test-reader-token-episode-holding-reader00"
const KEEPER = "node:human:test:keeper"
const PROMPTER = "node:human:test:prompter"
const REVIEWER = "node:human:test:reviewer"
const GUEST = "node:human:test:guest"
const EPISODE = "2026-10-20-episode-830-not-here"

let catalog, holdings, shared, routes
let keeperToken, prompterToken, reviewerToken, guestToken

function person(id, name, role, extra = {}) {
  return { id, name, type: "human", metadata: { kind: "person", role, api_access: true, ...extra }, created_at: "2026-10-20T00:00:00.000Z", updated_at: "2026-10-20T00:00:00.000Z" }
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-identity-"))
  process.env.MIADI_CHRONICLE_ROOT = mkdtempSync(join(tmpdir(), "miadi-chronicle-"))
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  keeperToken = (await store.issue(KEEPER, "test")).token
  prompterToken = (await store.issue(PROMPTER, "test")).token
  reviewerToken = (await store.issue(REVIEWER, "test")).token
  guestToken = (await store.issue(GUEST, "test")).token
  globalThis.__testWheelNodes = {
    [KEEPER]: person(KEEPER, "Keeper", "participant", { grants: ["episode_holdings"] }),
    [PROMPTER]: person(PROMPTER, "Prompter", "participant", { grants: ["episode_hold_prompt"] }),
    [REVIEWER]: person(REVIEWER, "Reviewer", "participant", { grants: ["episode_hold_review"] }),
    [GUEST]: person(GUEST, "Guest", "participant"),
  }
  catalog = await importRoute("lib/community/permissions.ts")
  holdings = await importRoute("lib/chronicle-holdings.ts")
  shared = await importRoute("app/api/chronicle/episodes/shared.ts")
  routes = {
    review: await importRoute("app/api/chronicle/episodes/[ref]/reviews/route.ts"),
    prototype: await importRoute("app/api/chronicle/episodes/[ref]/prototypes/route.ts"),
    tracing: await importRoute("app/api/chronicle/episodes/[ref]/tracing/route.ts"),
    foundation: await importRoute("app/api/chronicle/episodes/[ref]/foundations/route.ts"),
    notebook: await importRoute("app/api/chronicle/episodes/[ref]/notebooks/route.ts"),
    rispec: await importRoute("app/api/chronicle/episodes/[ref]/rispecs/route.ts"),
    capability: await importRoute("app/api/chronicle/episodes/[ref]/capabilities/route.ts"),
    pde: await importRoute("app/api/chronicle/episodes/[ref]/pdes/route.ts"),
    lineage: await importRoute("app/api/chronicle/episodes/[ref]/lineage/route.ts"),
    inquiry: await importRoute("app/api/chronicle/episodes/[ref]/inquiry/route.ts"),
  }
})

function req(path, { token, body = {}, method = "POST" } = {}) {
  const headers = { host: "miadi.example.test", "content-type": "application/json", "x-forwarded-for": "203.0.113.9" }
  if (token) headers.authorization = `Bearer ${token}`
  return new Request(`https://miadi.example.test${path}`, { method, headers, ...(method === "GET" ? {} : { body: JSON.stringify(body) }) })
}

const ctx = { params: Promise.resolve({ ref: EPISODE }) }

/** POST (or `method`) to one door; the status says whether the gate let it through. */
async function hit(door, token, { body, method = "POST" } = {}) {
  const res = await routes[door][method](req(`/api/chronicle/episodes/${EPISODE}/${door}`, { token, body, method }), ctx)
  return res
}

/** The door answered, not the gate: no episode (404), or a body it refuses (400, 409, 422). */
function passed(res, what) {
  assert.ok([400, 404, 409, 422].includes(res.status), `${what}: ${res.status}`)
}

test("catalog: one permission for all holdings and one per kind the schema lists, all grantable", () => {
  assert.equal(catalog.isGrantable("episode_holdings"), true)
  for (const kind of EPISODE_HOLDING_KINDS) {
    const id = catalog.holdingPermission(kind)
    const entry = catalog.PERMISSION_CATALOG.find((p) => p.id === id)
    assert.ok(entry, id)
    assert.equal(entry.group, "episode")
    assert.equal(catalog.isGrantable(id), true)
  }
  assert.equal(catalog.PERMISSION_CATALOG.find((p) => p.id === "episode_hold_media").reserved, true)
  assert.equal(catalog.PERMISSION_CATALOG.find((p) => p.id === "episode_hold_story").reserved, undefined)
  assert.deepEqual(catalog.personGrantsOf({ grants: ["episode_hold_review", "episode_hold_nothing", "episode_holdings"] }), ["episode_hold_review", "episode_holdings"])
})

test("full management passes every door that attaches a holding", async () => {
  for (const door of ["review", "prototype", "notebook", "rispec", "capability", "pde", "lineage", "inquiry", "foundation"]) {
    passed(await hit(door, keeperToken), door)
  }
  passed(await hit("tracing", keeperToken, { body: { domain: "creative", resource: "trace", id: "abc" } }), "keeper trace")
  passed(await hit("tracing", keeperToken, { body: { domain: "creative", resource: "prompt", id: "abc" } }), "keeper prompt")
  passed(await hit("foundation", keeperToken, { method: "DELETE" }), "keeper foundation DELETE")
  passed(await hit("foundation", keeperToken, { method: "PATCH" }), "keeper foundation PATCH")
  passed(await hit("capability", keeperToken, { method: "DELETE" }), "keeper capability DELETE")
  passed(await hit("capability", keeperToken, { method: "PATCH" }), "keeper capability PATCH")
  assert.equal((await hit("capability", reviewerToken, { method: "DELETE" })).status, 403, "reviewer capability DELETE")
  assert.equal((await hit("capability", reviewerToken, { method: "PATCH" })).status, 403, "reviewer capability PATCH")
})

test("one kind passes its own door and no other", async () => {
  passed(await hit("review", reviewerToken), "reviewer review")
  for (const door of ["prototype", "notebook", "rispec", "capability", "pde", "lineage", "inquiry", "foundation"]) {
    const res = await hit(door, reviewerToken)
    assert.equal(res.status, 403, door)
  }
})

test("tracing: a prompt needs Prompts, a trace or a session needs Traces, read from the body or the reference", async () => {
  passed(await hit("tracing", prompterToken, { body: { domain: "creative", resource: "prompt", id: "abc" } }), "prompter prompt")
  passed(await hit("tracing", prompterToken, { body: { reference: "miadi-tracing:creative/prompt/abc@2" } }), "prompter prompt reference")
  for (const body of [{ domain: "creative", resource: "trace", id: "abc" }, { domain: "eng", resource: "session", id: "abc" }, { reference: "miadi-tracing:creative/trace/abc" }, {}]) {
    const res = await hit("tracing", prompterToken, { body })
    assert.equal(res.status, 403, JSON.stringify(body))
    const answer = await res.json()
    assert.match(answer.message, /What episodes hold → Traces/)
    assert.deepEqual(answer.needs, ["episode_hold_trace", "episode_holdings"])
  }
})

test("nobody else passes: no grant is 403, no token is 401, the reader token is refused; the writer token passes", async () => {
  assert.equal((await hit("review", guestToken)).status, 403)
  assert.equal((await hit("review", undefined)).status, 401)
  assert.ok([401, 403].includes((await hit("review", READER)).status))
  passed(await hit("review", WRITER), "writer review")
  passed(await hit("tracing", WRITER, { body: { domain: "creative", resource: "prompt", id: "abc" } }), "writer prompt")
})

test("capabilities.hold answers each kind for the caller; mint stays with writers", async () => {
  const caps = async (token) => shared.capabilities(req("/api/chronicle/episodes", { token, method: "GET" }))
  const prompter = await caps(prompterToken)
  assert.equal(prompter.mint, false)
  assert.equal(prompter.hold.prompt, true)
  assert.equal(prompter.hold.trace, false)
  assert.equal(prompter.hold.review, false)
  const keeper = await caps(keeperToken)
  assert.equal(keeper.mint, false)
  for (const kind of EPISODE_HOLDING_KINDS) assert.equal(keeper.hold[kind], true, kind)
  const guest = await caps(guestToken)
  for (const kind of EPISODE_HOLDING_KINDS) assert.equal(guest.hold[kind], false, kind)
  const writer = await caps(WRITER)
  assert.equal(writer.mint, true)
  for (const kind of EPISODE_HOLDING_KINDS) assert.equal(writer.hold[kind], true, kind)
})

test("mayHold: what a manager sees on a GET follows the kind", async () => {
  const get = (token) => req(`/api/chronicle/episodes/${EPISODE}/prototypes`, { token, method: "GET" })
  assert.equal(await holdings.mayHold(get(keeperToken), "prototype"), true)
  assert.equal(await holdings.mayHold(get(reviewerToken), "prototype"), false)
  assert.equal(await holdings.mayHold(get(reviewerToken), "review"), true)
  assert.equal(await holdings.mayHold(get(undefined), "review"), false)
})
