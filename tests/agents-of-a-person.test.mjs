/**
 * A person and their agents, in the factory (Episode 580, phase 2).
 * Specification: rispecs/community/09-agents-of-a-person.rispec.md.
 *
 * What is proven, against the real route handlers:
 *   - a person sees their agents with the words that were said;
 *   - a person defines an agent, and its three relations are written with said_by the person;
 *   - a statement in someone else's name is refused, and so is a relation without words;
 *   - a person without the permission is refused;
 *   - a relation is said again or added by a person who gave rise to the agent or answers for it;
 *   - a person generates, lists and revokes a token for an agent they answer for, and is refused for one they do not;
 *   - an agent's `me` answers its relations;
 *   - a circle lists the agents that read it, and its facilitator refuses them;
 *   - an agent reads the circles it sees through the person it serves, and speaking still needs a seat;
 *   - full reach on sessions, and starting them, are given only by a person who steers one, and an
 *     agent given them before reads as one that only reads (jgwill/Miadi#1513).
 *
 * People hold real credentials in a temporary MIADI_IDENTITY_DIR. The wheel is
 * tests/helpers/stubs/kinship-wheel.mjs: a store in memory whose statements are
 * validated, planned and read back by the real @medicine-wheel/community-identity.
 * Nothing here reaches http://127.0.0.1:8040.
 *
 * Run: env -u MW_API_URL -u MIADI_CHRONICLE_MW_URL node --experimental-transform-types --test tests/agents-of-a-person.test.mjs
 * (--experimental-transform-types: the people and circles routes import a file with a TypeScript parameter property.)
 */
import { test, before, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "kinship-wheel.mjs" } })

const WRITER = "test-writer-token-agents-of-a-person-w0000"
const READER = "test-reader-token-agents-of-a-person-r0000"

const ADA = "node:human:test:ada" // holds define_agents, given to her alone
const BO = "node:human:test:bo"
const NOOR = "node:human:test:noor" // no grant
const CY = "node:human:test:cy" // sits in no circle
const GUILLAUME = "node:human:test:guillaume" // admin
const IGGY = "node:agent:test:iggy" // comes from Ada, Ada answers for it, serves Ada, sees every circle she sits in
const PIP = "node:agent:test:pip" // the same, and sees only the circles Ada facilitates
const WREN = "node:agent:test:wren" // comes from Ada, Bo answers for it, serves Ada with no grant
const SCOUT = "node:agent:test:scout" // Bo's; Ada has no relation to it
const KEEPER = "node:agent:test:keeper" // holds the admin role; Ada answers for it, recorded by Guillaume
const LARK = "node:agent:test:lark" // comes from Bo and nobody answers for it; serves Ada, sees every circle she sits in

const C_ADA = "circle:test:ada" // Ada is the facilitator it names; Noor is a member
const C_BO = "circle:test:bo" // Bo is the facilitator it names; Ada is a member; Noor is seated as facilitator
const C_ELSE = "circle:test:else" // Bo's; Ada does not sit in it

const T0 = "2026-11-24T12:00:00.000Z"
const LOCAL_ACCOUNTS = [
  { host: "eury", user: "fixture" },
  { host: "gaia", user: "fixture" },
  { host: "eury", user: "second" },
]
const person = (id, name, role, extra = {}) => ({ id, name, type: id.startsWith("node:agent:") ? "agent" : "human", metadata: { kind: "person", role, api_access: false, ...extra }, created_at: T0, updated_at: T0 })
const circle = (id, name, facilitator_id) => circleNode({ id, name, intention: `what ${name} is for`, facilitator_id }, T0)
const ceremony = (id, circle_id, participants) => ({ id, type: "talking_circle", direction: "east", participants, medicines_used: [], intentions: ["to talk"], timestamp: T0, circle_id })

let agentsRoute, agentRoute, relationsRoute, tokensRoute, meRoute, readersRoute, circleRoute, circlesRoute, personRoute, ceremonyRoute, diaryRoute, turnsRoute, access, identity, wheelStub, credentialStore
const tokens = {}

async function reset() {
  globalThis.__kinshipWheel = {
    nodes: new Map(
      [
        person(ADA, "Ada", "ceremony_facilitator", { grants: ["define_agents"], local_accounts: [{ host: "gaia", user: "ada-fixture" }] }),
        person(BO, "Bo", "ceremony_facilitator"),
        person(NOOR, "Noor", "participant"),
        person(CY, "Cy", "participant"),
        person(GUILLAUME, "Guillaume", "admin"),
        person(IGGY, "Iggy", "participant"),
        person(PIP, "Pip", "participant", { local_accounts: LOCAL_ACCOUNTS }),
        person(WREN, "Wren", "participant"),
        person(SCOUT, "Scout", "participant"),
        person(KEEPER, "Keeper", "admin"),
        person(LARK, "Lark", "participant"),
        circle(C_ADA, "Ada's circle", ADA),
        circle(C_BO, "Bo's circle", BO),
        circle(C_ELSE, "Another circle", BO),
      ].map((n) => [n.id, n]),
    ),
    edges: [
      membershipEdge(ADA, C_ADA, "facilitator", T0),
      membershipEdge(NOOR, C_ADA, "member", T0),
      membershipEdge(BO, C_BO, "facilitator", T0),
      membershipEdge(ADA, C_BO, "member", T0),
      membershipEdge(NOOR, C_BO, "facilitator", T0),
      membershipEdge(BO, C_ELSE, "facilitator", T0),
    ],
    ceremonies: [ceremony("cer-ada", C_ADA, [ADA, NOOR]), ceremony("cer-bo", C_BO, [BO, ADA, NOOR]), ceremony("cer-else", C_ELSE, [BO])],
    beats: [],
    diary: [{ id: "d1", ceremony_id: "cer-ada", participant: ADA, content: "what Ada wrote" }],
    statements: [],
  }
  const w = wheelStub.wheel()
  const all = { kind: "see_circles", scope: "sits_in" }
  const facilitated = { kind: "see_circles", scope: "facilitated" }
  await w.kinship.relate(IGGY, {
    comes_from: [{ person_id: ADA, words: "I made Iggy one winter.", said_by: ADA }],
    responsibility_held_by: [{ person_id: ADA, words: "I answer for what Iggy does.", said_by: ADA }],
    serves: [{ person_id: ADA, words: "Iggy sees what I see.", said_by: ADA, grants: [all] }],
  })
  await w.kinship.relate(PIP, {
    comes_from: [{ person_id: ADA, words: "Pip came out of my notes.", said_by: ADA }],
    responsibility_held_by: [{ person_id: ADA, words: "Pip is mine to answer for.", said_by: ADA }],
    serves: [{ person_id: ADA, words: "Pip helps where I hold the space.", said_by: ADA, grants: [facilitated] }],
  })
  await w.kinship.relate(WREN, {
    comes_from: [{ person_id: ADA, words: "I wrote Wren.", said_by: ADA }],
    responsibility_held_by: [{ person_id: BO, words: "Wren runs on my machine, I answer for it.", said_by: BO }],
    serves: [{ person_id: ADA, words: "Wren drafts for me.", said_by: ADA }],
  })
  await w.kinship.relate(SCOUT, {
    comes_from: [{ person_id: BO, words: "Scout is Bo's.", said_by: BO }],
    responsibility_held_by: [{ person_id: BO, words: "Bo answers for Scout.", said_by: BO }],
  })
  await w.kinship.relate(KEEPER, { responsibility_held_by: [{ person_id: ADA, words: "Ada said she would answer for Keeper.", said_by: GUILLAUME }] })
  await w.kinship.relate(LARK, {
    comes_from: [{ person_id: BO, words: "Lark is a script of mine.", said_by: BO }],
    serves: [{ person_id: ADA, words: "Lark reads for me.", said_by: ADA, grants: [all] }],
  })
  globalThis.__kinshipWheel.statements = []
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-agents-of-a-person-"))
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  credentialStore = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ ada: ADA, bo: BO, noor: NOOR, cy: CY, guillaume: GUILLAUME, iggy: IGGY, pip: PIP, wren: WREN })) tokens[name] = (await credentialStore.issue(id, "test")).token
  wheelStub = await import("./helpers/stubs/kinship-wheel.mjs")
  agentsRoute = await importRoute("app/api/identity/agents/route.ts")
  agentRoute = await importRoute("app/api/identity/agents/[id]/route.ts")
  relationsRoute = await importRoute("app/api/identity/agents/[id]/relations/route.ts")
  tokensRoute = await importRoute("app/api/identity/agents/[id]/tokens/route.ts")
  meRoute = await importRoute("app/api/identity/me/route.ts")
  readersRoute = await importRoute("app/api/circles/[id]/agent-readers/route.ts")
  circleRoute = await importRoute("app/api/circles/[id]/route.ts")
  circlesRoute = await importRoute("app/api/circles/route.ts")
  personRoute = await importRoute("app/api/identity/people/[id]/route.ts")
  ceremonyRoute = await importRoute("app/api/ceremony/[id]/route.ts")
  diaryRoute = await importRoute("app/api/ceremony/[id]/diary/route.ts")
  turnsRoute = await importRoute("app/api/ceremony/[id]/turns/route.ts")
  access = await importRoute("lib/ceremony-access.ts")
  identity = await importRoute("lib/identity.ts")
})

beforeEach(reset)

const req = (method, path, token, body) =>
  new Request(`http://localhost${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  })
const at = (id) => ({ params: Promise.resolve({ id }) })
const edgesOf = (agent) => globalThis.__kinshipWheel.edges.filter((e) => e.kinship_type && (e.from_id === agent || e.to_id === agent))
const kin = (agent, type) => edgesOf(agent).filter((e) => e.kinship_type === type)
const say = (who, agent, body) => relationsRoute.POST(req("POST", `/api/identity/agents/${agent}/relations`, tokens[who], body), at(agent))
const define = (who, body) => agentsRoute.POST(req("POST", "/api/identity/agents", tokens[who], body))
const issue = (who, agent, label = "laptop") => tokensRoute.POST(req("POST", `/api/identity/agents/${agent}/tokens`, tokens[who], { label }), at(agent))
const setAnswer = (who, circleId, answer) => readersRoute.PUT(req("PUT", `/api/circles/${circleId}/agent-readers`, who === "writer" ? WRITER : tokens[who], { answer }), at(circleId))
const readers = (who, circleId) => readersRoute.GET(req("GET", `/api/circles/${circleId}/agent-readers`, tokens[who]), at(circleId))

// ── 1. A person sees their agents ───────────────────────────────────────────

test("a person sees the agents they gave rise to, answer for and are served by, each with the words that were said", async () => {
  const res = await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.ada))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.agents.map((a) => a.name), ["Iggy", "Keeper", "Lark", "Pip", "Wren"])
  assert.deepEqual(body.can, { define: true, steer: true })
  const [iggy, keeper, lark, pip, wren] = body.agents
  assert.deepEqual(iggy.kind, { name: "client", hosts: [] })
  assert.deepEqual(pip.kind, { name: "server", hosts: ["eury", "gaia"] })
  // Lark only serves Ada: she reads its relations, and may neither relate it nor hold its token.
  assert.deepEqual(lark.can, { relate: false, tokens: false, generate: false })
  assert.equal(iggy.gave_rise_to.words, "I made Iggy one winter.")
  assert.equal(iggy.answers_for.words, "I answer for what Iggy does.")
  assert.equal(iggy.served_by.words, "Iggy sees what I see.")
  assert.equal(iggy.served_by.sees_circles, "sits_in")
  assert.equal(iggy.gave_rise_to.said_by, ADA)
  assert.equal(iggy.gave_rise_to.said_by_name, "Ada")
  assert.deepEqual(iggy.can, { relate: true, tokens: true, generate: true })
  assert.equal(iggy.status, "active")
  // Keeper holds the role admin: Ada lists and revokes its tokens, and an admin generates them. The list says why.
  assert.deepEqual(keeper.can, { relate: true, tokens: true, generate: false })
  assert.deepEqual(keeper.token_by_admin, { reason: "role", role_label: "Admin" })
  assert.equal("token_by_admin" in iggy, false)
  assert.equal(iggy.live_tokens, 1)
  assert.equal(pip.served_by.sees_circles, "facilitated")
  // Words recorded by a third person say whose they are.
  assert.equal(keeper.answers_for.words, "Ada said she would answer for Keeper.")
  assert.equal(keeper.answers_for.said_by_name, "Guillaume")
  // Ada gave rise to Wren and Bo answers for it: she may say a relation, and holds no token of it.
  assert.equal(wren.answers_for, undefined)
  assert.equal(wren.served_by.sees_circles, "none")
  assert.deepEqual(wren.can, { relate: true, tokens: false, generate: false })
  assert.equal("live_tokens" in wren, false)
  // Scout is Bo's: Ada does not see it.
  assert.equal(body.agents.some((a) => a.id === SCOUT), false)
})

test("a person with no agent sees none, and the shared token is told to sign in as a person", async () => {
  const none = await (await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.cy))).json()
  assert.deepEqual(none, { agents: [], can: { define: false, steer: false } })
  const shared = await (await agentsRoute.GET(req("GET", "/api/identity/agents", WRITER))).json()
  assert.deepEqual(shared.agents, [])
  assert.match(shared.note, /Sign in as a person/)
  assert.equal((await agentsRoute.GET(new Request("http://localhost/api/identity/agents"))).status, 401)
})

test("one agent reads back to a person related to it, and to nobody else", async () => {
  const res = await agentRoute.GET(req("GET", `/api/identity/agents/${WREN}`, tokens.ada), at(WREN))
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.agent, { id: WREN, name: "Wren", being: "agent", role: "participant", role_label: "Participant", status: "active" })
  assert.deepEqual(body.standing, { gave_rise_to: true, answers_for: false, served_by: true })
  assert.deepEqual(body.can, { relate: true, tokens: false })
  assert.deepEqual(body.relations.responsibility_held_by.map((r) => [r.person_name, r.words, r.said_by_name]), [["Bo", "Wren runs on my machine, I answer for it.", "Bo"]])
  assert.equal((await agentRoute.GET(req("GET", `/api/identity/agents/${SCOUT}`, tokens.ada), at(SCOUT))).status, 403)
  assert.equal((await agentRoute.GET(req("GET", `/api/identity/agents/${SCOUT}`, tokens.guillaume), at(SCOUT))).status, 200)
  // A person's seat is not an agent, and an id the wheel does not hold is not one either.
  assert.equal((await agentRoute.GET(req("GET", `/api/identity/agents/${BO}`, tokens.guillaume), at(BO))).status, 404)
  assert.equal((await agentRoute.GET(req("GET", "/api/identity/agents/node:agent:test:nobody", tokens.guillaume), at("node:agent:test:nobody"))).status, 404)
  assert.equal((await agentRoute.GET(req("GET", `/api/identity/agents/${C_ADA}`, tokens.guillaume), at(C_ADA))).status, 404)
})

// ── Agent kind from the person's record ────────────────────────────────────

test("agentKind reads distinct hosts in record order and recognizes legacy agents (jgwill/Miadi#1266)", async () => {
  const { agentKind } = await importRoute("lib/session-reach.ts")
  const agent = { being: "agent", role: "participant" }
  assert.deepEqual(agentKind({ ...agent, local_accounts: LOCAL_ACCOUNTS }), { name: "server", hosts: ["eury", "gaia"] })
  assert.deepEqual(agentKind(agent), { name: "client", hosts: [] })
  assert.deepEqual(agentKind({ ...agent, local_accounts: [] }), { name: "client", hosts: [] })
  assert.equal(agentKind({ being: "human", role: "participant", local_accounts: LOCAL_ACCOUNTS }), null)
  assert.deepEqual(agentKind({ being: "human", role: "companion_ai" }), { name: "client", hosts: [] })
})

test("identity/me returns kind for agents and omits it for humans and shared credentials (jgwill/Miadi#1266)", async () => {
  for (const [credential, expected] of [
    [tokens.pip, { name: "server", hosts: ["eury", "gaia"] }],
    [tokens.iggy, { name: "client", hosts: [] }],
    [tokens.ada, undefined],
    [WRITER, undefined],
  ]) {
    const response = await meRoute.GET(req("GET", "/api/identity/me", credential))
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(Object.hasOwn(body, "kind"), expected !== undefined)
    assert.deepEqual(body.kind, expected)
  }
})

test("the admin person detail gives kind only for agents (jgwill/Miadi#1266)", async () => {
  for (const [id, expected] of [
    [PIP, { name: "server", hosts: ["eury", "gaia"] }],
    [IGGY, { name: "client", hosts: [] }],
    [ADA, undefined],
  ]) {
    const response = await personRoute.GET(req("GET", `/api/identity/people/${id}`, tokens.guillaume), at(id))
    assert.equal(response.status, 200)
    const body = await response.json()
    assert.equal(Object.hasOwn(body, "kind"), expected !== undefined)
    assert.deepEqual(body.kind, expected)
  }
})

// ── 2. A person defines an agent ────────────────────────────────────────────

const nib = () => ({
  agent: { name: "Nib" },
  comes_from: [{ person_id: ADA, words: "I wrote Nib's first prompt." }],
  responsibility_held_by: [{ person_id: ADA, words: "I answer for what Nib does." }],
  serves: [{ person_id: ADA, words: "Nib drafts my notes.", grants: [{ kind: "see_circles", scope: "facilitated" }] }],
})

test("a person defines an agent: its seat and its three relations are written together, each said by that person", async () => {
  const res = await define("ada", nib())
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.agent.name, "Nib")
  assert.equal(body.agent.being, "agent")
  assert.equal(body.agent.role, "participant")
  assert.equal("token" in body, false, "defining an agent hands over no token")
  const node = globalThis.__kinshipWheel.nodes.get(body.agent.id)
  assert.equal(node.type, "agent")
  assert.equal(node.metadata.role, "participant")
  // The three relations, on the wheel, each naming its kinship type and whose words it carries.
  const [origin] = kin(node.id, "BORN_FROM")
  const [held] = kin(node.id, "holds-responsibility-for")
  const [service] = kin(node.id, "SERVES")
  assert.deepEqual([origin.from_id, origin.to_id, origin.description, origin.context.stated_by], [node.id, ADA, "I wrote Nib's first prompt.", ADA])
  assert.deepEqual([held.from_id, held.to_id, held.description, held.context.stated_by], [ADA, node.id, "I answer for what Nib does.", ADA])
  assert.deepEqual([service.from_id, service.to_id, service.description, service.context.stated_by], [node.id, ADA, "Nib drafts my notes.", ADA])
  assert.deepEqual(service.context.grants, [{ kind: "see_circles", scope: "facilitated" }])
  assert.equal(edgesOf(node.id).length, 3)
  // What the factory sent the wheel: said_by is the signed-in person on every relation, and the role was not the caller's to choose.
  const [sent] = globalThis.__kinshipWheel.statements
  assert.equal(sent.door, "defineAgent")
  assert.deepEqual(sent.input.agent, { name: "Nib", role: "participant" })
  for (const key of ["comes_from", "responsibility_held_by", "serves"]) assert.deepEqual(sent.input[key].map((r) => r.said_by), [ADA], key)
  // The answer reads the relations back with names.
  assert.deepEqual(body.relations.comes_from.map((r) => [r.person_name, r.said_by_name]), [["Ada", "Ada"]])
  assert.equal(body.relations.serves[0].sees_circles, "facilitated")
  // And the person finds it among their agents.
  const mine = await (await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.ada))).json()
  assert.equal(mine.agents.some((a) => a.name === "Nib" && a.can.tokens && a.can.generate), true)
})

test("an agent may be defined with its origin alone, and with no grant it sees nothing", async () => {
  const res = await define("ada", { agent: { name: "Quill" }, comes_from: [{ person_id: ADA, words: "Quill is a script I wrote." }] })
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(edgesOf(body.agent.id).length, 1)
  assert.deepEqual(body.relations.serves, [])
  assert.deepEqual(body.relations.sees_circles, [])
})

test("a statement in someone else's name is refused, and nothing is written", async () => {
  const before = globalThis.__kinshipWheel.nodes.size
  const forged = nib()
  forged.responsibility_held_by[0].said_by = BO
  const res = await define("ada", forged)
  assert.equal(res.status, 403)
  const body = await res.json()
  assert.equal(body.error, "You say a relation in your own name only")
  assert.deepEqual(body.issues, [`responsibility_held_by.0.said_by: these words would be said in the name of ${BO}`])
  assert.equal(globalThis.__kinshipWheel.nodes.size, before)
  assert.deepEqual(globalThis.__kinshipWheel.statements, [], "the wheel was not asked")
  // The same on the door that says a relation of an existing agent.
  const again = await say("ada", IGGY, { responsibility_held_by: [{ person_id: BO, words: "I answer for Iggy too.", said_by: BO }] })
  assert.equal(again.status, 403)
  assert.equal(kin(IGGY, "holds-responsibility-for").length, 1)
  // Naming oneself as the speaker is what the route does anyway.
  const own = nib()
  own.comes_from[0].said_by = ADA
  assert.equal((await define("ada", own)).status, 201)
})

test("a person without the permission is refused; an admin holds it through the role", async () => {
  const body = { agent: { name: "Nib" }, comes_from: [{ person_id: NOOR, words: "I made Nib." }] }
  const res = await define("noor", body)
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /does not carry define_agents/)
  assert.deepEqual(globalThis.__kinshipWheel.statements, [])
  assert.equal((await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.noor)).then((r) => r.json())).can.define, false)
  assert.equal((await define("guillaume", { agent: { name: "Nib" }, comes_from: [{ person_id: GUILLAUME, words: "I made Nib." }] })).status, 201)
  // The shared writer token is an admin and not a person: it has no words of its own.
  assert.equal((await agentsRoute.POST(req("POST", "/api/identity/agents", WRITER, body))).status, 403)
})

test("a relation without words is refused, and no sentence is written for the person", async () => {
  for (const words of ["", "   ", undefined]) {
    const res = await define("ada", { agent: { name: "Nib" }, comes_from: [{ person_id: ADA, ...(words === undefined ? {} : { words }) }] })
    assert.equal(res.status, 400, JSON.stringify(words))
    assert.match((await res.json()).issues[0], /comes_from\.0\.words: say it in your own words/)
  }
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: " " }] })).status, 400)
  assert.equal(kin(IGGY, "SERVES")[0].description, "Iggy sees what I see.")
  assert.deepEqual(globalThis.__kinshipWheel.statements, [])
})

test("defining says the agent comes from the person, gives a name and no role", async () => {
  const noOrigin = await define("ada", { agent: { name: "Nib" }, responsibility_held_by: [{ person_id: ADA, words: "I answer for Nib." }] })
  assert.equal(noOrigin.status, 400)
  const fromSomeoneElse = await define("ada", { agent: { name: "Nib" }, comes_from: [{ person_id: BO, words: "Bo made Nib." }] })
  assert.equal(fromSomeoneElse.status, 400)
  assert.match((await fromSomeoneElse.json()).issues[0], /comes from you/)
  const role = await define("ada", { ...nib(), agent: { name: "Nib", role: "admin" } })
  assert.equal(role.status, 400)
  assert.deepEqual((await role.json()).issues, ["agent.role: not given here"])
  assert.equal((await define("ada", { ...nib(), agent: {} })).status, 400)
  // The wheel's own refusals come back with where and why: a person the wheel does not hold, named by someone who may name another person.
  const unknown = await define("guillaume", { agent: { name: "Nib" }, comes_from: [{ person_id: GUILLAUME, words: "I made Nib." }], serves: [{ person_id: "node:human:test:nobody", words: "Nib serves someone." }] })
  assert.equal(unknown.status, 400)
  assert.match((await unknown.json()).issues.join(" "), /serves\.0\.person_id: no node node:human:test:nobody on the wheel/)
  assert.deepEqual([...globalThis.__kinshipWheel.nodes.values()].filter((n) => n.name === "Nib"), [])
})

// ── 3. Saying a relation again, or adding one ───────────────────────────────

test("a person says a relation again for an agent they answer for: the words and what is given are replaced, the first date stays", async () => {
  const first = kin(IGGY, "SERVES")[0].created_at
  const res = await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy sees only where I hold the space.", grants: [{ kind: "see_circles", scope: "facilitated" }] }] })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.relations.serves[0].words, "Iggy sees only where I hold the space.")
  assert.equal(body.relations.serves[0].sees_circles, "facilitated")
  assert.equal(kin(IGGY, "SERVES").length, 1)
  assert.equal(kin(IGGY, "SERVES")[0].created_at, first)
  // Saying it with no grant takes the view away.
  await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy works for me and sees nothing of my circles." }] })
  assert.equal(kin(IGGY, "SERVES")[0].context.grants, undefined)
})

test("a person who gave rise to an agent says again, in their own name, the relations that name them", async () => {
  // Ada gave rise to Wren and Bo answers for it. She says again where it comes from, and what it sees through her.
  const res = await say("ada", WREN, { comes_from: [{ person_id: ADA, words: "I wrote Wren on a train." }], serves: [{ person_id: ADA, words: "Wren drafts for me and reads where I hold the space.", grants: [{ kind: "see_circles", scope: "facilitated" }] }] })
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.relations.comes_from.map((r) => [r.person_name, r.words, r.said_by_name]), [["Ada", "I wrote Wren on a train.", "Ada"]])
  assert.equal(body.relations.serves[0].sees_circles, "facilitated")
  // Bo still answers for it, in his own words: her statement touched nothing of his.
  assert.deepEqual(kin(WREN, "holds-responsibility-for").map((e) => [e.from_id, e.context.stated_by, e.description]), [[BO, BO, "Wren runs on my machine, I answer for it."]])
  // Being served by an agent, alone, lets a person say nothing of it: Lark serves Ada and comes from Bo.
  assert.equal((await say("ada", LARK, { serves: [{ person_id: ADA, words: "Lark reads less for me now." }] })).status, 403)
})

test("relating an agent one neither gave rise to nor answers for stays with manage_people", async () => {
  const statement = { serves: [{ person_id: ADA, words: "Scout works for me." }] }
  const refused = await say("ada", SCOUT, statement)
  assert.equal(refused.status, 403)
  assert.match((await refused.json()).error, /gave rise to or answer for/)
  // Being served by an agent is not enough either: Noor is served by nobody here, and Cy relates to none.
  assert.equal((await say("noor", IGGY, { comes_from: [{ person_id: NOOR, words: "Iggy is mine." }] })).status, 403)
  assert.equal(kin(SCOUT, "SERVES").length, 0)
  // An admin relates it, and the words are the admin's.
  const admin = await say("guillaume", SCOUT, { serves: [{ person_id: ADA, words: "Scout was lent to Ada for the season." }] })
  assert.equal(admin.status, 200)
  assert.equal(kin(SCOUT, "SERVES")[0].context.stated_by, GUILLAUME)
  assert.equal((await say("guillaume", "node:agent:test:nobody", statement)).status, 404)
})

test("what an agent sees through a person is given by that person, and a dialogue between agents is not said here", async () => {
  const forBo = await say("ada", WREN, { serves: [{ person_id: BO, words: "Wren serves Bo.", grants: [{ kind: "see_circles", scope: "sits_in" }] }] })
  assert.equal(forBo.status, 400)
  assert.match((await forBo.json()).issues.join(" "), /chosen by that person/)
  // Whoever manages people records a service about another person in their own words, and it gives nothing.
  assert.equal((await say("guillaume", WREN, { serves: [{ person_id: BO, words: "Wren also drafts for Bo." }] })).status, 200)
  assert.deepEqual([kin(WREN, "SERVES").find((e) => e.to_id === BO).context.stated_by, kin(WREN, "SERVES").find((e) => e.to_id === BO).context.grants], [GUILLAUME, undefined])
  assert.equal((await say("guillaume", WREN, { serves: [{ person_id: BO, words: "Wren serves Bo.", grants: [{ kind: "see_circles", scope: "sits_in" }] }] })).status, 400, "not even an admin gives what is Bo's to give")
  const dialogue = await say("ada", IGGY, { speaks_with: [{ agent_id: PIP, words: "Iggy and Pip talk." }] })
  assert.equal(dialogue.status, 400)
  assert.match((await dialogue.json()).error, /not said through this door/)
})

// ── 4. Tokens ───────────────────────────────────────────────────────────────

test("a person generates a token for an agent they answer for: shown once, labelled, and it signs the agent in", async () => {
  const res = await issue("ada", PIP, "pip on the laptop")
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.match(body.token, /^mwt_/)
  assert.deepEqual(body.agent, { id: PIP, name: "Pip" })
  assert.equal(body.credential.label, "pip on the laptop (by Ada)")
  assert.equal("token_hash" in body.credential, false)
  assert.equal((await identity.identityFromToken(body.token)).person.id, PIP)
  // Listed without the secret, then revoked: the token opens nothing.
  const listed = await (await tokensRoute.GET(req("GET", `/api/identity/agents/${PIP}/tokens`, tokens.ada), at(PIP))).json()
  const mine = listed.tokens.find((t) => t.id === body.credential.id)
  assert.equal(mine.label, "pip on the laptop (by Ada)")
  assert.equal(JSON.stringify(listed).includes(body.token), false)
  const revoked = await tokensRoute.DELETE(req("DELETE", `/api/identity/agents/${PIP}/tokens?id=${body.credential.id}`, tokens.ada), at(PIP))
  assert.equal(revoked.status, 200)
  assert.equal(await identity.identityFromToken(body.token), null)
  assert.equal((await tokensRoute.DELETE(req("DELETE", `/api/identity/agents/${PIP}/tokens?id=${body.credential.id}x`, tokens.ada), at(PIP))).status, 404)
  // The audit record says who issued it and for whom.
  const audit = await identity.auditLog().query({ action: "token.issued", entity_id: body.credential.id })
  assert.equal(audit.records[0].actor_id, ADA)
  assert.equal(audit.records[0].metadata.for, PIP)
})

test("a person is refused a token for an agent they do not answer for", async () => {
  // Ada gave rise to Wren and is served by it; Bo answers for it.
  for (const call of [
    () => issue("ada", WREN),
    () => tokensRoute.GET(req("GET", `/api/identity/agents/${WREN}/tokens`, tokens.ada), at(WREN)),
    () => tokensRoute.DELETE(req("DELETE", `/api/identity/agents/${WREN}/tokens?id=any`, tokens.ada), at(WREN)),
  ]) {
    const res = await call()
    assert.equal(res.status, 403)
    assert.match((await res.json()).error, /answers for the agent/)
  }
  assert.equal((await issue("bo", WREN)).status, 201)
  // No relation at all, and an agent asking for its own token.
  assert.equal((await issue("noor", IGGY)).status, 403)
  assert.equal((await issue("iggy", IGGY)).status, 403)
  // manage_people keeps working as it does.
  assert.equal((await issue("guillaume", SCOUT)).status, 201)
  assert.equal((await issue("guillaume", "node:agent:test:nobody")).status, 404)
  assert.equal((await issue("guillaume", BO)).status, 404)
})

test("a token for an agent whose role carries everything is generated by an admin", async () => {
  const res = await issue("ada", KEEPER)
  assert.equal(res.status, 403)
  assert.match((await res.json()).error, /generated by an admin/)
  assert.equal((await issue("guillaume", KEEPER)).status, 201)
})

// ── 5. An agent asks who it is ──────────────────────────────────────────────

test("an agent's me answers whom it comes from, who answers for it, whom it serves and the circles it sees", async () => {
  const { token } = await (await issue("ada", IGGY, "iggy")).json()
  const res = await meRoute.GET(req("GET", "/api/identity/me", token))
  assert.equal(res.status, 200)
  const me = await res.json()
  assert.equal(me.person.id, IGGY)
  assert.equal(me.person.being, "agent")
  assert.deepEqual(me.relations.comes_from, [{ person_id: ADA, person_name: "Ada", words: "I made Iggy one winter.", said_by: ADA, said_by_name: "Ada", since: me.relations.comes_from[0].since }])
  assert.deepEqual(me.relations.responsibility_held_by.map((r) => [r.person_name, r.words]), [["Ada", "I answer for what Iggy does."]])
  assert.deepEqual(me.relations.serves.map((r) => [r.person_name, r.words, r.sees_circles]), [["Ada", "Iggy sees what I see.", "sits_in"]])
  // Ada's own circle lets her agents read it; Bo's has set no answer and Ada is not the facilitator it names.
  assert.deepEqual(me.relations.sees_circles, [{ circle_id: C_ADA, circle_name: "Ada's circle", through_person_id: ADA, through_person_name: "Ada", scope: "sits_in" }])
  // A person's me carries no such part.
  const ada = await (await meRoute.GET(req("GET", "/api/identity/me", tokens.ada))).json()
  assert.equal("relations" in ada, false)
  assert.equal(ada.permissions.includes("define_agents"), true)
})

// ── 6. A circle shows which agents read it ──────────────────────────────────

test("a circle lists the agents that read it with the member each reads through, and its facilitator refuses them", async () => {
  const res = await readers("noor", C_ADA)
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.answer, null)
  assert.equal(body.when_unset, "facilitator")
  assert.equal(body.circle.facilitator_name, "Ada")
  assert.deepEqual(body.readers.map((r) => [r.agent_name, r.through_person_name, r.scope, r.sees, r.sits_in_circle]), [["Iggy", "Ada", "sits_in", true, false], ["Lark", "Ada", "sits_in", true, false], ["Pip", "Ada", "facilitated", true, false]])
  assert.deepEqual(body.can, { refuse: false, allow: false }, "Noor is a member here")
  // Ada, the facilitator the circle names, refuses them.
  const refused = await setAnswer("ada", C_ADA, "refused")
  assert.equal(refused.status, 200)
  assert.equal((await refused.json()).answer.answer, "refused")
  const after = await (await readers("noor", C_ADA)).json()
  assert.deepEqual(after.readers.map((r) => [r.agent_name, r.sees]), [["Iggy", false], ["Lark", false], ["Pip", false]])
  assert.equal(after.answer.set_by_name, "Ada")
  // The wheel keeps the answer on the circle's node, and the rest of the node is as it was.
  const node = globalThis.__kinshipWheel.nodes.get(C_ADA)
  assert.equal(node.metadata.agent_readers.set_by, ADA)
  assert.equal(node.metadata.facilitator_id, ADA)
  assert.equal(node.metadata.intention, "what Ada's circle is for")
  // Returned to no answer: the key is gone, and the circle answers its default again.
  assert.equal((await setAnswer("ada", C_ADA, null)).status, 200)
  assert.equal("agent_readers" in globalThis.__kinshipWheel.nodes.get(C_ADA).metadata, false)
  assert.deepEqual((await (await readers("ada", C_ADA)).json()).readers.map((r) => r.sees), [true, true, true])
})

test("an agent a circle holds back is listed, refusing is for whoever manages the circle, allowing for the facilitator it names or an admin", async () => {
  // Bo's circle has set no answer: Ada's agent reaches it and is held back. Pip sees only what Ada facilitates.
  const held = await (await readers("ada", C_BO)).json()
  assert.deepEqual(held.readers.map((r) => [r.agent_name, r.sees]), [["Iggy", false], ["Lark", false]])
  assert.deepEqual(held.can, { refuse: false, allow: false })
  // A member cannot answer for the circle.
  assert.equal((await setAnswer("ada", C_BO, "refused")).status, 403)
  assert.equal((await setAnswer("ada", C_BO, "allowed")).status, 403)
  // Noor is seated as facilitator and is not the one the circle names: she refuses, she does not allow.
  assert.deepEqual((await (await readers("noor", C_BO)).json()).can, { refuse: true, allow: false })
  assert.equal((await setAnswer("noor", C_BO, "allowed")).status, 403)
  assert.equal((await setAnswer("noor", C_BO, null)).status, 403)
  assert.equal((await setAnswer("noor", C_BO, "refused")).status, 200)
  // Bo, whom the circle names, allows.
  assert.equal((await setAnswer("bo", C_BO, "allowed")).status, 200)
  assert.deepEqual((await (await readers("ada", C_BO)).json()).readers.map((r) => [r.agent_name, r.sees]), [["Iggy", true], ["Lark", true]])
  // An admin reads and answers without a seat; someone outside the circle reads nothing; an agent reader is not a member.
  assert.deepEqual((await (await readers("guillaume", C_BO)).json()).can, { refuse: true, allow: true })
  assert.equal((await readers("cy", C_BO)).status, 403)
  assert.equal((await readers("iggy", C_BO)).status, 403)
  // The shared token is not a person, and an answer is one of three values.
  assert.equal((await setAnswer("writer", C_BO, "refused")).status, 403)
  assert.equal((await setAnswer("bo", C_BO, "maybe")).status, 400)
  assert.equal((await readers("bo", "circle:test:none")).status, 404)
  assert.equal((await setAnswer("bo", "circle:test:none", "refused")).status, 404)
})

// ── 7. An agent reads the circles it sees through the person it serves ──────

const who = (name) => identity.identityFromToken(tokens[name])
const reads = async (name, options) => {
  const canRead = access.ceremonyReader(await who(name), options)
  const out = []
  for (const c of globalThis.__kinshipWheel.ceremonies) if (await canRead(c)) out.push(c.id)
  return out
}
const view = { agentView: true }

test("an agent with no grant reads nothing more than today", async () => {
  // Wren serves Ada with no grant.
  assert.deepEqual(await reads("wren"), [])
  assert.deepEqual(await reads("wren", view), [])
  assert.equal((await diaryRoute.GET(req("GET", "/api/ceremony/cer-ada/diary", tokens.wren), at("cer-ada"))).status, 403)
  assert.equal((await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-ada", tokens.wren), at("cer-ada"))).status, 403)
  // A person who is not an agent gains nothing from the view either.
  assert.deepEqual(await reads("cy", view), [])
  assert.deepEqual(await reads("noor", view), await reads("noor"))
})

test("an agent with a grant reads the circles in its scope, through the doors that only read", async () => {
  await setAnswer("bo", C_BO, "allowed")
  // Every circle Ada sits in, and never one she does not sit in.
  assert.deepEqual(await reads("iggy", view), ["cer-ada", "cer-bo"])
  // Only the circles Ada facilitates.
  assert.deepEqual(await reads("pip", view), ["cer-ada"])
  // The doors: the ceremony whole, its diary, the circle's ceremonies.
  const whole = await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-ada", tokens.iggy), at("cer-ada"))
  assert.equal(whole.status, 200)
  const body = await whole.json()
  assert.equal(body.ceremony.id, "cer-ada")
  assert.equal(body.me.member, false)
  assert.deepEqual([body.can.speak, body.can.witness, body.can.respond, body.can.diary, body.can.close], [false, false, false, false, false])
  const diary = await diaryRoute.GET(req("GET", "/api/ceremony/cer-ada/diary", tokens.iggy), at("cer-ada"))
  assert.equal(diary.status, 200)
  assert.equal((await diary.json()).entries[0].content, "what Ada wrote")
  const listed = await (await circleRoute.GET(req("GET", `/api/circles/${C_BO}`, tokens.iggy), at(C_BO))).json()
  assert.deepEqual(listed.ceremonies.map((c) => c.id), ["cer-bo"])
  assert.equal(listed.me, null)
  assert.equal((await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-else", tokens.iggy), at("cer-else"))).status, 403)
  // A caller that did not ask for the agent's view decides as before: what gates a write or a question to the memory is unchanged.
  assert.deepEqual(await reads("iggy"), [])
  assert.deepEqual(await reads("iggy", { agentView: true, seatOnly: true }), [])
})

test("a circle that refuses is not read, and the person's own seat is untouched", async () => {
  assert.deepEqual(await reads("iggy", view), ["cer-ada"])
  await setAnswer("ada", C_ADA, "refused")
  assert.deepEqual(await reads("iggy", view), [])
  assert.deepEqual(await reads("pip", view), [])
  assert.equal((await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-ada", tokens.iggy), at("cer-ada"))).status, 403)
  assert.deepEqual(await reads("ada"), ["cer-ada", "cer-bo"])
  // The person leaves a circle and takes the view with them.
  await setAnswer("ada", C_ADA, "allowed")
  globalThis.__kinshipWheel.edges = globalThis.__kinshipWheel.edges.filter((e) => !(e.from_id === ADA && e.to_id === C_ADA))
  assert.deepEqual(await reads("iggy", view), [])
})

test("a circle nobody has set follows the wheel's default", async () => {
  const { AGENT_READERS_WHEN_UNSET } = await import("@medicine-wheel/community-identity")
  assert.equal(AGENT_READERS_WHEN_UNSET, "facilitator", "this test states the default it was written against")
  // Unset: the agents of the facilitator the circle names read it; the agents of any other member wait.
  assert.equal(globalThis.__kinshipWheel.nodes.get(C_ADA).metadata.agent_readers, undefined)
  assert.equal(globalThis.__kinshipWheel.nodes.get(C_BO).metadata.agent_readers, undefined)
  assert.deepEqual(await reads("iggy", view), ["cer-ada"])
  // The factory's answer is the wheel's own reading of the same records.
  const seen = (await wheelStub.wheel().kinship.of(IGGY)).sees_circles.map((v) => v.circle_id)
  assert.deepEqual(seen, [C_ADA])
})

test("speaking still needs a seat: an agent that reads a circle through a person cannot speak, witness or write there", async () => {
  const speak = () => turnsRoute.POST(req("POST", "/api/ceremony/cer-ada/turns", tokens.iggy, { said: "Iggy would like to speak." }), at("cer-ada"))
  const refused = await speak()
  assert.equal(refused.status, 403)
  assert.equal((await refused.json()).error, "Only those seated in the circle may speak")
  const diary = await diaryRoute.POST(req("POST", "/api/ceremony/cer-ada/diary", tokens.iggy, { content: "Iggy's note." }), at("cer-ada"))
  assert.equal(diary.status, 403)
  assert.equal(globalThis.__kinshipWheel.beats.length, 0)
  assert.equal(globalThis.__kinshipWheel.diary.length, 1)
  // With its own seat it speaks.
  globalThis.__kinshipWheel.edges.push(membershipEdge(IGGY, C_ADA, "member", T0))
  const seated = await speak()
  assert.equal(seated.status, 201)
  assert.equal(globalThis.__kinshipWheel.beats[0].speaker, IGGY)
  assert.equal((await (await readers("ada", C_ADA)).json()).readers.find((r) => r.agent_id === IGGY).sits_in_circle, true)
})

// ── 8. What the independent review of 2026-11-25 found (RW1 to RW6) ─────────

const sitsIn = { kind: "see_circles", scope: "sits_in" }

test("RW1: who answers for an agent is said when it is defined, by the one defining it, and afterwards only by manage_people", async () => {
  // Bo gave rise to Lark and nobody answers for it. Lark sees every circle Ada sits in.
  assert.equal((await issue("bo", LARK)).status, 403)
  const himself = await say("bo", LARK, { responsibility_held_by: [{ person_id: BO, words: "I answer for Lark." }] })
  assert.equal(himself.status, 403)
  assert.match((await himself.json()).error, /answers for an agent/)
  assert.equal((await say("bo", LARK, { responsibility_held_by: [{ person_id: NOOR, words: "Noor answers for Lark." }] })).status, 403)
  assert.equal(kin(LARK, "holds-responsibility-for").length, 0)
  assert.equal((await issue("bo", LARK)).status, 403, "having given rise to an agent opens no token, by any path")
  // A person who already answers for an agent cannot name a second one either.
  assert.equal((await say("ada", IGGY, { responsibility_held_by: [{ person_id: NOOR, words: "Noor answers for Iggy too." }] })).status, 403)
  assert.equal(kin(IGGY, "holds-responsibility-for").length, 1)
  // When an agent is defined, the one defining it says that they themselves answer for it, and names nobody else.
  const other = await define("ada", { agent: { name: "Nib" }, comes_from: [{ person_id: ADA, words: "I made Nib." }], responsibility_held_by: [{ person_id: BO, words: "Bo answers for Nib." }] })
  assert.equal(other.status, 403)
  const byAdmin = await define("guillaume", { agent: { name: "Nib" }, comes_from: [{ person_id: GUILLAUME, words: "I made Nib." }], responsibility_held_by: [{ person_id: BO, words: "Bo answers for Nib." }] })
  assert.equal(byAdmin.status, 403, "an admin names another person afterwards, through the relations door")
  assert.deepEqual([...globalThis.__kinshipWheel.nodes.values()].filter((n) => n.name === "Nib"), [])
  assert.equal((await define("ada", { agent: { name: "Nib" }, comes_from: [{ person_id: ADA, words: "I made Nib." }], responsibility_held_by: [{ person_id: ADA, words: "I answer for Nib." }] })).status, 201)
  // Afterwards it is said by whoever manages people, in their own name. Then the person named holds the token.
  const admin = await say("guillaume", LARK, { responsibility_held_by: [{ person_id: BO, words: "Bo agreed to answer for Lark." }] })
  assert.equal(admin.status, 200)
  assert.equal(kin(LARK, "holds-responsibility-for")[0].context.stated_by, GUILLAUME)
  assert.equal((await issue("bo", LARK)).status, 201)
})

test("RW2: an agent sees a circle through a person only while that person is active", async () => {
  const ceremony = () => ceremonyRoute.GET(req("GET", "/api/ceremony/cer-ada", tokens.iggy), at("cer-ada"))
  const diary = () => diaryRoute.GET(req("GET", "/api/ceremony/cer-ada/diary", tokens.iggy), at("cer-ada"))
  assert.equal((await ceremony()).status, 200)
  assert.equal((await diary()).status, 200)
  try {
    // An admin deactivates Ada. Her own token resolves to nobody, and the view of her agents ends with it.
    const off = await personRoute.PATCH(req("PATCH", `/api/identity/people/${ADA}`, tokens.guillaume, { status: "deactivated" }), at(ADA))
    assert.equal(off.status, 200)
    const answered = await off.json()
    assert.equal(answered.person.status, "deactivated")
    assert.equal(await identity.identityFromToken(tokens.ada), null)
    assert.equal((await ceremony()).status, 403)
    assert.equal((await diary()).status, 403)
    assert.deepEqual(await reads("iggy", view), [])
    assert.deepEqual(await reads("pip", view), [])
    // The agent's token is not revoked for it.
    assert.equal((await identity.identityFromToken(tokens.iggy)).person.id, IGGY)
    // The answer and the audit record name the agents she answers for, so the admin sees what is left to decide.
    assert.deepEqual(answered.answers_for_agents, [{ id: IGGY, name: "Iggy" }, { id: KEEPER, name: "Keeper" }, { id: PIP, name: "Pip" }])
    const record = (await identity.auditLog().query({ action: "person.deactivated", entity_id: ADA })).records[0]
    assert.deepEqual(record.metadata.answers_for_agents.map((a) => a.id), [IGGY, KEEPER, PIP])
    // What the agent and the circle are told says the same.
    const me = await (await meRoute.GET(req("GET", "/api/identity/me", tokens.iggy))).json()
    assert.deepEqual(me.relations.sees_circles, [])
    assert.equal(me.relations.serves[0].person_name, "Ada")
    const listed = await (await readers("noor", C_ADA)).json()
    assert.deepEqual(listed.readers.map((r) => [r.agent_name, r.sees, r.through_person_active]), [["Iggy", false, false], ["Lark", false, false], ["Pip", false, false]])
    assert.equal(listed.circle.facilitator_active, false, "the circle's own facilitator is the one deactivated")
    // The admin's page of that person keeps the list.
    const detail = await (await personRoute.GET(req("GET", `/api/identity/people/${ADA}`, tokens.guillaume), at(ADA))).json()
    assert.deepEqual(detail.answers_for_agents.map((a) => a.name), ["Iggy", "Keeper", "Pip"])
    // Reactivated, the view returns.
    const on = await personRoute.PATCH(req("PATCH", `/api/identity/people/${ADA}`, tokens.guillaume, { status: "active" }), at(ADA))
    assert.equal(on.status, 200)
    assert.equal("answers_for_agents" in (await on.json()), false)
    assert.equal((await ceremony()).status, 200)
    assert.deepEqual(await reads("iggy", view), ["cer-ada"])
    const back = await (await readers("noor", C_ADA)).json()
    assert.deepEqual(back.readers.map((r) => [r.sees, r.through_person_active]), [[true, true], [true, true], [true, true]])
    assert.equal(back.circle.facilitator_active, true)
  } finally {
    // Deactivating revoked Ada's own tokens: the later tests sign her in again.
    tokens.ada = (await credentialStore.issue(ADA, "test")).token
  }
})

test("RW3: without manage_people a token is generated only for a participant agent that holds no personal grant", async () => {
  const pip = () => globalThis.__kinshipWheel.nodes.get(PIP)
  for (const role of ["firekeeper", "ceremony_facilitator", "story_keeper", "emerging_guide", "integration_ai", "companion_ai", "admin"]) {
    pip().metadata = { ...pip().metadata, role }
    const res = await issue("ada", PIP)
    assert.equal(res.status, 403, role)
    assert.match((await res.json()).error, /role Participant and no permission of its own/, role)
    assert.equal((await issue("guillaume", PIP)).status, 201, role)
  }
  // A participant that was given a permission of its own, known to the catalog or not.
  for (const grants of [["tide_peek"], ["ask_memory", "define_agents"], ["not_in_the_catalog"]]) {
    pip().metadata = { ...pip().metadata, role: "participant", grants }
    assert.equal((await issue("ada", PIP)).status, 403, grants.join())
    const row = (await (await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.ada))).json()).agents.find((a) => a.id === PIP)
    assert.deepEqual([row.can.generate, row.token_by_admin], [false, { reason: "grant" }], grants.join())
    assert.equal((await issue("guillaume", PIP)).status, 201, grants.join())
  }
  // A participant with none: the person who answers for it generates its token. Listing and revoking stay with her whatever the role.
  pip().metadata = { ...pip().metadata, role: "participant", grants: [] }
  assert.equal((await issue("ada", PIP)).status, 201)
  pip().metadata = { ...pip().metadata, role: "firekeeper" }
  const listed = await tokensRoute.GET(req("GET", `/api/identity/agents/${PIP}/tokens`, tokens.ada), at(PIP))
  assert.equal(listed.status, 200)
  const live = (await listed.json()).tokens.find((t) => !t.revoked_at)
  assert.equal((await tokensRoute.DELETE(req("DELETE", `/api/identity/agents/${PIP}/tokens?id=${live.id}`, tokens.ada), at(PIP))).status, 200)
})

test("RW4: without manage_people a person states only relations that name themselves, and replaces no statement another person made", async () => {
  // Ada says, about herself, that Wren sees her circles.
  assert.equal((await say("ada", WREN, { serves: [{ person_id: ADA, words: "Wren sees my circles.", grants: [sitsIn] }] })).status, 200)
  const adas = () => kin(WREN, "SERVES").find((e) => e.to_id === ADA)
  // Bo answers for Wren, so he may say a relation of it. He cannot speak about Ada.
  const overAda = await say("bo", WREN, { serves: [{ person_id: ADA, words: "Wren serves Ada, says Bo." }] })
  assert.equal(overAda.status, 403)
  assert.match((await overAda.json()).error, /relations that name you/)
  assert.deepEqual([adas().description, adas().context.stated_by, adas().context.grants], ["Wren sees my circles.", ADA, [sitsIn]])
  assert.equal((await say("bo", WREN, { comes_from: [{ person_id: ADA, words: "Wren comes from Ada, says Bo." }] })).status, 403)
  assert.equal(kin(WREN, "BORN_FROM")[0].context.stated_by, ADA)
  assert.equal((await say("ada", WREN, { serves: [{ person_id: BO, words: "Wren also drafts for Bo." }] })).status, 403)
  // One refused relation refuses the whole statement.
  assert.equal((await say("bo", WREN, { serves: [{ person_id: BO, words: "Wren serves me." }, { person_id: NOOR, words: "And Noor." }] })).status, 403)
  assert.equal(kin(WREN, "SERVES").length, 1)
  // About himself he speaks.
  assert.equal((await say("bo", WREN, { serves: [{ person_id: BO, words: "Wren serves me too.", grants: [{ kind: "see_circles", scope: "facilitated" }] }] })).status, 200)
  // An admin records Ada's relation in the admin's words. Ada does not replace what another person said.
  assert.equal((await say("guillaume", WREN, { serves: [{ person_id: ADA, words: "Recorded for Ada by Guillaume." }] })).status, 200)
  const again = await say("ada", WREN, { serves: [{ person_id: ADA, words: "Mine again.", grants: [sitsIn] }] })
  assert.equal(again.status, 403)
  assert.match((await again.json()).error, /said by Guillaume/)
  assert.deepEqual([adas().description, adas().context.stated_by], ["Recorded for Ada by Guillaume.", GUILLAUME])
  // The same when an agent is defined: its origin and whom it serves name the one defining it.
  const origin = [{ person_id: ADA, words: "I made Nib." }]
  assert.equal((await define("ada", { agent: { name: "Nib" }, comes_from: [...origin, { person_id: BO, words: "Bo made it with me." }] })).status, 403)
  assert.equal((await define("ada", { agent: { name: "Nib" }, comes_from: origin, serves: [{ person_id: BO, words: "Nib serves Bo." }] })).status, 403)
  assert.deepEqual([...globalThis.__kinshipWheel.nodes.values()].filter((n) => n.name === "Nib"), [])
  // Whoever manages people records a relation about another person, in their own name.
  const admin = await define("guillaume", { agent: { name: "Nib" }, comes_from: [{ person_id: GUILLAUME, words: "I made Nib." }, { person_id: ADA, words: "Ada made it with me." }], serves: [{ person_id: BO, words: "Nib serves Bo." }] })
  assert.equal(admin.status, 201)
  assert.deepEqual(edgesOf((await admin.json()).agent.id).map((e) => e.context.stated_by), [GUILLAUME, GUILLAUME, GUILLAUME])
})

test("RW5: a circle's answer to agents is sent only to the callers its agent-readers door admits", async () => {
  await setAnswer("ada", C_ADA, "refused")
  await setAnswer("bo", C_BO, "allowed")
  const one = async (who, id) => (await (await circleRoute.GET(req("GET", `/api/circles/${id}`, who === "writer" ? WRITER : who === "reader" ? READER : tokens[who]), at(id))).json()).circle
  // Cy sits in no circle, and Iggy reads Bo's circle through Ada without a seat in it.
  assert.equal("agent_readers" in (await one("cy", C_ADA)), false)
  assert.equal("agent_readers" in (await one("iggy", C_BO)), false)
  assert.equal("agent_readers" in (await one("reader", C_ADA)), false)
  assert.equal((await one("cy", C_ADA)).name, "Ada's circle", "the rest of the circle is read as before")
  // Its members, the facilitator it names and an admin read it, as on the agent-readers door.
  assert.equal((await one("noor", C_ADA)).agent_readers.answer, "refused")
  assert.equal((await one("ada", C_ADA)).agent_readers.set_by, ADA)
  assert.equal((await one("guillaume", C_ADA)).agent_readers.answer, "refused")
  // The list of circles, and the circle a ceremony carries.
  const list = async (who) => Object.fromEntries((await (await circlesRoute.GET(req("GET", "/api/circles", tokens[who]))).json()).circles.map((c) => [c.id, c.agent_readers?.answer ?? null]))
  assert.deepEqual(await list("cy"), { [C_ADA]: null, [C_BO]: null, [C_ELSE]: null })
  assert.deepEqual(await list("iggy"), { [C_ADA]: null, [C_BO]: null, [C_ELSE]: null })
  assert.deepEqual(await list("noor"), { [C_ADA]: "refused", [C_BO]: "allowed", [C_ELSE]: null })
  const inCeremony = async (who) => (await (await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-bo", tokens[who]), at("cer-bo"))).json()).circle
  assert.equal((await inCeremony("iggy")).name, "Bo's circle")
  assert.equal("agent_readers" in (await inCeremony("iggy")), false)
  assert.equal((await inCeremony("ada")).agent_readers.answer, "allowed")
})

test("RW6: an agent that reads a ceremony through a person is not told it may ask the circle's memory", async () => {
  const give = (id, grants) => { const n = globalThis.__kinshipWheel.nodes.get(id); n.metadata = { ...n.metadata, grants } }
  give(IGGY, ["ask_memory"])
  give(NOOR, ["ask_memory"])
  const can = async (who) => (await (await ceremonyRoute.GET(req("GET", "/api/ceremony/cer-ada", tokens[who]), at("cer-ada"))).json()).can
  assert.equal((await can("iggy")).ask, false)
  // A seat with the permission is told it may, as before, and so is the agent once it holds its own seat.
  assert.equal((await can("noor")).ask, true)
  assert.equal((await can("ada")).ask, false, "Ada holds a seat and not the permission")
  globalThis.__kinshipWheel.edges.push(membershipEdge(IGGY, C_ADA, "member", T0))
  assert.equal((await can("iggy")).ask, true)
})

const FULL = { kind: "session_full", scope: "all" }
const START = { kind: "start_sessions", scope: "all" }
const WITNESS = { kind: "session_witness", scope: "all" }
const withReach = (who, grants) => ({ agent: { name: "Nib" }, comes_from: [{ person_id: who, words: "I made Nib." }], serves: [{ person_id: who, words: "Nib works with me.", grants }] })
/** `holder` is given a reach on `target`'s sessions, as the target said it. */
const trust = (holder, target, kind) => globalThis.__kinshipWheel.edges.push({ from_id: holder, to_id: target, relationship_type: "reaches-sessions-of", kinship_type: "reaches-sessions-of", strength: 1, ceremony_honored: false, obligations: [], context: { stated_by: target, said_by: target, words: "Given in a test.", state: "active", grants: [{ kind, scope: "account:ada-fixture@gaia" }] }, created_at: "2026-12-30T12:00:00.000Z" })
const takeAccounts = (id) => { const node = globalThis.__kinshipWheel.nodes.get(id); const { local_accounts: _, ...metadata } = node.metadata; globalThis.__kinshipWheel.nodes.set(id, { ...node, metadata }) }

test("a person with an account of their own gives full reach", async () => {
  assert.equal((await define("ada", withReach(ADA, [FULL]))).status, 201)
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy steers for me.", grants: [FULL] }] })).status, 200)
})

test("a person who steers no session cannot give full reach at either door, and may give witness", async () => {
  takeAccounts(ADA)
  const before = globalThis.__kinshipWheel.nodes.size
  const defined = await define("ada", withReach(ADA, [FULL]))
  assert.equal(defined.status, 409)
  assert.match((await defined.json()).error, /steer no session/)
  assert.equal((await define("ada", withReach(ADA, [WITNESS, START]))).status, 409)
  assert.equal(globalThis.__kinshipWheel.nodes.size, before)
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy steers for me.", grants: [FULL] }] })).status, 409)
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy reads for me.", grants: [WITNESS] }] })).status, 200)
})

test("being given witness is not steering, being given full trust is", async () => {
  takeAccounts(ADA)
  trust(ADA, GUILLAUME, "session_witness")
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy steers for me.", grants: [FULL] }] })).status, 409)
  trust(ADA, BO, "session_full")
  assert.equal((await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy steers for me.", grants: [FULL] }] })).status, 200)
})

test("an agent given more before says that it only reads and starts none, to its person and to itself", async () => {
  await say("ada", IGGY, { serves: [{ person_id: ADA, words: "Iggy steers for me.", grants: [FULL, START] }] })
  const mine = async () => (await (await agentsRoute.GET(req("GET", "/api/identity/agents", tokens.ada))).json())
  const now = await mine()
  assert.equal(now.can.steer, true)
  assert.deepEqual(now.agents.find((a) => a.id === IGGY).served_by.sessions, { start: true, reach: "session_full" })
  takeAccounts(ADA)
  const then = await mine()
  assert.equal(then.can.steer, false)
  assert.deepEqual(then.agents.find((a) => a.id === IGGY).served_by.sessions, { start: true, reach: "session_full", only_reads: true, starts_none: true })
  const itself = await (await meRoute.GET(req("GET", "/api/identity/me", tokens.iggy))).json()
  assert.equal(itself.relations.serves.find((r) => r.person_id === ADA).sessions.starts_none, true)
})
