/**
 * The Miadi door for what one person holds toward another person's sessions (jgwill/Miadi#1165,
 * B5 and step 2b; lib/session-reach.ts), over the wheel's own rules (jgwill/medicine-wheel#193,
 * tested there). Here: who is speaking is the signed-in person, only the person whose sessions
 * are reached or the one who answers for them says who reaches them, full trust is given to a
 * person of this host, witness to anyone on the wheel over the accounts named (jgwill/Miadi#1321),
 * and what was said is what the next listing resolves.
 *
 *   node --experimental-transform-types --test tests/session-reach-door.test.mjs
 */

import { before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { FACTORY_ACCOUNT } from "./helpers/factory-seat.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const GUILLAUME = "node:human:test:guillaume"
const MIA = "node:human:test:mia"
const AVA = "node:human:test:ava"
const AWAY = "node:human:test:away"
const GONE = "node:human:test:gone"
const STSEE = "node:human:test:stsee"
const COSMO = "node:agent:test:cosmo"

const here = (user) => ({ host: FACTORY_ACCOUNT.host, user })
const person = (id, name, accounts, status = "active") => ({ id, type: "human", name, metadata: { kind: "person", role: "participant", status, local_accounts: accounts } })
const WORDS = "Guillaume and Mia hold full trust toward each other, both ways."

let reach
let words
before(async () => {
  reach = await importRoute("lib/session-reach.ts")
  words = await importRoute("lib/session-reach-words.ts")
})
beforeEach(() => {
  globalThis.__testWheelNodes = {
    [GUILLAUME]: person(GUILLAUME, "Guillaume", [here("guillaume")]),
    [MIA]: person(MIA, "Mia", [here("mia")]),
    [AVA]: person(AVA, "Ava", [here("ava")]),
    [AWAY]: person(AWAY, "Away", [{ host: "another-host", user: "away" }]),
    [GONE]: person(GONE, "Gone", [here("gone")], "deactivated"),
    // A person with no account on any host, and the agent that serves them.
    [STSEE]: person(STSEE, "Stsee", []),
    [COSMO]: person(COSMO, "Cosmo", []),
  }
  // Guillaume answers for Mia on the wheel.
  globalThis.__testWheelEdges = [{ from_id: GUILLAUME, to_id: MIA, relationship_type: "kinship", kinship_type: "holds-responsibility-for", created_at: "2026-10-01T00:00:00.000Z" }]
  reach.forgetRelations(GUILLAUME, MIA, AVA, AWAY, GONE, STSEE, COSMO)
})
const speaker = (id) => ({ id })
const edgesOf = (kind = "reaches-sessions-of") => globalThis.__testWheelEdges.filter((e) => e.kinship_type === kind).map((e) => `${e.from_id.split(":").pop()}>${e.to_id.split(":").pop()}`)

test("a request body is read as a statement: no holder is no statement, and who is speaking is never taken from it", () => {
  assert.equal(reach.statementFrom(null), null)
  assert.equal(reach.statementFrom({ kind: "session_full" }), null)
  assert.deepEqual(reach.statementFrom({ holder_id: " h ", kind: "session_full", words: " w ", said_by: "someone else", state: "active", extra: 1 }), { holder_id: "h", state: "active", kind: "session_full", words: "w" })
  assert.deepEqual(reach.statementFrom({ holder_id: "h", kind: "own", state: "proposed" }), { holder_id: "h" })
  assert.deepEqual(reach.statementFrom({ holder_id: "h", target_id: "t", state: "ended" }), { holder_id: "h", target_id: "t", state: "ended" })
  // What names no account is kept, so the statement is refused later and never widened to every account.
  assert.deepEqual(reach.statementFrom({ holder_id: "h", accounts: [" a@b ", 3] }), { holder_id: "h", accounts: ["a@b", ""] })
  assert.deepEqual(reach.statementFrom({ holder_id: "h", accounts: "a@b" }), { holder_id: "h", accounts: ["a@b"] })
  assert.deepEqual(reach.statementFrom({ holder_id: "h", accounts: null }), { holder_id: "h" })
})

test("the person whose sessions are reached gives a relation, and the next listing resolves it", async () => {
  const said = await reach.sayReach(speaker(MIA), { holder_id: GUILLAUME, kind: "session_full", words: WORDS })
  assert.equal(said.ok, true)
  assert.deepEqual([said.reach.holder_id, said.reach.target_id, said.reach.state, said.replaced], [GUILLAUME, MIA, "active", false])
  assert.deepEqual(said.reach.grants.map((g) => [g.kind, g.scope, g.granted_by]), [["session_full", "all", MIA]])
  assert.deepEqual([said.reach.words, said.reach.stated_by], [WORDS, MIA])
  assert.deepEqual(edgesOf(), ["guillaume>mia"])
  const relations = await reach.viewerRelations(GUILLAUME, { fresh: true })
  assert.deepEqual(relations.owners(), [MIA])
  assert.deepEqual(relations.grantFor(MIA), { kind: "session_full", scope: "all" })
  assert.equal(relations.scoped(MIA), false)
  // The other direction is its own relation: nothing was said about what Mia reaches.
  assert.deepEqual((await reach.viewerRelations(MIA, { fresh: true })).owners(), [])
  assert.deepEqual((await reach.reachedBy(MIA)).map((r) => r.holder_id), [GUILLAUME])
  assert.deepEqual((await reach.reachesOf(GUILLAUME)).map((r) => r.target_id), [MIA])
})

test("the wheel answers every edge whatever filter is sent: a relation resolves for its holder and for nobody else", async () => {
  // Guillaume's four records of 2026-12-01 (jgwill/Miadi#1164), said as he may say them.
  await reach.sayReach(speaker(GUILLAUME), { holder_id: AVA, target_id: MIA, kind: "session_witness", words: WORDS })
  await reach.sayReach(speaker(GUILLAUME), { holder_id: AVA, kind: "session_witness", words: WORDS })
  await reach.sayReach(speaker(GUILLAUME), { holder_id: GUILLAUME, target_id: MIA, kind: "session_full", words: WORDS })
  await reach.sayReach(speaker(GUILLAUME), { holder_id: MIA, kind: "session_full", words: WORDS })
  assert.deepEqual(edgesOf().sort(), ["ava>guillaume", "ava>mia", "guillaume>mia", "mia>guillaume"])
  // Ava witnesses both and holds full trust toward nobody, with two full-trust relations on the same wheel.
  const ava = await reach.viewerRelations(AVA, { fresh: true })
  assert.deepEqual(ava.owners().sort(), [GUILLAUME, MIA].sort())
  assert.deepEqual(ava.grantFor(MIA), { kind: "session_witness", scope: "all" })
  assert.deepEqual(ava.grantFor(GUILLAUME), { kind: "session_witness", scope: "all" })
  const guillaume = await reach.viewerRelations(GUILLAUME, { fresh: true })
  assert.deepEqual(guillaume.owners(), [MIA])
  assert.deepEqual(guillaume.grantFor(MIA), { kind: "session_full", scope: "all" })
  assert.equal(guillaume.grantFor(AVA), null)
  const mia = await reach.viewerRelations(MIA, { fresh: true })
  assert.deepEqual([mia.owners(), mia.grantFor(GUILLAUME), mia.grantFor(AVA)], [[GUILLAUME], { kind: "session_full", scope: "all" }, null])
  // Nobody reaches Ava's sessions, and a person with no relation resolves none.
  assert.deepEqual(await reach.reachedBy(AVA), [])
  assert.deepEqual((await reach.viewerRelations(AWAY, { fresh: true })).owners(), [])
  assert.deepEqual((await reach.reachesOf(AVA)).map((r) => r.target_id).sort(), [GUILLAUME, MIA].sort())
  assert.deepEqual((await reach.reachedBy(MIA)).map((r) => r.holder_id).sort(), [AVA, GUILLAUME].sort())
  // The pure resolver leaves out a relation held by someone else, even handed every relation.
  const every = [...(await reach.reachesOf(AVA)), ...(await reach.reachesOf(GUILLAUME)), ...(await reach.reachesOf(MIA))]
  assert.deepEqual(reach.relationsFrom(every, AVA).grantFor(MIA), { kind: "session_witness", scope: "all" })
  assert.deepEqual(reach.relationsFrom(every, AWAY).owners(), [])
})

test("said again, the relation is replaced in place: witness in the place of full trust", async () => {
  await reach.sayReach(speaker(MIA), { holder_id: AVA, kind: "session_full", words: "first" })
  const again = await reach.sayReach(speaker(MIA), { holder_id: AVA, kind: "session_witness", words: "Ava witnesses Mia's sessions." })
  assert.deepEqual([again.ok, again.replaced], [true, true])
  assert.deepEqual(edgesOf(), ["ava>mia"])
  assert.deepEqual((await reach.viewerRelations(AVA, { fresh: true })).grantFor(MIA), { kind: "session_witness", scope: "all" })
})

test("only the person reached, or the one who answers for them, says who reaches their sessions", async () => {
  // Ava is neither Mia nor the one who answers for Mia: refused, whatever she asks for, and for herself too.
  for (const holder_id of [GUILLAUME, AVA]) {
    const refused = await reach.sayReach(speaker(AVA), { holder_id, target_id: MIA, kind: "session_witness", words: "x" })
    assert.deepEqual([refused.ok, refused.status], [false, 403])
  }
  // Guillaume answers for Mia on the wheel: his statement holds (M6 D1).
  const forMia = await reach.sayReach(speaker(GUILLAUME), { holder_id: AVA, target_id: MIA, kind: "session_witness", words: "Ava holds witness toward Mia." })
  assert.equal(forMia.ok, true)
  assert.deepEqual([forMia.reach.stated_by, forMia.reach.target_id], [GUILLAUME, MIA])
  // Mia does not answer for Guillaume: she gives nothing on his sessions, to herself or to anyone.
  const onGuillaume = await reach.sayReach(speaker(MIA), { holder_id: MIA, target_id: GUILLAUME, kind: "session_full", words: "x" })
  assert.deepEqual([onGuillaume.ok, onGuillaume.status], [false, 403])
  assert.deepEqual(edgesOf(), ["ava>mia"])
})

test("a relation is given with a capability and its words, to an active person; full trust to one who holds an account on this host", async () => {
  const noKind = await reach.sayReach(speaker(MIA), { holder_id: AVA, words: "x" })
  assert.deepEqual([noKind.ok, noKind.status], [false, 400])
  const noWords = await reach.sayReach(speaker(MIA), { holder_id: AVA, kind: "session_witness" })
  assert.deepEqual([noWords.ok, noWords.status], [false, 400])
  for (const holder_id of [AWAY, STSEE]) {
    const away = await reach.sayReach(speaker(MIA), { holder_id, kind: "session_full", words: "x" })
    assert.deepEqual([away.ok, away.status], [false, 400])
    assert.match(away.error, /holds no account on this host/)
  }
  const gone = await reach.sayReach(speaker(MIA), { holder_id: GONE, kind: "session_witness", words: "x" })
  assert.deepEqual([gone.ok, gone.status], [false, 400])
  const unknown = await reach.sayReach(speaker(MIA), { holder_id: "node:human:test:nobody", kind: "session_witness", words: "x" })
  assert.deepEqual([unknown.ok, unknown.status], [false, 404])
  const self = await reach.sayReach(speaker(MIA), { holder_id: MIA, kind: "session_full", words: "x" })
  assert.equal(self.ok, false)
  assert.deepEqual(edgesOf(), [])
})

test("a relation names accounts, on any host: witness on those, nothing on the person's others (jgwill/Miadi#1321)", async () => {
  const jgi = { host: FACTORY_ACCOUNT.host, user: "jgi" }
  globalThis.__testWheelNodes[GUILLAUME] = person(GUILLAUME, "Guillaume", [here("guillaume"), jgi, { host: "hu", user: "jgi" }])
  const at = (a) => `${a.user}@${a.host}`
  const said = await reach.sayReach(speaker(GUILLAUME), { holder_id: STSEE, kind: "session_witness", accounts: [at(jgi), "jgi@HU", "jgi@hu", "jgi@eury"], words: "Stsee observes jgi." })
  assert.equal(said.ok, true, said.error)
  assert.deepEqual(said.reach.grants.map((g) => [g.kind, g.scope]), [["session_witness", `account:${at(jgi)}`], ["session_witness", "account:jgi@hu"], ["session_witness", "account:jgi@eury"]])
  assert.deepEqual(said.not_held, ["jgi@eury"])
  const stsee = await reach.viewerRelations(STSEE, { fresh: true })
  assert.deepEqual(stsee.owners(), [GUILLAUME])
  assert.equal(stsee.scoped(GUILLAUME), false)
  assert.equal(stsee.grantFor(GUILLAUME), null)
  assert.equal(stsee.grantFor(GUILLAUME, at(here("guillaume"))), null)
  assert.equal(stsee.grantFor(GUILLAUME, `${at(here("guillaume"))}/work`), null)
  assert.deepEqual(stsee.grantFor(GUILLAUME, at(jgi)), { kind: "session_witness", scope: `account:${at(jgi)}` })
  assert.deepEqual(stsee.grantFor(GUILLAUME, "jgi@hu/work"), { kind: "session_witness", scope: "account:jgi@hu" })
  // Said again over fewer accounts, the others are gone, and over all of them when none is named.
  const fewer = await reach.sayReach(speaker(GUILLAUME), { holder_id: STSEE, kind: "session_witness", accounts: ["jgi@hu"], words: "Only hu." })
  assert.deepEqual([fewer.replaced, fewer.reach.grants.map((g) => g.scope)], [true, ["account:jgi@hu"]])
  const every = await reach.sayReach(speaker(GUILLAUME), { holder_id: STSEE, kind: "session_witness", words: "All." })
  assert.deepEqual(every.reach.grants.map((g) => g.scope), ["all"])
})

test("an entry that names no account refuses the whole statement, and writes nothing", async () => {
  for (const accounts of [[], [""], ["jgi"], ["jgi@hu", "not an account"], ["jgi@hu/work"]]) {
    const refused = await reach.sayReach(speaker(MIA), { holder_id: STSEE, kind: "session_witness", accounts, words: "x" })
    assert.deepEqual([refused.ok, refused.status], [false, 400], JSON.stringify(accounts))
  }
  assert.deepEqual(edgesOf(), [])
})

test("what is said about accounts leaves a grant on one session in place, until the relation ends", async () => {
  await reach.sayReach(speaker(MIA), { holder_id: STSEE, kind: "session_witness", words: "x" })
  const edge = globalThis.__testWheelEdges.find((e) => e.kinship_type === "reaches-sessions-of")
  edge.context.grants.push({ kind: "session_witness", scope: "session:mia@hu/work", granted_by: MIA, since: "2026-12-01T00:00:00.000Z" })
  const again = await reach.sayReach(speaker(MIA), { holder_id: STSEE, kind: "session_witness", accounts: ["mia@eury"], words: "x" })
  assert.deepEqual(again.reach.grants.map((g) => g.scope).sort(), ["account:mia@eury", "session:mia@hu/work"])
  await reach.sayReach(speaker(MIA), { holder_id: STSEE, state: "ended" })
  const fresh = await reach.sayReach(speaker(MIA), { holder_id: STSEE, kind: "session_witness", accounts: ["mia@eury"], words: "x" })
  assert.deepEqual(fresh.reach.grants.map((g) => g.scope), ["account:mia@eury"])
})

test("the owner is told which agents read through the holder, and only what the holder said of them", async () => {
  await reach.sayReach(speaker(MIA), { holder_id: STSEE, kind: "session_witness", accounts: ["mia@eury"], words: "x" })
  const held = async () => (await reach.reachedBy(MIA))[0]
  const serves = (stated_by, kind) => ({ from_id: COSMO, to_id: STSEE, relationship_type: "kinship", kinship_type: "SERVES", created_at: "2026-12-01T00:00:00.000Z", context: { stated_by, grants: [{ kind, scope: "all" }] } })
  const edges = globalThis.__testWheelEdges
  assert.deepEqual(reach.agentsThrough(edges, await held()), [])
  // Said by someone else than the person served, it gives nothing.
  assert.deepEqual(reach.agentsThrough([...edges, serves(MIA, "session_witness")], await held()), [])
  assert.deepEqual(reach.agentsThrough([...edges, serves(STSEE, "session_witness")], await held()), [{ id: COSMO, kind: "session_witness" }])
  // Full reach through a witness is witness.
  assert.deepEqual(reach.agentsThrough([...edges, serves(STSEE, "session_full")], await held()), [{ id: COSMO, kind: "session_witness" }])
  await reach.sayReach(speaker(MIA), { holder_id: STSEE, state: "ended" })
  assert.deepEqual(reach.agentsThrough([...edges, serves(STSEE, "session_witness")], await held()), [])
})

test("ended or paused, the relation gives nothing at the next act, and its words are kept", async () => {
  await reach.sayReach(speaker(MIA), { holder_id: GUILLAUME, kind: "session_full", words: WORDS })
  const paused = await reach.sayReach(speaker(MIA), { holder_id: GUILLAUME, state: "paused" })
  assert.deepEqual([paused.ok, paused.reach.state, paused.reach.words, paused.reach.state_set_by], [true, "paused", WORDS, MIA])
  let relations = await reach.viewerRelations(GUILLAUME, { fresh: true })
  assert.deepEqual([relations.owners(), relations.grantFor(MIA)], [[], null])
  // Said active again, it gives again.
  await reach.sayReach(speaker(MIA), { holder_id: GUILLAUME, kind: "session_full", words: WORDS })
  assert.deepEqual((await reach.viewerRelations(GUILLAUME, { fresh: true })).owners(), [MIA])
  // The holder leaves a relation they hold. They do not pause it: that is the reached person's.
  const notTheirs = await reach.sayReach(speaker(GUILLAUME), { holder_id: GUILLAUME, target_id: AVA, state: "ended" })
  assert.equal(notTheirs.ok, false)
  await reach.sayReach(speaker(AVA), { holder_id: MIA, kind: "session_witness", words: "Mia witnesses Ava's sessions." })
  const pausedByHolder = await reach.sayReach(speaker(MIA), { holder_id: MIA, target_id: AVA, state: "paused" })
  assert.deepEqual([pausedByHolder.ok, pausedByHolder.status], [false, 403])
  const left = await reach.sayReach(speaker(MIA), { holder_id: MIA, target_id: AVA, state: "ended" })
  assert.deepEqual([left.ok, left.reach.state], [true, "ended"])
  relations = await reach.viewerRelations(MIA, { fresh: true })
  assert.deepEqual(relations.owners(), [])
  // The record stays, with its state: a witness is always listed to the person witnessed.
  assert.deepEqual((await reach.reachedBy(AVA)).map((r) => [r.holder_id, r.state]), [[MIA, "ended"]])
})

test("a listing reads the relations at most every ten seconds, and a statement at this door is read at once", async () => {
  await reach.sayReach(speaker(MIA), { holder_id: GUILLAUME, kind: "session_full", words: WORDS })
  assert.deepEqual((await reach.viewerRelations(GUILLAUME)).owners(), [MIA])
  // Ended on the wheel by another door: the listing still holds what it read, and an act that writes reads again.
  globalThis.__testWheelEdges = globalThis.__testWheelEdges.filter((e) => e.kinship_type !== "reaches-sessions-of")
  assert.deepEqual((await reach.viewerRelations(GUILLAUME)).owners(), [MIA])
  assert.deepEqual((await reach.viewerRelations(GUILLAUME, { fresh: true })).owners(), [])
  // Ended at this door: the holder's next listing reads the wheel.
  await reach.sayReach(speaker(MIA), { holder_id: AVA, kind: "session_witness", words: "x" })
  assert.deepEqual((await reach.viewerRelations(AVA)).owners(), [MIA])
  await reach.sayReach(speaker(MIA), { holder_id: AVA, state: "ended" })
  assert.deepEqual((await reach.viewerRelations(AVA)).owners(), [])
})

test("what a row says: whose session it is and what the viewer may do with it", () => {
  const witness = words.reachWords({ capability: "session_witness", source: "relation", owner: "Guillaume" })
  assert.deepEqual([witness.kind, witness.short, witness.writes], ["witness", "Guillaume's · you witness", false])
  assert.equal(witness.long, "Guillaume's session. You witness their sessions: you read it and steer nothing.")
  const full = words.reachWords({ capability: "session_full", source: "relation", owner: "Mia" })
  assert.deepEqual([full.kind, full.short, full.writes], ["full", "Mia's · full trust", true])
  const oneSession = words.reachWords({ capability: "session_full", source: "session grant", owner: "Mia" })
  assert.equal(oneSession.short, "Mia's · full trust, this session")
  assert.match(oneSession.long, /full trust on this session/)
  const own = words.reachWords({ capability: "own", source: "seat", owner: "Guillaume" }, { account: "guillaume@gaia" })
  assert.deepEqual([own.kind, own.short, own.writes], ["own", "yours", true])
  assert.match(own.long, /in your account guillaume@gaia/)
  assert.equal(words.reachWords({ capability: "session_witness" }).short, "another person's · you witness")
  // The viewer's own sessions in the cockpit's own account are the ordinary row. Every other reach is said.
  assert.equal(words.showsReach({ capability: "own" }, false), false)
  assert.equal(words.showsReach({ capability: "own" }, true), true)
  assert.equal(words.showsReach({ capability: "session_witness" }, false), true)
  assert.equal(words.showsReach(undefined, true), false)
})
