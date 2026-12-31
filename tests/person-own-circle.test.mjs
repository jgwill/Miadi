/**
 * A person's own circle, the account lookup that refuses `several`, and the
 * circle doors that refuse `person_role: 'main'` (miadisabelle/mightyeagle#48,
 * rispecs/gmusic-seat S1 and S2):
 *
 *   - the person's first call opens their own circle (person_id, person_role 'main'),
 *     seats the agent they chose to see their circles, and opens the talking circle
 *     about them; the next call opens nothing;
 *   - an agent that serves with no see_circles grant, or whose grant the person did
 *     not say, is not seated;
 *   - another person cannot open it, an admin can, the writer token cannot;
 *   - POST /api/circles and PATCH /api/circles/[id] refuse person_role 'main';
 *   - an account held by two persons is refused, never given to a third;
 *   - a renamed person's own circle takes the new name where the wheel wrote the old one, and keeps
 *     what someone chose, whether an admin or the person changes the name; one left with a former
 *     name reads under the name of today, and nobody renames it by hand (jgwill/Miadi#1502).
 *
 * The wheel is tests/helpers/stubs/kinship-wheel.mjs. People hold real credentials
 * in a temporary MIADI_IDENTITY_DIR. Nothing here reaches http://127.0.0.1:8040.
 *
 * Run: env -u MW_API_URL -u MIADI_CHRONICLE_MW_URL node --experimental-transform-types --test tests/person-own-circle.test.mjs
 */
import { test, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleFromNode, circleNode, personCircleOf } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "kinship-wheel.mjs" } })

const WRITER = "test-writer-token-person-own-circle-w0000"
const GMUSIC = "node:human:test:gmusic" // holds gmusic@eury
const BO = "node:human:test:bo"
const ADMIN = "node:human:test:admin"
const JAMAI = "node:agent:test:jamai" // serves gmusic, sees the circles gmusic facilitates, said by gmusic
const ECHO = "node:agent:test:echo" // serves gmusic with no grant
const SHADOW = "node:agent:test:shadow" // serves gmusic, a see_circles grant said by Bo
const TWIN_A = "node:human:test:twin-a" // both twins list shared@eury
const TWIN_B = "node:human:test:twin-b"

const T0 = "2026-12-08T12:00:00.000Z"
const person = (id, name, role, extra = {}) => ({ id, name, type: id.startsWith("node:agent:") ? "agent" : "human", metadata: { kind: "person", role, api_access: false, ...extra }, created_at: T0, updated_at: T0 })
const service = (agent, person_id, said_by, grants) => ({ from_id: agent, to_id: person_id, relationship_type: "SERVES", kinship_type: "SERVES", strength: 1, ceremony_honored: false, obligations: [], context: { stated_by: said_by, ...(grants ? { grants } : {}) }, created_at: T0 })

let personCircleRoute, personRoute, circlesRoute, circleRoute, meRoute, proposals
const tokens = {}

function reset() {
  globalThis.__kinshipWheel = {
    nodes: new Map(
      [
        person(GMUSIC, "gmusic", "admin", { local_accounts: [{ host: "eury", user: "gmusic" }] }),
        person(BO, "Bo", "ceremony_facilitator"),
        person(ADMIN, "Ada Admin", "admin"),
        person(JAMAI, "JamAI", "companion_ai"),
        person(ECHO, "Echo", "companion_ai"),
        person(SHADOW, "Shadow", "companion_ai"),
        person(TWIN_A, "Twin A", "participant", { local_accounts: [{ host: "eury", user: "shared" }] }),
        person(TWIN_B, "Twin B", "participant", { local_accounts: [{ host: "eury", user: "shared" }] }),
      ].map((n) => [n.id, n]),
    ),
    edges: [
      service(JAMAI, GMUSIC, GMUSIC, [{ kind: "see_circles", scope: "facilitated" }]),
      service(ECHO, GMUSIC, GMUSIC),
      service(SHADOW, GMUSIC, BO, [{ kind: "see_circles", scope: "sits_in" }]),
    ],
    ceremonies: [],
    beats: [],
    diary: [],
    statements: [],
  }
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-person-own-circle-"))
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ gmusic: GMUSIC, bo: BO, admin: ADMIN })) tokens[name] = (await store.issue(id, "test")).token
  personCircleRoute = await importRoute("app/api/identity/people/[id]/circle/route.ts")
  personRoute = await importRoute("app/api/identity/people/[id]/route.ts")
  circlesRoute = await importRoute("app/api/circles/route.ts")
  circleRoute = await importRoute("app/api/circles/[id]/route.ts")
  meRoute = await importRoute("app/api/identity/me/route.ts")
  proposals = await importRoute("lib/account-proposals.ts")
})

beforeEach(reset)

const req = (method, path, token, body) =>
  new Request(`http://localhost${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
const at = (id) => ({ params: Promise.resolve({ id }) })
const openFor = (who, id) => personCircleRoute.POST(req("POST", `/api/identity/people/${id}/circle`, who === "writer" ? WRITER : tokens[who]), at(id))
const circles = () => [...globalThis.__kinshipWheel.nodes.values()].map(circleFromNode).filter(Boolean)
const seatOf = (personId, circleId) => globalThis.__kinshipWheel.edges.find((e) => e.from_id === personId && e.to_id === circleId && e.relationship_type !== "SERVES")

test("the person's first call opens their own circle, seats the agent they chose and opens the talking circle about them", async () => {
  const res = await openFor("gmusic", GMUSIC)
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.state, "opened")
  assert.equal(body.circle.name, "gmusic's circle")
  const own = personCircleOf(GMUSIC, circles())
  assert.equal(own?.id, body.circle.id)
  assert.equal(own.person_role, "main")
  assert.equal(own.facilitator_id, GMUSIC)
  assert.ok(seatOf(GMUSIC, own.id)?.obligations?.includes("facilitate"))
  assert.ok(seatOf(JAMAI, own.id), "JamAI is seated")
  assert.deepEqual(body.agents_seated, [{ id: JAMAI, name: "JamAI" }])
  const [ceremony] = globalThis.__kinshipWheel.ceremonies
  assert.equal(ceremony.type, "talking_circle")
  assert.equal(ceremony.circle_id, own.id)
  assert.equal(ceremony.subject_id, GMUSIC)
  assert.deepEqual([...ceremony.participants].sort(), [GMUSIC, JAMAI].sort())

  const again = await openFor("gmusic", GMUSIC)
  assert.equal(again.status, 200)
  assert.equal((await again.json()).state, "already-open")
  assert.equal(circles().filter((c) => c.person_id === GMUSIC).length, 1)
  assert.equal(globalThis.__kinshipWheel.ceremonies.length, 1)
})

test("an agent with no see_circles grant, or a grant the person did not say, is not seated", async () => {
  const body = await (await openFor("gmusic", GMUSIC)).json()
  assert.equal(seatOf(ECHO, body.circle.id), undefined)
  assert.equal(seatOf(SHADOW, body.circle.id), undefined)
})

test("a grant given later seats its agent on the next call, and the open ceremony is kept", async () => {
  await openFor("gmusic", GMUSIC)
  globalThis.__kinshipWheel.edges = globalThis.__kinshipWheel.edges.map((e) => (e.from_id === ECHO && e.kinship_type === "SERVES" ? service(ECHO, GMUSIC, GMUSIC, [{ kind: "see_circles", scope: "sits_in" }]) : e))
  const body = await (await openFor("gmusic", GMUSIC)).json()
  assert.deepEqual(body.agents_seated, [{ id: ECHO, name: "Echo" }])
  assert.equal(body.ceremony.opened, false)
})

test("another person cannot open it, an admin can for the person, the writer token cannot", async () => {
  assert.equal((await openFor("bo", GMUSIC)).status, 403)
  assert.equal((await openFor("writer", GMUSIC)).status, 403)
  const res = await openFor("admin", GMUSIC)
  assert.equal(res.status, 201)
  assert.equal(personCircleOf(GMUSIC, circles())?.facilitator_id, GMUSIC)
})

test("/api/identity/me marks the person's own circle", async () => {
  await openFor("gmusic", GMUSIC)
  const me = await (await meRoute.GET(req("GET", "/api/identity/me", tokens.gmusic))).json()
  const own = me.circles.filter((c) => c.own)
  assert.equal(own.length, 1)
  assert.equal(own[0].name, "gmusic's circle")
})

test("POST /api/circles refuses person_role 'main', and a person_id other than the opener's", async () => {
  const main = await circlesRoute.POST(req("POST", "/api/circles", tokens.gmusic, { name: "Mine", intention: "x", person_id: GMUSIC, person_role: "main" }))
  assert.equal(main.status, 409)
  assert.match((await main.json()).error, /people\/<id>\/circle/)
  const other = await circlesRoute.POST(req("POST", "/api/circles", tokens.bo, { name: "Yours", intention: "x", person_id: GMUSIC }))
  assert.equal(other.status, 403)
  assert.equal(circles().length, 0)
})

test("PATCH /api/circles/[id] refuses making a circle someone's own", async () => {
  const node = circleNode({ name: "Bo's circle", intention: "x", facilitator_id: BO }, T0)
  globalThis.__kinshipWheel.nodes.set(node.id, node)
  globalThis.__kinshipWheel.edges.push({ from_id: BO, to_id: node.id, relationship_type: "member_of", strength: 1, ceremony_honored: false, obligations: ["facilitate"], created_at: T0 })
  const res = await circleRoute.PATCH(req("PATCH", `/api/circles/${node.id}`, tokens.bo, { person_id: BO, person_role: "main" }), at(node.id))
  assert.equal(res.status, 409)
  assert.equal(circleFromNode(globalThis.__kinshipWheel.nodes.get(node.id)).person_role, undefined)
})

test("an account names its holder, nobody, or several, and several is refused", async () => {
  const held = await proposals.localAccountHolder({ host: "eury", user: "gmusic" })
  assert.equal(held.found, "person")
  assert.equal(held.person.id, GMUSIC)
  assert.match(proposals.localAccountRefusal(held), /gmusic@eury already acts for gmusic/)
  assert.equal((await proposals.localAccountHolder({ host: "eury", user: "gmusic" }, GMUSIC)).found, "none")
  assert.equal(proposals.localAccountRefusal(await proposals.localAccountHolder({ host: "eury", user: "nobody" })), null)
  const shared = await proposals.localAccountHolder({ host: "eury", user: "shared" })
  assert.equal(shared.found, "several")
  assert.deepEqual([...shared.person_ids].sort(), [TWIN_A, TWIN_B].sort())
  assert.match(proposals.localAccountRefusal(shared), /the wheel names none of them/)
  assert.equal((await proposals.localAccountHolder({ host: "", user: "x" })).found, "not_an_account")
})

const rename = (id, name) => personRoute.PATCH(req("PATCH", `/api/identity/people/${id}`, tokens.admin, { name }), at(id))

test("a renamed person's own circle takes the new name, and its open ceremony keeps what was said", async () => {
  await openFor("gmusic", GMUSIC)
  const said = structuredClone(globalThis.__kinshipWheel.ceremonies)
  const res = await rename(GMUSIC, "G. Music")
  assert.equal(res.status, 200)
  const body = await res.json()
  const own = personCircleOf(GMUSIC, circles())
  assert.deepEqual(body.circle_renamed, { id: own.id, name: "G. Music's circle" })
  assert.equal(own.name, "G. Music's circle")
  assert.ok(own.intention.includes("G. Music") && !own.intention.includes("gmusic"))
  assert.equal(own.person_role, "main")
  assert.equal(own.facilitator_id, GMUSIC)
  assert.deepEqual(globalThis.__kinshipWheel.ceremonies, said)
})

test("a rename leaves a circle its own chosen name, other people's circles, and a person with none", async () => {
  await openFor("gmusic", GMUSIC)
  await openFor("bo", BO)
  const own = personCircleOf(GMUSIC, circles())
  const node = globalThis.__kinshipWheel.nodes.get(own.id)
  globalThis.__kinshipWheel.nodes.set(own.id, { ...node, name: "The kitchen table" })
  assert.equal((await rename(GMUSIC, "G. Music")).status, 200)
  assert.equal(personCircleOf(GMUSIC, circles()).name, "The kitchen table")
  assert.equal(personCircleOf(BO, circles()).name, "Bo's circle")
  const none = await rename(TWIN_A, "Twin One")
  assert.equal(none.status, 200)
  assert.equal((await none.json()).circle_renamed, undefined)
})

const renameMyself = (who, name) => meRoute.PATCH(req("PATCH", "/api/identity/me", tokens[who], { name }))
/** The person is renamed on the wheel by a door that knows nothing of circles, as every rename was before jgwill/Miadi#1502. */
const renameBehind = (id, name) => { const node = globalThis.__kinshipWheel.nodes.get(id); globalThis.__kinshipWheel.nodes.set(id, { ...node, name }) }

test("a person who changes their own name finds their circle under it", async () => {
  await openFor("bo", BO)
  const res = await renameMyself("bo", "Beau")
  assert.equal(res.status, 200)
  assert.equal((await res.json()).circle_renamed.name, "Beau's circle")
  const own = personCircleOf(BO, circles())
  assert.equal(own.name, "Beau's circle")
  assert.ok(own.intention.includes("Beau") && !own.intention.includes("Bo "))
})

test("a circle left with a former name reads under the name of today, to its person and to others", async () => {
  await openFor("bo", BO)
  renameBehind(BO, "Beau")
  const kept = personCircleOf(BO, circles())
  assert.equal(kept.name, "Bo's circle")
  const listed = await (await circlesRoute.GET(req("GET", "/api/circles", tokens.gmusic))).json()
  assert.equal(listed.circles.find((c) => c.id === kept.id).name, "Beau's circle")
  const one = await (await circleRoute.GET(req("GET", `/api/circles/${kept.id}`, tokens.admin), at(kept.id))).json()
  assert.equal(one.circle.name, "Beau's circle")
  const mine = (await (await meRoute.GET(req("GET", "/api/identity/me", tokens.bo))).json()).circles.find((c) => c.own)
  assert.equal(mine.name, "Beau's circle")
  assert.equal(mine.name_due, true)
})

test("the person's arrival writes the name of today on a circle left with a former one, once", async () => {
  await openFor("bo", BO)
  renameBehind(BO, "Beau")
  const body = await (await openFor("bo", BO)).json()
  assert.equal(body.state, "already-open")
  assert.equal(body.circle.name, "Beau's circle")
  assert.equal(personCircleOf(BO, circles()).name, "Beau's circle")
  assert.equal(circles().filter((c) => c.person_id === BO).length, 1)
  const mine = (await (await meRoute.GET(req("GET", "/api/identity/me", tokens.bo))).json()).circles.find((c) => c.own)
  assert.equal(mine.name_due, undefined)
})
