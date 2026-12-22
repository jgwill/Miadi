/**
 * Prepared sessions (jgwill/Miadi#1022): the rules of a record (lib/tide-prepared.ts) and its
 * store on disk (lib/tide-prepared-store.ts), on a temporary folder.
 *
 *   node --experimental-transform-types --test tests/tide-prepared.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const rules = await importRoute("lib/tide-prepared.ts")
const store = await importRoute("lib/tide-prepared-store.ts")

const LAUNCHES = ["miadia2", "claude"]
const MODELS = [{ id: "claude-fable-5-2", name: "Fable 5.2" }]
const GUILLAUME = "node:human:1:guillaume"
const OTHER = "node:human:2:other"
const good = {
  team: "T2",
  session: "t2-jerry-handle-events",
  folder: "/srv/miadi/episodes",
  launch: "miadia2",
  model: "claude-fable-5-2",
  remote: true,
  prompt: "Read the brief and do what its section 'The task' says.",
  note: "The handle for Gérico.",
  shown_to: [GUILLAUME],
}
const parsed = (over = {}) => rules.parsePreparedBody({ ...good, ...over }, LAUNCHES, MODELS)
const FACTORY = { kind: "writer token" }
const PERSON = { kind: "person", id: GUILLAUME, name: "Guillaume" }

let base
let dir
let roots

before(() => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "tide-prepared-"))
  dir = path.join(base, "factory", "prepared-sessions")
  roots = [path.join(base, "served")]
  fs.mkdirSync(roots[0], { recursive: true })
})
after(() => fs.rmSync(base, { recursive: true, force: true }))

test("a body is read as given, with the rules of a start", () => {
  assert.deepEqual(parsed().input, good)
  assert.equal(parsed({ session: "t2 jerry handle" }).input.session, "t2-jerry-handle")
  assert.equal(parsed({ note: "  two\n lines  " }).input.note, "two lines")
  assert.equal(parsed({ note: "" }).input.note, null)
  assert.deepEqual(parsed({ shown_to: [GUILLAUME, GUILLAUME, OTHER] }).input.shown_to, [GUILLAUME, OTHER])
  assert.deepEqual(parsed({ shown_to: undefined }).input.shown_to, [])
  assert.deepEqual(parsed({ launch: null, model: null, prompt: null, remote: true }).input, { ...good, launch: null, model: null, prompt: null, remote: false })
})

test("what would reach a shell is a name of a list, never text", () => {
  assert.match(parsed({ launch: "miadia2 --model x; id" }).error, /This host starts/)
  assert.match(parsed({ launch: "bash -c id" }).error, /This host starts/)
  assert.match(parsed({ model: "claude-fable-5-2; id" }).error, /model must be one of/)
  assert.match(parsed({ model: "$(id)" }).error, /model must be one of/)
  assert.match(parsed({ launch: null, model: "claude-fable-5-2", prompt: null }).error, /A model needs an agent/)
  assert.match(parsed({ launch: null, model: null }).error, /A first prompt needs an agent/)
})

test("a name, a folder, a team, a note and the people it is shown to are refused when they are not what they say", () => {
  assert.match(parsed({ team: "T 2" }).error, /team/)
  assert.match(parsed({ session: "-leading" }).error, /session's name/)
  assert.match(parsed({ session: "a:b" }).error, /session's name/)
  assert.match(parsed({ session: "" }).error, /session's name/)
  assert.match(parsed({ session: "x".repeat(195) }).error, /session's name/)
  assert.match(parsed({ folder: "relative/path" }).error, /full path/)
  assert.match(parsed({ folder: "/a/#{x}" }).error, /cannot hold #/)
  assert.match(parsed({ prompt: "x".repeat(100_001) }).error, /longer than/)
  assert.match(parsed({ note: "n".repeat(501) }).error, /note is longer/)
  assert.match(parsed({ shown_to: "everyone" }).error, /shown_to is a list/)
  assert.match(parsed({ shown_to: ["../x y"] }).error, /person ids/)
  assert.match(parsed({ shown_to: Array.from({ length: 51 }, (_, i) => `p${i}`) }).error, /at most 50/)
})

test("a record is shown to the people it names and to whoever prepared it, and to nobody else", () => {
  const byFactory = { prepared_by: FACTORY, shown_to: [GUILLAUME] }
  const byPerson = { prepared_by: PERSON, shown_to: [] }
  assert.equal(rules.seesPrepared(byFactory, { person: GUILLAUME }), true)
  assert.equal(rules.seesPrepared(byFactory, { person: OTHER }), false)
  assert.equal(rules.seesPrepared(byFactory, { writer: true }), true)
  assert.equal(rules.seesPrepared(byFactory, null), false)
  assert.equal(rules.seesPrepared(byPerson, { person: GUILLAUME }), true)
  assert.equal(rules.seesPrepared(byPerson, { person: OTHER }), false)
  // Software holding the writer token is not shown what a person prepared.
  assert.equal(rules.seesPrepared(byPerson, { writer: true }), false)
})

test("whoever prepared it withdraws it, or an admin it is shown to", () => {
  const record = { prepared_by: { kind: "person", id: OTHER, name: "Other" }, shown_to: [GUILLAUME] }
  assert.equal(rules.mayWithdrawPrepared(record, { person: OTHER }), true)
  assert.equal(rules.mayWithdrawPrepared(record, { person: GUILLAUME }), false)
  assert.equal(rules.mayWithdrawPrepared(record, { person: GUILLAUME }, true), true)
  // An admin it is not shown to does not see it, so does not withdraw it.
  assert.equal(rules.mayWithdrawPrepared(record, { person: "node:human:3:admin" }, true), false)
  assert.equal(rules.mayWithdrawPrepared({ prepared_by: FACTORY, shown_to: [GUILLAUME] }, { writer: true }), true)
  assert.equal(rules.mayWithdrawPrepared(record, { writer: true }), false)
  assert.equal(rules.mayWithdrawPrepared(record, null), false)
})

test("the form is filled from a record, and a launcher this host no longer offers becomes the host's first", () => {
  const record = { ...good, id: "0".repeat(32) }
  assert.deepEqual(rules.startValuesOf(record, LAUNCHES), { account: "", team: "T2", typed: "t2-jerry-handle-events", folder: "/srv/miadi/episodes", folderTouched: true, launch: "miadia2", model: "claude-fable-5-2", remote: true, codeMode: false, prompt: good.prompt })
  // A record names no account: the one the person chose stays (jgwill/Miadi#1301).
  assert.equal(rules.startValuesOf(record, LAUNCHES, "jgi@gaia").account, "jgi@gaia")
  assert.equal(rules.startValuesOf({ ...record, launch: "gone" }, LAUNCHES).launch, "")
  assert.equal(rules.startValuesOf({ ...record, launch: null, model: null, prompt: null }, LAUNCHES).launch, "__shell__")
  assert.equal(rules.startValuesOf({ ...record, model: "x; id" }, LAUNCHES).model, "")
})

test("the link carries the id and nothing of the record", () => {
  const id = "0123456789abcdef0123456789abcdef"
  assert.equal(rules.preparedHref(id), `/tide?view=new&prepared=${id}`)
})

test("a record is kept in a folder and a file no other account reads, under an id nobody guesses", () => {
  const record = store.createPrepared(dir, parsed().input, FACTORY, { roots, now: new Date("2026-11-14T23:00:00Z") })
  assert.match(record.id, /^[0-9a-f]{32}$/)
  assert.equal(record.state, "waiting")
  assert.equal(record.created_at, "2026-11-14T23:00:00.000Z")
  assert.deepEqual(record.prepared_by, FACTORY)
  assert.equal(fs.statSync(dir).mode & 0o777, 0o700)
  assert.equal(fs.statSync(path.join(dir, `${record.id}.json`)).mode & 0o777, 0o600)
  assert.equal(fs.statSync(path.join(dir, "ledger.jsonl")).mode & 0o777, 0o600)
  assert.deepEqual(store.readPrepared(dir, record.id, { roots }), record)
  const ids = new Set(Array.from({ length: 200 }, () => store.newPreparedId()))
  assert.equal(ids.size, 200)
})

test("an id that is not one reads nothing, and never a file outside the folder", () => {
  fs.writeFileSync(path.join(base, "factory", "secret.json"), JSON.stringify({ id: "../secret", prompt: "private" }))
  for (const bad of ["../secret", "..%2Fsecret", "secret", "", "0".repeat(31), "G".repeat(32)]) {
    assert.equal(store.readPrepared(dir, bad, { roots }), null, bad)
  }
  assert.equal(store.readPrepared(dir, "f".repeat(32), { roots }), null)
})

test("the list is every record, the newest first, and the row has no prompt", () => {
  const second = store.createPrepared(dir, parsed({ session: "t2-second" }).input, PERSON, { roots, now: new Date("2026-11-14T23:05:00Z") })
  const all = store.listPrepared(dir, { roots })
  assert.equal(all.length, 2)
  assert.equal(all[0].id, second.id)
  const row = rules.preparedRow(all[0])
  assert.equal("prompt" in row, false)
  assert.equal(row.prompt_bytes, Buffer.byteLength(good.prompt))
  assert.deepEqual(store.listPrepared(path.join(base, "nothing-here"), { roots }), [])
})

test("a start marks the record once and writes one ledger line saying who started what", () => {
  const record = store.createPrepared(dir, parsed({ session: "t2-to-start" }).input, FACTORY, { roots })
  const started = store.markPreparedStarted(dir, record.id, { by: PERSON, session: "t2-to-start-2611142300", pane: "%7" }, { roots, now: new Date("2026-11-15T04:00:00Z") })
  assert.equal(started.state, "started")
  assert.deepEqual(started.started, { at: "2026-11-15T04:00:00.000Z", by: PERSON, session: "t2-to-start-2611142300", pane: "%7" })
  assert.equal(store.readPrepared(dir, record.id, { roots }).state, "started")
  // It no longer waits: a withdrawal does nothing.
  assert.equal(store.withdrawPrepared(dir, record.id, PERSON, { roots }), null)
  const lines = fs.readFileSync(path.join(dir, "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  const mine = lines.filter((l) => l.id === record.id)
  assert.deepEqual(mine.map((l) => l.act), ["prepared", "started"])
  assert.deepEqual(mine[1], { at: "2026-11-15T04:00:00.000Z", act: "started", id: record.id, team: "T2", session: "t2-to-start", by: PERSON, as: "t2-to-start-2611142300", pane: "%7" })
  assert.equal(store.markPreparedStarted(dir, "f".repeat(32), { by: PERSON, session: "x", pane: null }, { roots }), null)
})

test("a withdrawal keeps the file, says who withdrew it, and happens once", () => {
  const record = store.createPrepared(dir, parsed({ session: "t2-to-withdraw" }).input, PERSON, { roots })
  const withdrawn = store.withdrawPrepared(dir, record.id, PERSON, { roots, now: new Date("2026-11-15T05:00:00Z") })
  assert.equal(withdrawn.state, "withdrawn")
  assert.deepEqual(withdrawn.withdrawn, { at: "2026-11-15T05:00:00.000Z", by: PERSON })
  assert.equal(fs.existsSync(path.join(dir, `${record.id}.json`)), true)
  assert.equal(store.withdrawPrepared(dir, record.id, PERSON, { roots }), null)
})

test("the ledger never holds a prompt", () => {
  const text = fs.readFileSync(path.join(dir, "ledger.jsonl"), "utf8")
  assert.equal(text.includes("Read the brief"), false)
  assert.equal(text.includes("prompt"), false)
})

test("a folder under a root the viewer serves is refused, a symbolic link into one included", () => {
  const served = path.join(roots[0], "prepared-sessions")
  assert.throws(() => store.createPrepared(served, parsed().input, FACTORY, { roots }), /under a root the viewer serves/)
  assert.throws(() => store.listPrepared(served, { roots }), /under a root the viewer serves/)
  assert.throws(() => store.readPrepared(served, "0".repeat(32), { roots }), /under a root the viewer serves/)
  assert.equal(fs.existsSync(served), false)
  const link = path.join(base, "looks-private")
  fs.symlinkSync(roots[0], link)
  assert.throws(() => store.createPrepared(path.join(link, "store"), parsed().input, FACTORY, { roots }), /under a root the viewer serves/)
  assert.deepEqual(store.viewRootsHolding(dir, roots), [])
})

test("the folder is the factory's own unless the host names another, and the viewer's roots are read as the viewer reads them", () => {
  assert.equal(store.preparedDir({}), "/srv/miadi/factory/prepared-sessions")
  assert.equal(store.preparedDir({ MIADI_FACTORY_DIR: "/data/factory" }), "/data/factory/prepared-sessions")
  assert.equal(store.preparedDir({ MIADI_TIDE_PREPARED_DIR: "/private/prepared" }), "/private/prepared")
  assert.deepEqual(store.viewRoots({ MIADI_VIEW_ROOTS: "/a:/b" }, base), ["/a", "/b"])
  assert.deepEqual(store.viewRoots({ INQUIRY_ROOT: "/inq" }, base), [base, "/inq"])
  const here = store.viewRoots({}, process.cwd())
  assert.equal(here[0], process.cwd())
  assert.equal(here.includes("/srv/miadi/episodes/miadi-chronicle"), true)
  // On this host, the default folder is outside every root.
  assert.deepEqual(store.viewRootsHolding(store.preparedDir({}), here), [])
})
