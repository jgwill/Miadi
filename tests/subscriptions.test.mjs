/**
 * The agent subscriptions a person sees on /me (jgwill/Miadi#850): each once with the accounts that share
 * its limit, from the accounts whose sessions resolve to them and no other.
 *
 *   node --experimental-transform-types --test tests/subscriptions.test.mjs
 */

import { before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

let subs
let door
before(async () => {
  subs = await importRoute("lib/subscriptions.ts")
  door = await importRoute("lib/account-door.ts")
})
beforeEach(() => subs.forgetUsage())

const node = (id, name, ...users) => ({ id, type: "human", name, metadata: { kind: "person", role: "participant", status: "active", local_accounts: users.map((user) => ({ host: "test", user })) } })
const MIA = node("node:human:2:mia", "Mia", "mia")
const GUILLAUME = node("node:human:1:guillaume", "Guillaume", "jgi", "gmusic")
const AVA = node("node:human:3:ava", "Ava", "ava")
const ALL = [MIA, GUILLAUME, AVA]

const sources = (person, trusts = [], reachable = () => true) => ({
  viewer: person && { id: person.id, local_accounts: person.metadata.local_accounts },
  nodes: async () => ALL,
  relations: async () => ({ owners: () => trusts.map((p) => p.id), scoped: () => false, grantFor: (owner) => (trusts.some((p) => p.id === owner) ? { kind: "session_witness", scope: "all" } : null) }),
  factory: { host: "test", user: "mia" },
  reader: { reach: (account) => (reachable(account) ? { reachable: true } : { reachable: false, reason: "x" }), read: async () => ({ reachable: false, reason: "not read here" }) },
})

const claude = (key, used, at, more = {}) => ({ program: "claude", provider: "anthropic", title: "Claude Code", state: "signed-in", plan: "pro", shared_key: key, email: "someone@example.org", windows: [{ name: "5h", used_percent: used, resets_at: "2026-12-22T00:20:00+00:00" }], observed_at: at, ...more })
const TOLD = {
  mia: [claude("k-mia", 21, "2026-12-21T19:52:00+00:00")],
  jgi: [claude("k-one", 12, "2026-12-21T19:40:00+00:00"), { program: "codex", title: "Codex", state: "signed-out", connect: "codex login" }],
  gmusic: [claude("k-one", 16, "2026-12-21T19:52:00+00:00", { plan: "max_5x" })],
  ava: [],
}
const reader = (asked = []) => async (account, factory) => {
  asked.push([account.user, factory])
  if (!TOLD[account.user]) throw new Error("no answer")
  return JSON.stringify({ account, subscriptions: TOLD[account.user] })
}

test("accounts signed in with one subscription are one entry, with the newest use", async () => {
  const { subscriptions, notes } = await subs.subscriptionsFor(sources(GUILLAUME), reader())
  assert.equal(subscriptions.length, 1)
  assert.deepEqual(subscriptions[0].accounts, [{ address: "jgi@test", owner: "Guillaume", own: true, plan: "pro" }, { address: "gmusic@test", owner: "Guillaume", own: true, plan: "max_5x" }])
  assert.deepEqual([subscriptions[0].windows[0].used_percent, subscriptions[0].observed_at], [16, "2026-12-21T19:52:00+00:00"])
  assert.deepEqual(notes, [{ address: "jgi@test", owner: "Guillaume", own: true, connect: [{ title: "Codex", command: "codex login" }] }])
})

test("a person sees their own accounts and those they reach, and no account is read for anyone else", async () => {
  const asked = []
  const alone = await subs.subscriptionsFor(sources(AVA), reader(asked))
  assert.deepEqual([alone.subscriptions, alone.notes], [[], [{ address: "ava@test", owner: "Ava", own: true, none: true }]])
  assert.deepEqual(asked, [["ava", false]])
  const witness = await subs.subscriptionsFor(sources(AVA, [MIA]), reader())
  assert.deepEqual(witness.subscriptions.map((s) => s.accounts), [[{ address: "mia@test", owner: "Mia", own: false, plan: "pro" }]])
  const nobody = []
  assert.deepEqual(await subs.subscriptionsFor(sources(null), reader(nobody)), { subscriptions: [], notes: [] })
  assert.deepEqual(nobody, [])
})

test("nothing but what is shown leaves: no address of a person and no key", async () => {
  const said = JSON.stringify(await subs.subscriptionsFor(sources(GUILLAUME, [MIA]), reader()))
  assert.ok(!said.includes("example.org") && !said.includes("k-one") && !said.includes("k-mia"))
})

test("an account that does not answer, or that this host cannot reach, is named and hides no other", async () => {
  const broken = async (account, factory) => (account.user === "jgi" ? "not json" : reader()(account, factory))
  const { subscriptions, notes } = await subs.subscriptionsFor(sources(GUILLAUME), broken)
  assert.deepEqual(subscriptions.map((s) => s.accounts.map((a) => a.address)), [["gmusic@test"]])
  assert.deepEqual(notes, [{ address: "jgi@test", owner: "Guillaume", own: true, unread: true }])
  subs.forgetUsage()
  const away = await subs.subscriptionsFor(sources(GUILLAUME, [], (account) => account.user !== "gmusic"), reader())
  assert.ok(away.notes.some((n) => n.address === "gmusic@test" && n.unread))
})

test("a program that never answered is named, and the account's other subscription stays", async () => {
  const partly = async () => JSON.stringify({ subscriptions: [TOLD.mia[0], { program: "codex", title: "Codex", state: "unread", windows: [] }] })
  const { subscriptions, notes } = await subs.subscriptionsFor(sources(MIA), partly)
  assert.deepEqual(subscriptions.map((s) => s.title), ["Claude Code"])
  assert.deepEqual(notes, [{ address: "mia@test", owner: "Mia", own: true, unread_programs: ["Codex"] }])
})

test("an account whose tide has no usage yet is said to be older, not silent", async () => {
  const old = async (account, factory) => {
    if (account.user === "gmusic") throw new door.AccountDoorError("SSH gmusic@hu usage failed: No such command 'usage'", "failed")
    return reader()(account, factory)
  }
  const { notes } = await subs.subscriptionsFor(sources(GUILLAUME), old)
  assert.deepEqual(notes.find((n) => n.address === "gmusic@test"), { address: "gmusic@test", owner: "Guillaume", own: true, older: true })
})

test("an account is asked once a minute, however many pages ask", async () => {
  const asked = []
  await Promise.all([1, 2, 3].map(() => subs.subscriptionsFor(sources(MIA), reader(asked))))
  assert.deepEqual(asked, [["mia", true]])
})

test("a person who asks again has the programs asked once, not at every press", async () => {
  const asked = []
  const noting = async (account, factory, now) => { asked.push(now); return JSON.stringify({ subscriptions: TOLD.mia }) }
  await subs.subscriptionsFor(sources(MIA), noting)
  await subs.subscriptionsFor(sources(MIA), noting, true)
  await subs.subscriptionsFor(sources(MIA), noting, true)
  await subs.subscriptionsFor(sources(MIA), noting)
  assert.deepEqual(asked, [false, true])
})

test("the door asks an account's tide for its subscriptions with a fixed command", () => {
  assert.deepEqual(door.readArgv("ava", { verb: "usage" }), ["tide-read", "ava", "usage"])
  assert.deepEqual(door.readArgv("ava", { verb: "usage", now: true }), ["tide-read", "ava", "usage", "now"])
  assert.match(door.sshDoorCommand({ user: "jgi", host: "hu" }, door.readArgv("jgi", { verb: "usage", now: true })), /exec 'tide' 'usage' '--refresh' '--json'$/)
  assert.match(door.sshDoorCommand({ user: "jgi", host: "hu" }, door.readArgv("jgi", { verb: "usage" })), /exec 'tide' 'usage' '--json'$/)
})
