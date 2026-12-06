/**
 * An agent of a person: session reach and session start, inherited by the person's choice
 * (jgwill/Miadi#1203, rispecs/iggy-agent-session-access/SPEC.md D1 to D7).
 *
 * The persons and relations are those the chronicle wheel held on 2026-12-06: Guillaume holds
 * guillaume@gaia and jgi@gaia and full trust toward Mia, whose account is the factory's; Ava
 * witnesses Guillaume and Mia; Iggy is Guillaume's agent and holds no account. What Iggy inherits
 * is what Guillaume chose on the service relation (`start_sessions`, a reach), read by the wheel's
 * `agentSessionGrants`. A person who serves nobody, and an agent with no recorded choice, resolve
 * exactly as before: to nothing.
 *
 *   node --experimental-transform-types --test tests/agent-session-inheritance.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const GUILLAUME = "node:human:1789710464906:v02y5m"
const MIA = "node:human:1789710466321:95nnhl"
const AVA = "node:human:1789786084482:np9i46"
const IGGY = "node:agent:1795577684933:rl99h5"
const STRANGER = "node:human:1790000000000:strngr"
const NEW_AGENT = "node:agent:1796554157353:jyorgi"

const at = (address) => {
  const [user, host] = address.split("@")
  return { host, user }
}
const seat = (id, name, accounts, { type = "human", status = "active" } = {}) => ({ id, type, name, metadata: { kind: "person", role: "admin", status, local_accounts: accounts.map(at) } })
const NODES = [
  seat(GUILLAUME, "Guillaume", ["guillaume@gaia", "jgi@gaia"]),
  seat(MIA, "Mia", ["mia@gaia"]),
  seat(AVA, "Ava", ["ava@gaia"]),
  seat(IGGY, "Iggy", [], { type: "agent" }),
  seat(STRANGER, "Stranger", []),
  seat(NEW_AGENT, "A new agent", [], { type: "agent" }),
]
const FACTORY = at("mia@gaia")

/** A viewer's relations over all of a person's sessions, as lib/session-reach.ts relationsFrom answers them. */
const relations = (wide = {}) => ({
  owners: () => Object.keys(wide),
  grantFor: (ownerId) => (wide[ownerId] ? { kind: wide[ownerId], scope: "all" } : null),
  scoped: () => false,
})
const RECORDS = {
  [GUILLAUME]: relations({ [MIA]: "session_full" }),
  [MIA]: relations({ [GUILLAUME]: "session_full" }),
  [AVA]: relations({ [MIA]: "session_witness", [GUILLAUME]: "session_witness" }),
}
/** Iggy as Guillaume posed her: start granted, reach session_full (SPEC phase 4). */
const POSED = [{ person_id: GUILLAUME, start: true, reach: "session_full", relations: RECORDS[GUILLAUME] }]

const reader = (rows = {}) => ({
  reach: (account) => (`${account.user}@${account.host}` in rows ? { reachable: true } : { reachable: false, reason: "no door in this fixture" }),
  read: async (account) => ({ reachable: true, rows: rows[`${account.user}@${account.host}`] }),
})
const row = (address, session, pane) => ({ account: at(address), session_name: session, pane_id: pane, pane_active: true })
const ROWS = {
  "guillaume@gaia": [row("guillaume@gaia", "notes", "%0")],
  "jgi@gaia": [row("jgi@gaia", "build", "%0")],
  "ava@gaia": [row("ava@gaia", "diary", "%0")],
}
const OWN = [row("mia@gaia", "episode-587-mia-companion", "%3"), row("mia@gaia", "t8-feature-ship-2612061336", "%7")]

let gate, accounts, reach
before(async () => {
  gate = await importRoute("lib/session-gate.ts")
  accounts = await importRoute("lib/cockpit-accounts.ts")
  reach = await importRoute("lib/session-reach.ts")
})

const sourcesFor = (who, served) => {
  const node = NODES.find((n) => n.id === who)
  const viewer = node ? { id: node.id, local_accounts: node.metadata.local_accounts } : null
  return {
    viewer,
    nodes: async () => NODES,
    ...(viewer ? { relations: async () => RECORDS[who] ?? null, served: async () => served ?? [] } : {}),
    factory: FACTORY,
    reader: reader(ROWS),
  }
}
const deps = (who, served) => {
  const node = NODES.find((n) => n.id === who)
  const identity = node ? { person: { id: node.id, name: node.name, role: "admin", local_accounts: node.metadata.local_accounts } } : null
  return { identity: async () => identity, sources: () => sourcesFor(who, served) }
}
const request = new Request("https://miadi.example.test/api/tide/steer", { method: "POST" })
const ask = (who, served, target, act) => gate.sessionGate(request, target, act, deps(who, served))
const startAs = (who, served, target = {}) => gate.startGate(request, target, deps(who, served))
const brief = (g) => (g.ok ? { ok: true, capability: g.capability, granted: g.granted } : { ok: false, status: g.response.status })
const listed = async (who, served) => {
  const { rows } = await accounts.mergedListing(OWN, "terminals", sourcesFor(who, served))
  return rows.map((r) => `${r.account.user}@${r.account.host}/${r.session_name} ${r.reach?.capability} ${r.reach?.source}`)
}

test("the listing: Iggy sees Guillaume's own sessions and the sessions his trust reaches (Mia's, the factory's), never Ava's", async () => {
  assert.deepEqual(await listed(IGGY, POSED), [
    "mia@gaia/episode-587-mia-companion session_full agent of",
    "mia@gaia/t8-feature-ship-2612061336 session_full agent of",
    "guillaume@gaia/notes session_full agent of",
    "jgi@gaia/build session_full agent of",
  ])
})

test("the gate: a pane read and a steering write pass on the companion session, and are granted by the agent relation alone", async () => {
  assert.deepEqual(brief(await ask(IGGY, POSED, { pane: "%3" }, "read")), { ok: true, capability: "session_full", granted: true })
  assert.deepEqual(brief(await ask(IGGY, POSED, { pane: "%3" }, "write")), { ok: true, capability: "session_full", granted: true })
  assert.deepEqual(brief(await ask(IGGY, POSED, { account: "guillaume@gaia", pane: "%0" }, "write")), { ok: true, capability: "session_full", granted: true })
  assert.deepEqual(brief(await ask(IGGY, POSED, { account: "ava@gaia", pane: "%0" }, "read")), { ok: false, status: 404 })
})

test("a witness reach reads and never writes, and never more than the person holds", async () => {
  const witness = [{ ...POSED[0], reach: "session_witness" }]
  assert.deepEqual(brief(await ask(IGGY, witness, { pane: "%3" }, "read")), { ok: true, capability: "session_witness", granted: true })
  assert.deepEqual(brief(await ask(IGGY, witness, { pane: "%3" }, "write")), { ok: false, status: 403 })
  // Ava holds witness on Mia: an agent of Ava with full reach holds witness there, not full.
  const avasAgent = [{ person_id: AVA, start: false, reach: "session_full", relations: RECORDS[AVA] }]
  assert.deepEqual(brief(await ask(IGGY, avasAgent, { pane: "%3" }, "write")), { ok: false, status: 403 })
})

test("start: on a team in the factory's account and in Guillaume's own account, judged apart from reach", async () => {
  assert.equal((await startAs(IGGY, POSED)).ok, true)
  assert.equal((await startAs(IGGY, POSED, { account: "guillaume@gaia" })).ok, true)
  // Start granted, reach none: she starts where Guillaume may, and sees nothing.
  const startOnly = [{ ...POSED[0], reach: null }]
  assert.equal((await startAs(IGGY, startOnly)).ok, true)
  assert.deepEqual(await listed(IGGY, startOnly), [])
  // Reach without start: she sees and steers, and starts nothing.
  const reachOnly = [{ ...POSED[0], start: false }]
  const refused = await startAs(IGGY, reachOnly)
  assert.equal(refused.ok, false)
  assert.equal(refused.response.status, 403)
  // Nowhere Guillaume may not start.
  assert.equal((await startAs(IGGY, POSED, { account: "ava@gaia" })).response.status, 404)
})

test("default none: an agent with no recorded choice, and a person with no relation, resolve to nothing", async () => {
  assert.deepEqual(await listed(NEW_AGENT, []), [])
  assert.deepEqual(brief(await ask(NEW_AGENT, [], { pane: "%3" }, "read")), { ok: false, status: 404 })
  assert.equal((await startAs(NEW_AGENT, [])).response.status, 404)
  assert.deepEqual(await listed(STRANGER, []), [])
  assert.deepEqual(brief(await ask(STRANGER, [], { pane: "%3" }, "read")), { ok: false, status: 404 })
  assert.equal((await startAs(STRANGER, [])).response.status, 404)
})

test("nothing weakens for the persons: Guillaume, Mia and Ava resolve as before, and Ava's witness starts nothing", async () => {
  assert.deepEqual(brief(await ask(GUILLAUME, [], { pane: "%3" }, "write")), { ok: true, capability: "session_full", granted: true })
  assert.deepEqual(brief(await ask(MIA, [], { pane: "%3" }, "write")), { ok: true, capability: "own", granted: false })
  assert.deepEqual(brief(await ask(AVA, [], { pane: "%3" }, "write")), { ok: false, status: 403 })
  assert.equal((await startAs(AVA, [])).response.status, 403)
  assert.equal((await startAs(GUILLAUME, [])).ok, true)
})

test("a deactivated person passes nothing to their agent", async () => {
  const saved = NODES[0].metadata.status
  NODES[0].metadata.status = "deactivated"
  try {
    assert.deepEqual(await listed(IGGY, POSED), [])
    assert.equal((await startAs(IGGY, POSED)).response.status, 404)
  } finally {
    NODES[0].metadata.status = saved
  }
})

test("servedFrom reads only the person's own choice on the service relation", () => {
  const serves = (grants, stated_by = GUILLAUME) => ({ from_id: IGGY, to_id: GUILLAUME, relationship_type: "SERVES", kinship_type: "SERVES", strength: 1, ceremony_honored: false, obligations: [], created_at: "2026-12-06T00:00:00.000Z", context: { stated_by, grants } })
  const trust = { from_id: GUILLAUME, to_id: MIA, relationship_type: "reaches-sessions-of", kinship_type: "reaches-sessions-of", strength: 1, ceremony_honored: false, obligations: [], created_at: "2026-12-03T00:00:00.000Z", context: { state: "active", stated_by: GUILLAUME, grants: [{ kind: "session_full", scope: "all" }] } }
  // What the wheel held for Iggy before this job: she sees Guillaume's circles, and nothing of his sessions.
  assert.deepEqual(reach.servedFrom([serves([{ kind: "see_circles", scope: "sits_in" }]), trust], IGGY), [])
  // Said by someone other than Guillaume: not read.
  assert.deepEqual(reach.servedFrom([serves([{ kind: "start_sessions", scope: "all" }, { kind: "session_full", scope: "all" }], MIA), trust], IGGY), [])
  const posed = reach.servedFrom([serves([{ kind: "see_circles", scope: "sits_in" }, { kind: "start_sessions", scope: "all" }, { kind: "session_full", scope: "all" }]), trust], IGGY)
  assert.equal(posed.length, 1)
  assert.deepEqual({ person_id: posed[0].person_id, start: posed[0].start, reach: posed[0].reach }, { person_id: GUILLAUME, start: true, reach: "session_full" })
  assert.deepEqual(posed[0].relations.owners(), [MIA])
  assert.equal(posed[0].relations.grantFor(MIA).kind, "session_full")
})
