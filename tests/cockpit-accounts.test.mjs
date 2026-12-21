/**
 * One cockpit lists the sessions a person may see (jgwill/Miadi#1165): the merged listing, its
 * key, what each row says the viewer holds, and the reader other accounts are read through.
 * Fixtures stand in for that reader and for the viewer's relations. The reader the build uses
 * is the door of H8 (lib/account-door.ts, tests/account-door.test.mjs).
 *
 * Of the build brief's "Tests the build owes":
 *   2. Key: two accounts each with a session `work` and a pane `%0` list as two rows, and an
 *      act on one never reaches the other.
 *   4. Absence: a row with no `account` is never shown in another account's cockpit.
 * Test 1 (resolution) is tests/session-capability.test.mjs. Tests 3 and 6 (the routes) are
 * tests/session-gate.test.mjs.
 *
 *   node --experimental-transform-types --test tests/cockpit-accounts.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute, REPO_ROOT } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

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
  person(GUILLAUME, "Guillaume", ["guillaume@gaia", "jgi@gaia", "guillaume@eury", "jgi@hu", "shared@gaia"]),
  person(MIA, "Mia", ["mia@gaia"]),
  person(AVA, "Ava", ["ava@gaia"]),
  person(TWIN, "Twin", ["shared@gaia"]),
]

const FACTORY = at("mia@gaia")
const row = (address, session, pane, more = {}) => ({ ...(address ? { account: at(address) } : {}), session_name: session, pane_id: pane, pane_active: true, ...more })

/** The factory's own tide, read as today: Mia's server, with one pane an older producer wrote. */
const OWN = [row("mia@gaia", "work", "%0"), row("mia@gaia", "t8-other", "%1"), row(null, "old-daemon", "%2")]

const NO_DOOR = "no door in this fixture"
/** A reader that reaches the accounts named and returns the rows given for each. */
const fixtureReader = (byAddress) => {
  const calls = []
  return {
    calls,
    reach: (account) => (`${account.user}@${account.host}` in byAddress ? { reachable: true } : { reachable: false, reason: NO_DOOR }),
    read: async (account, verb) => {
      calls.push(`${verb} ${account.user}@${account.host}`)
      return { reachable: true, rows: byAddress[`${account.user}@${account.host}`] }
    },
  }
}

/**
 * A viewer's relations from three tables: a capability over all of a person's sessions, on one
 * session, keyed by `<user>@<host>/<session>`, and on one account, keyed by `<user>@<host>`.
 */
const relationsOf = (wide = {}, one = {}, account = {}) => async () => ({
  owners: () => [...new Set([...Object.keys(wide), ...Object.keys(one), ...Object.keys(account)])],
  grantFor: (ownerId, key) => {
    const onThis = key ? one[ownerId]?.[key] : undefined
    if (onThis) return { kind: onThis, scope: `session:${key}` }
    const address = key?.split("/")[0]
    const onAccount = address ? account[ownerId]?.[address] : undefined
    if (onAccount) return { kind: onAccount, scope: `account:${address}` }
    return wide[ownerId] ? { kind: wide[ownerId], scope: "all" } : null
  },
  scoped: (ownerId) => Boolean(one[ownerId]),
})
/** Guillaume's four records of 2026-12-01 (jgwill/Miadi#1164). */
const RECORDS = {
  [GUILLAUME]: relationsOf({ [MIA]: "session_full" }),
  [MIA]: relationsOf({ [GUILLAUME]: "session_full" }),
  [AVA]: relationsOf({ [MIA]: "session_witness", [GUILLAUME]: "session_witness" }),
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
/** `relations`: the four records by default, `null` for a viewer who holds none. */
const sources = (viewerId, reader, { relations = viewerId ? RECORDS[viewerId] : undefined, counter } = {}) => ({
  viewer: viewerId ? viewerOf(viewerId) : null,
  nodes: async () => (counter && counter.n++, NODES),
  ...(relations ? { relations } : {}),
  factory: FACTORY,
  reader,
})
const keys = (rows) => rows.map((r) => rowsLib.paneRowKey(r, r.pane_id))
const sessions = (rows) => rows.map((r) => rowsLib.rowSessionKey(r))
const one = (rows, key) => rows.find((r) => rowsLib.rowSessionKey(r) === key)
const brief = (accounts) => accounts.map((a) => [a.address, a.capability, a.owner, a.reachable, a.listed])

test("the door's bounds: an account on another host is not read, and a read answers its rows", () => {
  assert.deepEqual(cockpit.otherAccountReach(at("guillaume@a-host-that-is-not-this-one")), { reachable: false, reason: cockpit.ON_ANOTHER_HOST })
  // H4 is answered (Episode 585's held.md, 2026-12-03 01:14 EST): no account is held unlisted, Ava's included.
  assert.deepEqual(cockpit.UNLISTED_ACCOUNTS, [])
  assert.equal(cockpit.unlistedUntil(at("ava@gaia")), null)
  assert.equal(cockpit.unlistedUntil(at("guillaume@gaia")), null)
  assert.equal(cockpit.unlistedUntil(at("mia@gaia")), null)
  assert.deepEqual(cockpit.rowsOfRead("terminals", JSON.stringify([{ pane_id: "%0" }])), [{ pane_id: "%0" }])
  assert.deepEqual(cockpit.rowsOfRead("context", JSON.stringify({ snapshot_id: "s", terminals: [{ tmux_pane: "%0" }] })), [{ tmux_pane: "%0" }])
  assert.deepEqual(cockpit.rowsOfRead("terminals", "{}"), [])
  assert.deepEqual(cockpit.rowsOfRead("context", "[]"), [])
})

test("one door: the listing runs no command, the door alone calls sudo, and never as another user", () => {
  const code = (path) => readFileSync(join(REPO_ROOT, path), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")
  assert.doesNotMatch(code("lib/cockpit-accounts.ts"), /child_process|execFile|spawn|\bsudo\b/)
  const door = code("lib/account-door.ts")
  assert.match(door, /execFile\(SUDO, \["-n", ACCOUNT_DOOR, \.\.\.argv\]/)
  assert.doesNotMatch(door, /"-u"|runuser|\bsu\b/)
  // No route under /api/tide and no file of this build names sudo beside the door.
  const walk = (dir) => readdirSync(join(REPO_ROOT, dir)).flatMap((name) => (statSync(join(REPO_ROOT, dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]))
  const others = [...walk("app/api/tide"), "lib/session-gate.ts", "lib/account-team-start.ts", "lib/account-tide.ts", "lib/cockpit-viewer.ts", "lib/session-reach.ts", "app/api/identity/session-reach/route.ts"].filter((f) => /\.tsx?$/.test(f))
  assert.deepEqual(others.filter((f) => /\bsudo\b|runuser/.test(code(f))), [])
})

test("test 2, key: two accounts each with a session work and a pane %0 list as two rows, each saying what the viewer holds", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0"), row("guillaume@gaia", "l5-m3a-plain-shell-261202", "%1")] })
  const { rows, accounts, resolved } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  const work = rows.filter((r) => r.session_name === "work" && r.pane_id === "%0")
  assert.equal(work.length, 2)
  assert.deepEqual(work.map(rowsLib.rowSessionKey), ["mia@gaia/work", "guillaume@gaia/work"])
  assert.equal(new Set(keys(rows)).size, rows.length, "every row has its own key")
  assert.deepEqual(keys(work), ["mia@gaia/work#%0", "guillaume@gaia/work#%0"])
  // Mia's session is Guillaume's by full trust, his own account's by his seat. The row an older producer wrote says nothing.
  assert.deepEqual(one(rows, "mia@gaia/work").reach, { capability: "session_full", source: "relation", owner: "Mia" })
  assert.deepEqual(one(rows, "guillaume@gaia/work").reach, { capability: "own", source: "seat", owner: "Guillaume" })
  assert.equal(rows.find((r) => r.session_name === "old-daemon").reach, undefined)
  // Guillaume sees the plain shell of guillaume@gaia beside Mia's sessions: #1165's picture.
  assert.ok(one(rows, "guillaume@gaia/l5-m3a-plain-shell-261202"))
  assert.equal(resolved, true)
  assert.deepEqual(brief(accounts), [
    ["mia@gaia", "session_full", "Mia", true, 3],
    ["guillaume@gaia", "own", "Guillaume", true, 2],
    ["jgi@gaia", "own", "Guillaume", false, 0],
  ])
  assert.equal(accounts[2].reason, NO_DOOR)
  assert.equal(cockpit.accountsHeader(accounts), `mia@gaia=3; guillaume@gaia=2; jgi@gaia=${NO_DOOR}`)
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
  // The other account's row is told apart from the factory's: its routes are named its account.
  const foreign = rowsLib.foreignRowTest(rows, FACTORY)
  assert.deepEqual(sessions(rows.filter(foreign)), ["guillaume@gaia/work"])
  // With the factory's account not yet known and two accounts listed, no row with an account is taken as the factory's.
  assert.deepEqual(rowsLib.linkedRow(rows, null, { pane: "%0" }), undefined)
  assert.equal(rowsLib.linkedRow(rows, null, { pane: "%2" })?.session_name, "old-daemon")
})

test("a link to a session of two windows opens the one its agent runs in", () => {
  const pane = (session_name, pane_id, command, pane_active = true) => ({ account: FACTORY, session_name, pane_id, command, pane_active })
  // Episode 587's seat on 2026-12-15: a shell in its first window, its agent in the second, each active in its window.
  const rows = [
    pane("episode-587-mia-companion", "%16", "bash"),
    pane("episode-587-mia-companion", "%17", "claude"),
    pane("two-shells", "%20", "bash", false),
    pane("two-shells", "%21", "bash"),
    pane("codex-seat", "%30", "bash"),
    pane("codex-seat", "%31", "codex", false),
  ]
  const opened = (link) => rowsLib.linkedRow(rows, FACTORY, link)?.pane_id
  assert.equal(opened({ session: "episode-587-mia-companion" }), "%17")
  assert.equal(opened({ session: "codex-seat" }), "%31")
  // No agent in the session: its active pane, as before.
  assert.equal(opened({ session: "two-shells" }), "%21")
  // A pane of the session that the link names is opened, agent or not.
  assert.equal(opened({ session: "episode-587-mia-companion", pane: "%16" }), "%16")
  // A link from before a reboot: its pane id is another session's now, so the session answers.
  assert.equal(opened({ session: "episode-587-mia-companion", pane: "%21" }), "%17")
  assert.equal(opened({ session: "episode-587-mia-companion", pane: "%999" }), "%17")
  // The session is no longer open: the pane id answers, as before.
  assert.equal(opened({ session: "closed-session", pane: "%21" }), "%21")
})

test("no seat and no relation: a signed-in person is listed no session of an account, the factory's included", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0")], "ava@gaia": [row("ava@gaia", "diary", "%0")] })
  // Ava holds no relation: of the factory's rows she is listed the one that names no account, and her own account's.
  const ava = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader, { relations: null }))
  assert.deepEqual(sessions(ava.rows), [null, "ava@gaia/diary"])
  assert.deepEqual(brief(ava.accounts), [["mia@gaia", undefined, undefined, true, 1], ["ava@gaia", "own", "Ava", true, 1]])
  // Mia holds no relation: her own seat lists her account, and nothing of Guillaume's.
  const mia = await cockpit.mergedListing(OWN, "terminals", sources(MIA, reader, { relations: null }))
  assert.deepEqual(sessions(mia.rows), ["mia@gaia/work", "mia@gaia/t8-other", null])
  assert.deepEqual(one(mia.rows, "mia@gaia/work").reach, { capability: "own", source: "seat", owner: "Mia" })
  assert.ok(!mia.accounts.some((a) => a.address === "guillaume@gaia"))
  assert.equal(rowsLib.linkedRow(mia.rows, FACTORY, { account: "guillaume@gaia", pane: "%0" }), undefined)
  // A request with no person is the service's own caller: the factory's listing as it was, and the wheel is not asked.
  const counter = { n: 0 }
  const nobody = await cockpit.mergedListing(OWN, "terminals", sources(null, reader, { counter }))
  assert.deepEqual(nobody.rows, OWN)
  assert.equal(nobody.resolved, false)
  assert.deepEqual(brief(nobody.accounts), [["mia@gaia", undefined, undefined, true, 3]])
  assert.equal(counter.n, 0)
  assert.deepEqual(reader.calls, ["terminals ava@gaia"])
})

test("Ava witnesses Mia's and Guillaume's sessions: each row says so, and her own account is hers", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0")] })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader))
  assert.deepEqual(sessions(rows), ["mia@gaia/work", "mia@gaia/t8-other", null, "guillaume@gaia/work"])
  assert.deepEqual(one(rows, "mia@gaia/work").reach, { capability: "session_witness", source: "relation", owner: "Mia" })
  assert.deepEqual(one(rows, "guillaume@gaia/work").reach, { capability: "session_witness", source: "relation", owner: "Guillaume" })
  // An account two persons claim (shared@gaia) is left out. One the fixture has no door to is named with its reason.
  assert.deepEqual(brief(accounts), [
    ["mia@gaia", "session_witness", "Mia", true, 3],
    ["ava@gaia", "own", "Ava", false, 0],
    ["guillaume@gaia", "session_witness", "Guillaume", true, 1],
    ["jgi@gaia", "session_witness", "Guillaume", false, 0],
  ])
})

test("a grant on one session lists that session alone, and governs it before the relation's wide grant", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "work", "%0"), row("guillaume@gaia", "other", "%1")] })
  const oneSession = relationsOf({}, { [GUILLAUME]: { "guillaume@gaia/work": "session_witness" } })
  const alone = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader, { relations: oneSession }))
  assert.deepEqual(sessions(alone.rows), [null, "guillaume@gaia/work"])
  assert.deepEqual(one(alone.rows, "guillaume@gaia/work").reach, { capability: "session_witness", source: "session grant", owner: "Guillaume" })
  assert.deepEqual(brief(alone.accounts).find((a) => a[0] === "guillaume@gaia"), ["guillaume@gaia", undefined, "Guillaume", true, 1])

  const both = relationsOf({ [GUILLAUME]: "session_witness" }, { [GUILLAUME]: { "guillaume@gaia/work": "session_full" } })
  const mixed = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader, { relations: both }))
  assert.deepEqual(one(mixed.rows, "guillaume@gaia/work").reach, { capability: "session_full", source: "session grant", owner: "Guillaume" })
  assert.deepEqual(one(mixed.rows, "guillaume@gaia/other").reach, { capability: "session_witness", source: "relation", owner: "Guillaume" })

  // The same on the factory's own account: one session of Mia's, and no other.
  const ofMia = relationsOf({}, { [MIA]: { "mia@gaia/work": "session_witness" } })
  const factoryOne = await cockpit.mergedListing(OWN, "terminals", sources(AVA, fixtureReader({}), { relations: ofMia }))
  assert.deepEqual(sessions(factoryOne.rows), ["mia@gaia/work", null])
})

test("a relation that names accounts lists those and no other, on any host, and the others are not read (jgwill/Miadi#1321)", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "private", "%0")], "jgi@gaia": [row("jgi@gaia", "work", "%0")], "jgi@hu": [row("jgi@hu", "work", "%0")] })
  // A person with no account anywhere, given witness on three accounts of two people. guillaume@gaia is not one of them.
  const STSEE = "node:human:test:stsee"
  const named = { [MIA]: { "mia@gaia": "session_witness" }, [GUILLAUME]: { "jgi@gaia": "session_witness", "jgi@hu": "session_witness", "jgi@eury": "session_witness" } }
  const viewer = (relations) => ({ ...sources(AVA, reader, { relations }), viewer: { id: STSEE, local_accounts: [] } })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", viewer(relationsOf({}, {}, named)))
  assert.deepEqual(sessions(rows), ["mia@gaia/work", "mia@gaia/t8-other", null, "jgi@gaia/work", "jgi@hu/work"])
  for (const key of ["mia@gaia/work", "jgi@gaia/work", "jgi@hu/work"]) assert.deepEqual([one(rows, key).reach.capability, one(rows, key).reach.source], ["session_witness", "relation"], key)
  assert.ok(!rows.some((r) => r.session_name === "private"))
  assert.ok(!accounts.some((a) => a.address === "guillaume@gaia"), "an account they hold nothing on is not named either")
  assert.deepEqual(reader.calls, ["terminals jgi@gaia", "terminals jgi@hu"])
  // What a relation says of an account governs before what it says of all of them.
  const mixed = await cockpit.mergedListing(OWN, "terminals", viewer(relationsOf({ [GUILLAUME]: "session_witness" }, {}, { [GUILLAUME]: { "jgi@hu": "session_full" } })))
  assert.deepEqual([one(mixed.rows, "jgi@hu/work").reach.capability, one(mixed.rows, "guillaume@gaia/private").reach.capability], ["session_full", "session_witness"])
})

test("an account this host observes gives witness at most, to its own holder too (jgwill/Miadi#1321)", async () => {
  const reader = { ...fixtureReader({ "jgi@hu": [row("jgi@hu", "work", "%0")] }), observeOnly: (account) => account.host === "hu" }
  const his = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  assert.deepEqual(one(his.rows, "jgi@hu/work").reach, { capability: "session_witness", source: "seat", owner: "Guillaume" })
  assert.equal(one(his.rows, "mia@gaia/work").reach.capability, "session_full")
  const mia = await cockpit.mergedListing(OWN, "terminals", sources(MIA, reader))
  assert.equal(one(mia.rows, "jgi@hu/work").reach.capability, "session_witness")
})

test("test 4, absence: a row with no account is never shown in another account's cockpit", async () => {
  // guillaume@gaia's daemon is older than the field for two panes, and one row names another account.
  const reader = fixtureReader({
    "guillaume@gaia": [row(null, "no-account", "%0"), row("guillaume@gaia", "named", "%1"), row("jgi@gaia", "misattributed", "%2"), row(null, "work", "%3")],
  })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  assert.deepEqual(sessions(rows.filter((r) => r.account?.user !== "mia" && r !== OWN[2])), ["guillaume@gaia/named"])
  assert.ok(!rows.some((r) => ["no-account", "misattributed"].includes(r.session_name)))
  assert.equal(accounts.find((a) => a.address === "guillaume@gaia").listed, 1)
  // In the cockpit of the account it runs in, the factory's, the row with no account stays where it was.
  assert.ok(rows.includes(OWN[2]))
  assert.equal(rowsLib.rowSessionKey(OWN[2]), null, "and it is attributed to nobody")
  assert.equal(rowsLib.paneRowKey(OWN[2], "%2"), "%2")
  // A row the factory's own reader returns under another account's name is not the factory's to list.
  const stray = await cockpit.mergedListing([...OWN, row("guillaume@gaia", "stray", "%9")], "terminals", sources(MIA, reader))
  assert.ok(!stray.rows.some((r) => r.session_name === "stray"))
})

test("an account two persons claim, or on an unconfigured host, is not read", async () => {
  const reader = fixtureReader({ "shared@gaia": [row("shared@gaia", "work", "%0")] })
  const { rows, accounts } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  assert.deepEqual(sessions(rows), ["mia@gaia/work", "mia@gaia/t8-other", null])
  assert.ok(!accounts.some((a) => a.address === "shared@gaia" || a.address === "guillaume@eury"))
  assert.deepEqual(reader.calls, [])
})

test("a configured worker resolves the same user and pane on two hosts independently", async () => {
  const reader = fixtureReader({ "jgi@gaia": [row("jgi@gaia", "work", "%0")], "jgi@hu": [row("jgi@hu", "work", "%0"), row("jgi@gaia", "wrong-host", "%9")] })
  const { rows } = await cockpit.mergedListing(OWN, "terminals", sources(GUILLAUME, reader))
  assert.ok(keys(rows).includes("jgi@gaia/work#%0"))
  assert.ok(keys(rows).includes("jgi@hu/work#%0"))
  assert.ok(!rows.some((r) => r.session_name === "wrong-host"))
  const shown = await cockpit.shownAccounts(sources(GUILLAUME, reader))
  const uri = "miadi-tmux://jgi@hu/work"
  assert.match(info.tmuxDoorAnswer(dsl.parseTmuxUri(uri), uri, true, shown).location, /account=jgi%40hu/)
  assert.ok(!(await cockpit.ownAccounts(sources(GUILLAUME, reader))).some((a) => a.host === "hu"))
  const witness = await cockpit.mergedListing(OWN, "terminals", sources(AVA, reader))
  assert.equal(one(witness.rows, "jgi@hu/work").reach.capability, "session_witness")
})

test("the wheel is asked once for a person's listing, and not at all for a request with no person", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [row("guillaume@gaia", "a", "%0"), row("guillaume@gaia", "b", "%1")], "jgi@gaia": [row("jgi@gaia", "c", "%0")] })
  const counter = { n: 0 }
  const { rows } = await cockpit.mergedListing(OWN, "context", sources(GUILLAUME, reader, { counter }))
  assert.equal(rows.length, OWN.length + 3)
  assert.equal(counter.n, 1)
  assert.deepEqual(reader.calls, ["context guillaume@gaia", "context jgi@gaia"])
  const mine = { n: 0 }
  await cockpit.mergedListing(OWN, "context", sources(MIA, reader, { counter: mine }))
  assert.equal(mine.n, 1)
  const nobody = { n: 0 }
  await cockpit.mergedListing(OWN, "context", sources(null, reader, { counter: nobody }))
  assert.equal(nobody.n, 0)
})

test("a session is started in one's own account: the own seat gives it, never a relation", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [], "ava@gaia": [] })
  assert.deepEqual(await cockpit.ownAccounts(sources(GUILLAUME, reader)), [at("guillaume@gaia")])
  // Mia holds full trust toward Guillaume: it starts nothing in his account. Her own account is the factory's.
  assert.deepEqual(await cockpit.ownAccounts(sources(MIA, reader)), [])
  assert.deepEqual(await cockpit.ownAccounts(sources(AVA, reader)), [at("ava@gaia")])
  assert.deepEqual(await cockpit.ownAccounts(sources(null, reader)), [])
})

test("a session on a team is offered in the accounts held and those of full trust, the service's own first (jgwill/Miadi#1301)", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [], "jgi@gaia": [], "ava@gaia": [], "shared@gaia": [] })
  const offered = async (who, options) => (await cockpit.teamAccounts(sources(who, reader, options))).map((a) => [a.address, a.owner, a.own, a.default])
  assert.deepEqual(await offered(GUILLAUME), [
    ["mia@gaia", "Mia", false, true],
    ["guillaume@gaia", "Guillaume", true, false],
    ["jgi@gaia", "Guillaume", true, false],
  ])
  assert.deepEqual(await offered(MIA), [
    ["mia@gaia", "Mia", true, true],
    ["guillaume@gaia", "Guillaume", false, false],
    ["jgi@gaia", "Guillaume", false, false],
  ])
  // A witness is offered none of the accounts she observes.
  assert.deepEqual(await offered(AVA), [["ava@gaia", "Ava", true, false]])
  // No relation, no account beside one's own. No person, the service's own alone.
  assert.deepEqual(await offered(GUILLAUME, { relations: null }), [
    ["guillaume@gaia", "Guillaume", true, false],
    ["jgi@gaia", "Guillaume", true, false],
  ])
  assert.deepEqual(await offered(null), [["mia@gaia", undefined, false, true]])
  // An account the door does not reach is not offered.
  assert.deepEqual((await cockpit.teamAccounts(sources(GUILLAUME, fixtureReader({ "jgi@gaia": [] })))).map((a) => a.address), ["mia@gaia", "jgi@gaia"])
})

test("the doors answer from what was resolved for the viewer, not from the account the service runs in", async () => {
  const reader = fixtureReader({ "guillaume@gaia": [] })
  const forGuillaume = await cockpit.shownAccounts(sources(GUILLAUME, reader))
  assert.deepEqual(forGuillaume, { factory: FACTORY, others: [at("guillaume@gaia")] })
  const forAva = await cockpit.shownAccounts(sources(AVA, reader))
  assert.deepEqual(forAva, { factory: FACTORY, others: [at("guillaume@gaia")] })
  // With no relation the factory's own account is not shown to them either.
  const avaAlone = await cockpit.shownAccounts(sources(AVA, reader, { relations: null }))
  assert.deepEqual(avaAlone, { factory: FACTORY, others: [], factoryHidden: true })
  assert.deepEqual(await cockpit.shownAccounts(sources(null, reader)), { factory: FACTORY, others: [] })

  const mine = dsl.parseTmuxUri("miadi-tmux://guillaume@gaia:l5-m3a-plain-shell-261202")
  const mias = dsl.parseTmuxUri("miadi-tmux://mia@gaia:work")
  assert.equal(info.cockpitShowsTmux(mine, forGuillaume), true)
  assert.equal(info.cockpitShowsTmux(mine, forAva), true)
  assert.equal(info.cockpitShowsTmux(mias, forAva), true)
  assert.equal(info.cockpitShowsTmux(mine, avaAlone), false)
  assert.equal(info.cockpitShowsTmux(mias, avaAlone), false)
  assert.equal(info.cockpitShowsTmux(dsl.parseTmuxUri("miadi-tmux://guillaume@eury:work"), forGuillaume), false)
  assert.equal(info.tmuxInfoOf(mine, { signedIn: true, shown: forGuillaume }).exists, true)
  assert.equal(info.tmuxInfoOf(mias, { signedIn: true, shown: avaAlone }).exists, false)
  // The other account's session opens with its account in the link; the factory's keeps the link it had.
  assert.deepEqual(info.tmuxDoorAnswer(mine, mine.uri, true, forGuillaume), { location: "/tide?mux=tmux&session=l5-m3a-plain-shell-261202&full=1&account=guillaume%40gaia" })
  assert.deepEqual(info.tmuxDoorAnswer(mias, mias.uri, true, forGuillaume), { location: "/tide?mux=tmux&session=work&full=1" })
  assert.match(info.tmuxDoorAnswer(mine, mine.uri, true, avaAlone).elsewhere, /does not show it/)
})
