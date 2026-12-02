/**
 * M6 part 4 as a test, row by row (jgwill/Miadi#1165, B3): the table "Guillaume's configuration,
 * resolved" of rispecs/community/10-trust-between-accounts.spec.md, the account lookup's four
 * answers, and a deactivated holder. lib/session-capability.ts reads the nodes it is given, so
 * the wheel here is a list. @medicine-wheel/community-identity is the real one: a node becomes
 * a person exactly as the people directory makes it.
 *
 * The relation rows are answered by a fixture in the function's relation slot. No relation
 * store exists yet (B5), so the same rows with the slot empty answer none, which is what the
 * cockpit does today.
 *
 *   node --experimental-transform-types --test tests/session-capability.test.mjs
 */

import { before, test } from "node:test"
import { personByLocalAccount } from "@medicine-wheel/community-identity"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const GUILLAUME = "node:human:1789710464906:v02y5m"
const MIA = "node:human:1789710466321:95nnhl"
const AVA = "node:human:1789786084482:np9i46"
const JERRY = "node:human:1793984994409:gwdamn"
const GONE = "node:agent:1791389895933:lpampx"
const TWIN = "node:human:1790000000000:twin00"

const at = (address) => {
  const [user, host] = address.split("@")
  return { host, user }
}
const person = (id, name, accounts, status = "active") => ({
  id,
  type: id.split(":")[1],
  name,
  metadata: { kind: "person", role: "participant", status, local_accounts: accounts.map(at) },
})

/** The wheel as M6 read it on 2026-12-02, with three more seats for the answers that name nobody. */
const NODES = [
  person(GUILLAUME, "Guillaume", ["guillaume@gaia", "jgi@gaia"]),
  person(MIA, "Mia", ["mia@gaia"]),
  person(AVA, "Ava", ["ava@gaia"]),
  person(JERRY, "Jerry", []),
  person(GONE, "Handoff probe", ["probe@gaia"], "deactivated"),
  // Two seats that both list one account: the wheel names neither.
  person(TWIN, "Twin", ["shared@gaia"]),
  person(JERRY + "x", "Other twin", ["shared@gaia"]),
]

/** Guillaume's configuration of 2026-12-01 as M6 part 3 writes it: holder to target, one grant, scope all. */
const RECORDS = [
  { holder: AVA, target: MIA, kind: "session_witness" },
  { holder: AVA, target: GUILLAUME, kind: "session_witness" },
  { holder: GUILLAUME, target: MIA, kind: "session_full" },
  { holder: MIA, target: GUILLAUME, kind: "session_full" },
]
const relation = (viewerId, owner) => RECORDS.find((r) => r.holder === viewerId && r.target === owner.id)?.kind ?? null

let cap
before(async () => {
  cap = await importRoute("lib/session-capability.ts")
})

const session = (address) => ({ account: at(address), session_name: "work" })
const resolve = (viewer, address, slots = { relation }) => cap.sessionCapability(viewer, session(address), { nodes: NODES, ...slots })

test("the fixture wheel reads as people who hold the accounts M6 names", () => {
  const holder = personByLocalAccount(NODES, at("jgi@gaia"))
  assert.equal(holder.found, "person")
  assert.equal(holder.person.id, GUILLAUME)
})

// viewer, the account the session runs in, the step that answers, the capability, the source.
const TABLE = [
  ["Ava", AVA, "ava@gaia", 3, "own", "seat"],
  ["Ava", AVA, "mia@gaia", 4, "session_witness", "relation"],
  ["Ava", AVA, "guillaume@gaia", 4, "session_witness", "relation"],
  ["Ava", AVA, "jgi@gaia", 4, "session_witness", "relation"],
  ["Guillaume", GUILLAUME, "mia@gaia", 4, "session_full", "relation"],
  ["Mia", MIA, "guillaume@gaia", 4, "session_full", "relation"],
  ["Mia", MIA, "jgi@gaia", 4, "session_full", "relation"],
  ["Guillaume", GUILLAUME, "ava@gaia", 6, null, null],
  ["Mia", MIA, "ava@gaia", 6, null, null],
  ["Jerry", JERRY, "ava@gaia", 6, null, null],
  ["Jerry", JERRY, "mia@gaia", 6, null, null],
  ["Jerry", JERRY, "guillaume@gaia", 6, null, null],
  ["Jerry", JERRY, "jgi@gaia", 6, null, null],
]

for (const [name, viewer, address, step, capability, source] of TABLE) {
  test(`M6 part 4: ${name}, a session in ${address}: step ${step}, ${capability ?? "none"}`, () => {
    const answer = resolve(viewer, address)
    assert.equal(answer.step, step)
    assert.equal(answer.capability, capability)
    assert.equal(answer.source, source)
  })
}

test("step 3: a person with several accounts holds each of them as their own seat", () => {
  for (const address of ["guillaume@gaia", "jgi@gaia"]) {
    assert.deepEqual(
      { ...resolve(GUILLAUME, address), why: undefined },
      { capability: "own", source: "seat", step: 3, why: undefined, owner_id: GUILLAUME },
    )
  }
  assert.equal(resolve(MIA, "mia@gaia").capability, "own")
})

test("with no relation source, as the cockpit runs today, only the own seat answers", () => {
  for (const [, viewer, address, step] of TABLE) {
    const answer = resolve(viewer, address, {})
    if (step === 3) assert.equal(answer.capability, "own")
    else assert.deepEqual([answer.capability, answer.source, answer.step], [null, null, 6], `${viewer} on ${address}`)
  }
})

test("step 1: a session that names no account resolves to nobody, its own account's person included", () => {
  for (const viewer of [MIA, GUILLAUME, AVA, null]) {
    for (const account of [undefined, null]) {
      const answer = cap.sessionCapability(viewer, { account, session_name: "work" }, { nodes: NODES, relation })
      assert.deepEqual([answer.capability, answer.step], [null, 1])
    }
  }
})

test("step 2, none: an account no person holds gives nothing to anyone", () => {
  assert.equal(personByLocalAccount(NODES, at("tushell@gaia")).found, "none")
  for (const viewer of [MIA, GUILLAUME, AVA, JERRY]) assert.deepEqual([resolve(viewer, "tushell@gaia").capability, resolve(viewer, "tushell@gaia").step], [null, 2])
})

test("step 2, several: an account two persons list is nobody's, and neither of them sees it", () => {
  const holder = personByLocalAccount(NODES, at("shared@gaia"))
  assert.equal(holder.found, "several")
  assert.deepEqual(holder.person_ids, [TWIN, JERRY + "x"])
  for (const viewer of [TWIN, JERRY + "x", MIA]) assert.deepEqual([resolve(viewer, "shared@gaia").capability, resolve(viewer, "shared@gaia").step], [null, 2])
})

test("step 2, not_an_account: a host or a user that is not a name gives nothing", () => {
  for (const account of [{ host: "", user: "mia" }, { host: "gaia" }, { host: "gaia", user: 7 }, {}]) {
    assert.equal(personByLocalAccount(NODES, account).found, "not_an_account")
    const answer = cap.sessionCapability(MIA, { account }, { nodes: NODES, relation })
    assert.deepEqual([answer.capability, answer.step], [null, 2])
  }
})

test("step 2, a deactivated holder: the account is found and owns nothing, for its holder and for a related viewer", () => {
  const holder = personByLocalAccount(NODES, at("probe@gaia"))
  assert.equal(holder.found, "person")
  assert.equal(holder.person.status, "deactivated")
  const reachesEveryone = () => "session_full"
  for (const viewer of [GONE, MIA]) {
    const answer = resolve(viewer, "probe@gaia", { relation: reachesEveryone })
    assert.deepEqual([answer.capability, answer.source, answer.step], [null, null, 2])
  }
})

test("the account is compared as stored: a full host name is another host, and case in the host is not", () => {
  assert.equal(resolve(MIA, "mia@gaia.tail3b11eb.ts.net").step, 2)
  assert.equal(cap.sessionCapability(MIA, { account: { host: "GAIA", user: " mia " } }, { nodes: NODES }).capability, "own")
})

test("a request with no person owns no account and is asked for no relation", () => {
  let asked = 0
  const answer = cap.sessionCapability(null, session("mia@gaia"), { nodes: NODES, relation: () => (asked++, "session_full") })
  assert.deepEqual([answer.capability, answer.step, asked], [null, 6, 0])
})

test("the slots answer in M6's order: a grant on the session, then the relation, then the ceremony seat", () => {
  const all = { sessionGrant: () => "session_full", relation: () => "session_witness", ceremonySeat: () => "session_witness" }
  assert.deepEqual([resolve(AVA, "mia@gaia", all).capability, resolve(AVA, "mia@gaia", all).source], ["session_full", "session grant"])
  const two = { relation: all.relation, ceremonySeat: all.ceremonySeat }
  assert.deepEqual([resolve(AVA, "mia@gaia", two).source, resolve(AVA, "mia@gaia", two).step], ["relation", 4])
  const one = { ceremonySeat: all.ceremonySeat }
  assert.deepEqual([resolve(JERRY, "mia@gaia", one).capability, resolve(JERRY, "mia@gaia", one).source, resolve(JERRY, "mia@gaia", one).step], ["session_witness", "ceremony seat", 5])
  // The own seat is never asked of a slot.
  assert.equal(resolve(MIA, "mia@gaia", { relation: () => "session_witness" }).capability, "own")
})

test("one listing looks an account up once, however many panes it holds", () => {
  let reads = 0
  const counted = { [Symbol.iterator]: () => (reads++, NODES[Symbol.iterator]()) }
  const of = cap.sessionCapabilityResolver(GUILLAUME, { nodes: counted })
  for (let i = 0; i < 40; i++) assert.equal(of(session(i % 2 ? "jgi@gaia" : "guillaume@gaia")).capability, "own")
  assert.equal(reads, 1)
})
