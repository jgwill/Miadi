/**
 * Who the skill doors let in (jgwill/Miadi#1206).
 *
 * The claims: no token is 401 at every door. The commons asks for the `skills_*` family, and an
 * admin's `*` does not reach `skills_publish` or `skills_admin`: those are the first holder's and
 * whoever is given them by name, by a holder of `skills_admin`. The writer token reads as the Miadi
 * Factory's seat and proposes nothing; the reader token holds nothing. A proposal is 404 to anyone
 * who takes no part in it. A workshop is its caller's own and asks for no permission. A folder is
 * held by an id: taking somebody's name does not open theirs, and neither does a token that an
 * admin or the writer token would generate for someone who holds a permission by name.
 *
 * People come from real credentials in a temporary MIADI_IDENTITY_DIR; the wheel is a stub. The
 * provider is a stub `fetch` that holds one prompt and no skill.
 *
 * Run: node --experimental-transform-types --test tests/llmops-skill-doors.test.mjs
 */
import { test, before, after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-skill-doors-1206-w0"
const READER = "test-reader-token-skill-doors-1206-r0"
const HOLDER = "node:human:test:first-holder"
const ADMIN = "node:human:test:other-admin"
const MEMBER = "node:human:test:member"
const PLAIN = "node:human:test:plain"
const FACTORY = "node:agent:test:factory"

const doors = {}
const tokens = {}
let identity, dir, realFetch
const saved = {}
const ENV = ["MIADI_API_TOKEN_WRITER", "MIADI_API_TOKEN_READER", "MIADI_FACTORY_PERSON", "MIADI_SKILLS_FIRST_HOLDER", "MIADI_LLMOPS_DIR", "MIADI_IDENTITY_DIR", ...["CEREMONY", "CREATIVE", "ENG"].flatMap((d) => ["PUBLIC_KEY", "SECRET_KEY", "BASE_URL"].map((k) => `${d}_LANGFUSE_${k}`))]

const node = (id, name, role, grants = [], type = "human") => ({ id, name, type, metadata: { kind: "person", role, grants }, created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z" })

before(async () => {
  for (const name of ENV) {
    saved[name] = process.env[name]
    delete process.env[name]
  }
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "miadi-skill-doors-"))
  Object.assign(process.env, {
    MIADI_API_TOKEN_WRITER: WRITER, MIADI_API_TOKEN_READER: READER, MIADI_FACTORY_PERSON: FACTORY, MIADI_SKILLS_FIRST_HOLDER: HOLDER,
    MIADI_LLMOPS_DIR: path.join(dir, "llmops"), MIADI_IDENTITY_DIR: path.join(dir, "identity"),
    CEREMONY_LANGFUSE_PUBLIC_KEY: "pk", CEREMONY_LANGFUSE_SECRET_KEY: "sk", CEREMONY_LANGFUSE_BASE_URL: "http://provider.test",
  })
  fs.mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const store = new JsonlCredentialStore(path.join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const id of [HOLDER, ADMIN, MEMBER, PLAIN]) tokens[id] = (await store.issue(id, "test")).token
  globalThis.__testWheelNodes = {
    [HOLDER]: node(HOLDER, "Ada", "admin"),
    [ADMIN]: node(ADMIN, "Bo", "admin"),
    [MEMBER]: node(MEMBER, "Cy", "participant", ["skills_read", "skills_contribute"]),
    [PLAIN]: node(PLAIN, "Dee", "participant"),
    [FACTORY]: node(FACTORY, "Miadi Factory", "integration_ai", [], "agent"),
  }
  realFetch = globalThis.fetch
  const text = "Open the circle."
  globalThis.fetch = async (input) => {
    const url = new URL(typeof input === "string" ? input : input.url)
    if (url.pathname === "/api/public/skills") return Response.json({ data: [], meta: { hasNextPage: false } })
    if (url.pathname === "/api/public/v2/prompts") return Response.json({ data: [{ name: "u/cy/skills/open-a-circle", versions: [1], labels: ["production"], tags: ["test"], type: "text", lastUpdatedAt: "2026-12-30T00:00:00Z" }], meta: { page: 1, limit: 100, totalItems: 1, totalPages: 1 } })
    if (decodeURIComponent(url.pathname) === "/api/public/v2/prompts/u/cy/skills/open-a-circle") return Response.json({ name: "u/cy/skills/open-a-circle", version: 1, prompt: text, labels: ["production", "latest"], tags: ["test"], type: "text", config: {} })
    return Response.json({ message: "not found" }, { status: 404 })
  }
  for (const [key, file] of Object.entries({ list: "skills", one: "skills/[name]", graduate: "skills/[name]/graduate", revise: "skills/[name]/revisions", proposals: "skill-proposals", proposal: "skill-proposals/[id]", workshop: "workshop/skills", workshopOne: "workshop/skills/[name]" })) doors[key] = await importRoute(`app/api/llmops/${file}/route.ts`)
  identity = await importRoute("lib/identity.ts")
})

after(() => {
  globalThis.fetch = realFetch
  for (const name of ENV) saved[name] === undefined ? delete process.env[name] : (process.env[name] = saved[name])
  fs.rmSync(dir, { recursive: true, force: true })
})

const call = (door, method, token, params = {}, body) =>
  doors[door][method](new Request("http://localhost:3335/api/llmops", { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }), { params: Promise.resolve(params) })
const may = async (id, permission) => identity.may(await identity.identityFromToken(tokens[id]), permission)

test("no token is 401 at every door", async () => {
  for (const [door, methods] of Object.entries({ list: ["GET"], one: ["GET"], graduate: ["POST"], revise: ["POST"], proposals: ["GET"], proposal: ["GET", "POST"], workshop: ["GET"], workshopOne: ["GET", "POST"] })) {
    for (const method of methods) assert.equal((await call(door, method, null, { name: "x", id: "x" }, method === "POST" ? {} : undefined)).status, 401, `${method} ${door}`)
  }
})

test("publishing and managing are the first holder's and those given by name, never an admin's * or a shared token's", async () => {
  assert.deepEqual(await Promise.all(["skills_read", "skills_contribute", "skills_publish", "skills_admin"].map((p) => may(HOLDER, p))), [true, true, true, true])
  assert.deepEqual(await Promise.all(["skills_read", "skills_contribute", "skills_publish", "skills_admin"].map((p) => may(ADMIN, p))), [true, true, false, false])
  assert.deepEqual(await Promise.all(["skills_read", "skills_contribute", "skills_publish", "skills_admin"].map((p) => may(MEMBER, p))), [true, true, false, false])
  assert.equal(await identity.may(await identity.identityFromToken(WRITER), "skills_publish"), false)
  globalThis.__testWheelNodes[ADMIN].metadata.grants = ["skills_publish"]
  assert.equal(await may(ADMIN, "skills_publish"), true)
  assert.equal(await may(ADMIN, "skills_admin"), false)
  globalThis.__testWheelNodes[ADMIN].metadata.grants = []
  const listed = await identity.effectivePermissions(await identity.identityFromToken(tokens[HOLDER]))
  assert.ok(listed.includes("skills_publish") && listed.includes("skills_admin"), "what * does not stand for is listed")
  assert.equal((await identity.effectivePermissions(await identity.identityFromToken(tokens[ADMIN]))).includes("skills_publish"), false)
})

test("an admin who does not hold skills_admin changes nobody's skills permissions", async () => {
  const people = await importRoute("app/api/identity/people/[id]/route.ts")
  const patch = (token, grants) => people.PATCH(new Request("http://localhost:3335/", { method: "PATCH", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ grants }) }), { params: Promise.resolve({ id: MEMBER }) })
  for (const grants of [["skills_read", "skills_contribute", "skills_publish"], [], ["skills_read"]]) {
    const res = await patch(tokens[ADMIN], grants)
    assert.equal(res.status, 403)
    assert.match((await res.json()).error, /skills_admin/)
  }
  const own = await people.PATCH(new Request("http://localhost:3335/", { method: "PATCH", headers: { authorization: `Bearer ${tokens[ADMIN]}`, "content-type": "application/json" }, body: JSON.stringify({ grants: ["skills_admin"] }) }), { params: Promise.resolve({ id: ADMIN }) })
  assert.equal(own.status, 403, "nor their own")
})

test("a token of someone who holds a permission by name is generated by them or by a holder of skills_admin", async () => {
  const people = await importRoute("app/api/identity/people/[id]/tokens/route.ts")
  const issue = (route, token, id) => route.POST(new Request("http://localhost:3335/", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{}" }), { params: Promise.resolve({ id }) })
  for (const token of [WRITER, tokens[ADMIN]]) {
    const res = await issue(people, token, HOLDER)
    assert.equal(res.status, 403)
    assert.match((await res.json()).error, /skills_admin/)
  }
  assert.equal((await issue(people, tokens[HOLDER], HOLDER)).status, 201, "their own")
  assert.equal((await issue(people, tokens[ADMIN], PLAIN)).status, 201, "someone who holds nothing by name: as before")
  globalThis.__testWheelNodes[PLAIN].metadata.grants = ["skills_publish"]
  assert.equal((await issue(people, tokens[ADMIN], PLAIN)).status, 403)
  assert.equal((await issue(people, tokens[HOLDER], PLAIN)).status, 201)
  globalThis.__testWheelNodes[PLAIN].metadata.grants = []
  // The door of an agent's tokens asks the same question (app/api/identity/agents/[id]/tokens).
  const as = (token) => identity.identityFromToken(token)
  assert.match(await identity.tokenRefusal(await as(tokens[ADMIN]), FACTORY, ["skills_publish"]), /skills_publish by name/)
  assert.equal(await identity.tokenRefusal(await as(tokens[ADMIN]), FACTORY, ["skills_read"]), null)
})

test("a prompt folder is held by an id: taking its holder's name does not open it", async () => {
  const read = (id) => call("workshopOne", "GET", tokens[id], { name: "open-a-circle" })
  assert.equal((await read(MEMBER)).status, 200, "the holder comes first")
  globalThis.__testWheelNodes[PLAIN].name = "Cy"
  const taken = await read(PLAIN)
  assert.equal(taken.status, 403)
  assert.match((await taken.json()).error, /held by someone else/)
  assert.equal((await read(MEMBER)).status, 200)
  // A folder nobody has entered, and two who would: neither is let in.
  globalThis.__testWheelNodes[PLAIN].name = "Bo"
  assert.equal((await read(PLAIN)).status, 409)
  assert.equal((await read(ADMIN)).status, 409)
  globalThis.__testWheelNodes[PLAIN].name = "Dee"
  const held = fs.readFileSync(path.join(process.env.MIADI_LLMOPS_DIR, "folders.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  assert.deepEqual(held.map((h) => [h.folder, h.id]), [["cy/", MEMBER]])
})

test("the commons is read with skills_read, and the writer token reads it as the Factory and proposes nothing", async () => {
  for (const [token, status] of [[tokens[PLAIN], 403], [READER, 403], [tokens[MEMBER], 200], [tokens[ADMIN], 200], [WRITER, 200]]) assert.equal((await call("list", "GET", token)).status, status)
  assert.deepEqual(await (await call("list", "GET", tokens[MEMBER])).json(), { skills: [], notThroughTheGate: { count: 0 } })
  assert.equal((await call("one", "GET", tokens[MEMBER], { name: "nothing" })).status, 404)
  assert.equal((await call("revise", "POST", WRITER, { name: "nothing" }, { files: [], reason: "x" })).status, 403)
  const refused = await call("graduate", "POST", WRITER, { name: "open-a-circle" }, {})
  assert.equal(refused.status, 403)
  delete process.env.MIADI_FACTORY_PERSON
  assert.equal((await call("list", "GET", WRITER)).status, 403, "with no seat, the token is nobody")
  process.env.MIADI_FACTORY_PERSON = FACTORY
})

test("a workshop is its caller's own; a proposal is seen by its author, the one who asked and those who publish", async () => {
  const mine = await (await call("workshop", "GET", tokens[MEMBER])).json()
  assert.deepEqual(mine.scope, { prefix: "cy/", domain: "ceremony" })
  assert.deepEqual(mine.skills.map((s) => [s.name, s.systemPath]), [["open-a-circle", "/u/cy/skills/open-a-circle"]])
  assert.equal((await (await call("workshopOne", "GET", tokens[MEMBER], { name: "open-a-circle" })).json()).skill.text, "Open the circle.")
  assert.notEqual((await call("workshopOne", "GET", tokens[PLAIN], { name: "open-a-circle" })).status, 200)
  assert.equal((await call("workshop", "GET", WRITER)).status, 403, "a shared token has no workshop")

  const ask = { requester: FACTORY, incident: "A circle opened without Bo", consent: "Bo agrees", lived: [{ what: "opened a circle", where: "episode 1" }], description: "Use when a circle opens", test: true }
  assert.equal((await call("graduate", "POST", tokens[PLAIN], { name: "open-a-circle" }, ask)).status, 403)
  const made = await call("graduate", "POST", tokens[MEMBER], { name: "open-a-circle" }, ask)
  const { proposal, error } = await made.json()
  assert.equal(made.status, 201, error)
  assert.equal(proposal.incident, "A circle opened without {{person_1}}", "the people the wheel knows are stripped")
  assert.equal((await call("proposal", "GET", tokens[MEMBER], { id: proposal.id })).status, 200)
  assert.equal((await call("proposal", "GET", tokens[ADMIN], { id: proposal.id })).status, 404)
  assert.equal((await call("proposal", "GET", tokens[HOLDER], { id: proposal.id })).status, 200)
  const approve = (token, extra = {}) => call("proposal", "POST", token, { id: proposal.id }, { act: "approve", digest: proposal.skill.digest, ...extra })
  assert.equal((await approve(tokens[MEMBER])).status, 200)
  const answered = await (await approve(WRITER, { serves: "it serves" })).json()
  assert.deepEqual(answered.proposal.approvals.map((a) => [a.as, a.name]), [["author", "Cy"], ["requester", "Miadi Factory"]])
  assert.equal((await call("proposal", "POST", tokens[MEMBER], { id: proposal.id }, { act: "publish", digest: proposal.skill.digest })).status, 403)
  assert.equal((await call("proposal", "POST", tokens[MEMBER], { id: proposal.id }, { act: "withdraw" })).status, 200)
})
