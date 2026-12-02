/**
 * One cockpit lists the accounts a person may see (jgwill/Miadi#1165, B4): the merged listing,
 * its key, and the seam other accounts are read through. Fixtures stand in for the other
 * account's reader, which answers "unreachable until H8" in the build (Episode 585's held.md).
 *
 * Tests 2 and 4 of the build brief's "Tests the build owes":
 *   2. Key: two accounts each with a session `work` and a pane `%0` list as two rows, and an
 *      act on one never reaches the other.
 *   4. Absence: a row with no `account` is never shown in another account's cockpit.
 * Test 1 (resolution) is tests/session-capability.test.mjs.
 *
 *   node --experimental-transform-types --test tests/cockpit-accounts.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const GUILLAUME = "node:human:1789710464906:v02y5m"
const MIA = "node:human:1789710466321:95nnhl"
const AVA = "node:human:1789786084482:np9i46"
const TWIN = "node:human:1790000000000:twin00"

const at = (address) => {
  const [user, host] = address.split("@")
  return { host, user }
}
const person = (id, name, accounts, status = "active") => ({
  id,
  type: "human",
  name,
  metadata: { kind: "person", role: "participant", status, local_accounts: accounts.map(at) },
})
const NODES = [
  person(GUILLAUME, "Guillaume", ["guillaume@gaia", "jgi@gaia", "guillaume@eury", "shared@gaia"]),
  person(MIA, "Mia", ["mia@gaia"]),
  person(AVA, "Ava", ["ava@gaia"]),
  person(TWIN, "Twin", ["shared@gaia"]),
]

const FACTORY = at("mia@gaia")
const row = (address, session, pane, more = {}) => ({ ...(address ? { account: at(address) } : {}), session_name: session, pane_id: pane, pane_active: true, ...more })

/** The factory's own tide, read as today: Mia's server, with one pane an older producer wrote. */
const OWN = [row("mia@gaia", "work", "%0"), row("mia@gaia", "t8-other", "%1"), row(null, "old-daemon", "%2")]

/** A reader that reaches the accounts named and returns the rows given for each. */
const fixtureReader = (byAddress) => {
  const calls = []
  return {
    calls,
    reach: (account) => (`${account.user}@${account.host}` in byAddress ? { reachable: true } : { reachable: false, reason: "unreachable until H8" }),
    read: async (account, verb) => {
      calls.push(`${verb} ${account.user}@${account.host}`)
      return { reachable: true, rows: byAddress[`${account.user}@${account.host}`] }
    },
  }
}

let cockpit
let rowsLib
let info
let dsl
before(async () => {
  cockpit = await importRoute("lib/cockpit-accounts.ts")
  rowsLib = await importRoute("lib/tide-account-rows.ts")
  info = await importRoute("lib/tmux-info.ts")
  dsl = await importRoute("app/chronicle/lib/dsl.ts")
})

const viewerOf = (id) => {
  const node = NODES.find((n) => n.id === id)
  return node ? { id, local_accounts: node.metadata.local_accounts } : null
}
const sources = (viewerId, reader, counter) => ({
  viewer: viewerId ? viewerOf(viewerId) : null,
  nodes: async () => (counter && counter.n++, NODES),
  factory: FACTORY,
  reader,
})
const keys = (rows) => rows.map((r) => rowsLib.paneRowKey(r, r.pane_id))

test("the seam is closed: another account is unreachable until H8, lists nothing, and nothing is read", async () => {
  assert.deepEqual(cockpit.otherAccountReach(at("guillaume@gaia")), { reachable: false, reason: "unreachable until H8" })
  assert.deepEqual(await cockpit.readOtherAccount(at("guillaume@gaia"), "terminals"), { reachable: false, reason: "unreachable until H8" })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, cockpit.otherAccounts))
  assert.deepEqual(rows, OWN)
  assert.deepEqual(accounts.map((a) => [a.address, a.factory, a.capability, a.reachable, a.reason, a.listed]), [
    ["mia@gaia", true, undefined, true, undefined, 3],
    ["guillaume@gaia", false, "own", false, "unreachable until H8", 0],
    ["jgi@gaia", false, "own", false, "unreachable until H8", 0],
  ])
  assert.equal(cockpit.accountsHeader(accounts), "mia@gaia=3; guillaume@gaia=unreachable until H8; jgi@gaia=unreachable until H8")
})

test("the seam never runs a command: its source names no process and no sudo call", async () => {
  const { readFileSync } = await import("node:fs")
  const source = readFileSync(new URL("../lib/cockpit-accounts.ts", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")
  assert.doesNotMatch(source, /child_process|execFile|spawn|\bsudo\b/)
})

test("test 2, key: two accounts each with a session work and a pane %0 list as two rows", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0"), row("guillaume@gaia", "l5-m3a-plain-shell-261202", "%1")] })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  const work = rows.filter((r) => r.session_name === "work" && r.pane_id === "%0")
  assert.equal(work.length, 2)
  assert.deepEqual(work.map(rowsLib.rowSessionKey), ["mia@gaia/work", "guillaume@gaia/work"])
  assert.equal(new Set(keys(rows)).size, rows.length, "every row has its own key")
  assert.deepEqual(keys(work), ["mia@gaia/work#%0", "guillaume@gaia/work#%0"])
  // Guillaume sees the plain shell of guillaume@gaia beside Mia's sessions: #1165's picture, own seat.
  assert.ok(rows.some((r) => rowsLib.rowSessionKey(r) === "guillaume@gaia/l5-m3a-plain-shell-261202"))
  assert.deepEqual(accounts.map((a) => [a.address, a.reachable, a.listed]), [["mia@gaia", true, 3], ["guillaume@gaia", true, 2], ["jgi@gaia", false, 0]])
  assert.deepEqual(reader.calls, ["terminals guillaume@gaia"])
})

test("test 2, act: an act on one of the two never reaches the other", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0")] })
  const { rows } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  const named = (link) => {
    const hit = rowsLib.linkedRow(rows, FACTORY, link)
    return hit ? rowsLib.paneRowKey(hit, hit.pane_id) : null
  }
  // A link that names no account means the factory's own, as every link did before the field.
  assert.equal(named({ pane: "%0" }), "mia@gaia/work#%0")
  assert.equal(named({ session: "work" }), "mia@gaia/work#%0")
  assert.equal(named({ account: "mia@gaia", session: "work", pane: "%0" }), "mia@gaia/work#%0")
  // A link that names the other account reaches that account's row, by pane or by session.
  assert.equal(named({ account: "guillaume@gaia", pane: "%0" }), "guillaume@gaia/work#%0")
  assert.equal(named({ account: "guillaume@gaia", session: "work" }), "guillaume@gaia/work#%0")
  // And it never falls back to the same pane id or session name in another account.
  assert.equal(named({ account: "guillaume@gaia", pane: "%1" }), null)
  assert.equal(named({ account: "guillaume@gaia", session: "t8-other" }), null)
  assert.equal(named({ account: "ava@gaia", session: "work", pane: "%0" }), null)
  assert.equal(named({ account: "not an address", pane: "%0" }), null)
  // The factory's routes act in the factory's account alone: the other account's row is foreign to them.
  const foreign = rowsLib.foreignRowTest(rows, FACTORY)
  assert.deepEqual(rows.filter(foreign).map((r) => rowsLib.rowSessionKey(r)), ["guillaume@gaia/work"])
  // With the factory's account not yet known and two accounts listed, no row with an account is taken as the factory's.
  assert.deepEqual(rowsLib.linkedRow(rows, null, { pane: "%0" }), undefined)
  assert.equal(rowsLib.linkedRow(rows, null, { pane: "%2" })?.session_name, "old-daemon")
})

test("another person is not shown the account: resolution lists it for its owner alone", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0")], "ava@gaia": [row("ava@gaia", "diary", "%0")] })
  for (const viewer of [AVA, MIA, null]) {
    const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(viewer, reader))
    assert.ok(!rows.some((r) => r.account?.user === "guillaume"), `${viewer} does not see guillaume@gaia`)
    assert.ok(!accounts.some((a) => a.address === "guillaume@gaia"))
    assert.equal(rowsLib.linkedRow(rows, FACTORY, { account: "guillaume@gaia", pane: "%0" }), undefined)
  }
  // Ava's own account lists for Ava, and the factory's account stays listed as before.
  const ava = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader))
  assert.deepEqual(ava.rows.map(rowsLib.rowSessionKey), ["mia@gaia/work", "mia@gaia/t8-other", null, "ava@gaia/diary"])
  // A request with no person holds no account and asks the wheel nothing.
  const counter = { n: 0 }
  assert.deepEqual((await cockpit.mergedListing(OWN, "terminals", sources(null, reader, counter))).rows, OWN)
  assert.equal(counter.n, 0)
})

test("test 4, absence: a row with no account is never shown in another account's cockpit", async () => {
  // guillaume@gaia's daemon is older than the field for two panes, and one row names another account.
  const reader = fixtureReader({
    "guillaume@gaia": [row(null, "no-account", "%0"), row("guillaume@gaia", "named", "%1"), row("jgi@gaia", "misattributed", "%2"), row(null, "work", "%3")],
  })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  const fromOther = rows.filter((r) => !OWN.includes(r))
  assert.deepEqual(fromOther.map((r) => rowsLib.rowSessionKey(r)), ["guillaume@gaia/named"])
  assert.equal(accounts.find((a) => a.address === "guillaume@gaia").listed, 1)
  // In the cockpit of the account it runs in, the factory's, the row with no account stays where it was.
  assert.ok(rows.includes(OWN[2]))
  assert.equal(rowsLib.rowSessionKey(OWN[2]), null, "and it is attributed to nobody")
  assert.equal(rowsLib.paneRowKey(OWN[2], "%2"), "%2")
  // A row the factory's own reader returns under another account's name is not the factory's to list.
  const stray = await cockpit.mergedListing([...OWN, row("guillaume@gaia", "stray", "%9")], "terminals", sources(MIA, reader))
  assert.ok(!stray.rows.some((r) => r.session_name === "stray"))
})

test("an account two persons claim, or on another host, resolves to nobody and is not read", async () => {
  const reader = fixtureReader({ "shared@gaia": [row("shared@gaia", "work", "%0")], "guillaume@eury": [row("guillaume@eury", "work", "%0")] })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  assert.deepEqual(rows, OWN)
  assert.ok(!accounts.some((a) => a.address === "shared@gaia" || a.address === "guillaume@eury"))
  assert.deepEqual(reader.calls, [])
})

test("the wheel is asked once for a listing, and not at all for a viewer whose only account is the factory's", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "a", "%0"), row("guillaume@gaia", "b", "%1")], "jgi@gaia": [row("jgi@gaia", "c", "%0")] })
  const counter = { n: 0 }
  const { rows } = await cockpit.mergedListing(OWN, "context", sources(GUILLAUME, reader, counter))
  assert.equal(rows.length, OWN.length + 3)
  assert.equal(counter.n, 1)
  assert.deepEqual(reader.calls, ["context guillaume@gaia", "context jgi@gaia"])
  const mine = { n: 0 }
  await cockpit.mergedListing(OWN, "context", sources(MIA, reader, mine))
  assert.equal(mine.n, 0)
})

test("the doors answer from what was resolved for the viewer, not from the account the service runs in", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [] })
  const forGuillaume = await cockpit.shownAccounts(sources(GUILLAUME, reader))
  assert.deepEqual(forGuillaume, { factory: FACTORY, others: [at("guillaume@gaia")] })
  const forAva = await cockpit.shownAccounts(sources(AVA, reader))
  assert.deepEqual(forAva.others, [])
  // Until H8 the build's reader reaches nobody, so the cockpit shows the factory's account alone.
  assert.deepEqual((await cockpit.shownAccounts(sources(GUILLAUME, cockpit.otherAccounts))).others, [])

  const mine = dsl.parseTmuxUri("miadi-tmux://guillaume@gaia:l5-m3a-plain-shell-261202")
  const mias = dsl.parseTmuxUri("miadi-tmux://mia@gaia:work")
  assert.equal(info.cockpitShowsTmux(mine, forGuillaume), true)
  assert.equal(info.cockpitShowsTmux(mine, forAva), false)
  assert.equal(info.cockpitShowsTmux(mias, forAva), true)
  assert.equal(info.cockpitShowsTmux(dsl.parseTmuxUri("miadi-tmux://guillaume@eury:work"), forGuillaume), false)
  assert.equal(info.tmuxInfoOf(mine, { signedIn: true, shown: forGuillaume }).exists, true)
  assert.equal(info.tmuxInfoOf(mine, { signedIn: true, shown: forAva }).exists, false)
  // The other account's session opens with its account in the link; the factory's keeps the link it had.
  assert.deepEqual(info.tmuxDoorAnswer(mine, mine.uri, true, forGuillaume), { location: "/tide?mux=tmux&session=l5-m3a-plain-shell-261202&full=1&account=guillaume%40gaia" })
  assert.deepEqual(info.tmuxDoorAnswer(mias, mias.uri, true, forGuillaume), { location: "/tide?mux=tmux&session=work&full=1" })
  assert.match(info.tmuxDoorAnswer(mine, mine.uri, true, forAva).elsewhere, /does not show it/)
})
