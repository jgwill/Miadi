/**
 * The drafts shown to me (rispecs/events/02-drafts-followed-from-another-host.spec.md, S2;
 * jgwill/Miadi#1054): the real route handler under app/api/tide/drafts/shown/, over the readers
 * store on a temporary folder. The identity, the wheel and tide are the same stubs as
 * tests/tide-draft-readers-route.test.mjs: no real person is named and no real draft is read.
 *
 *   node --experimental-transform-types --test tests/tide-drafts-shown-route.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-readers-api-access.mjs",
    "@/lib/session-gate": "session-gate-open.mjs",
    "@/lib/session-reach": "session-reach-none.mjs",
    "@/lib/identity": "tide-readers-identity.mjs",
    "@/lib/api-gate": "tide-prepared-api-gate.mjs",
    "@/lib/wheel": "tide-readers-wheel.mjs",
    "@/lib/ceremony-access": "tide-readers-ceremony-access.mjs",
    "@medicine-wheel/community-identity": "tide-readers-community-identity.mjs",
    "@miadi/tide": "tide-readers-tide.mjs",
  },
})

const AUTHOR = { id: "node:human:1:author", name: "The author", role: "admin", tier: "write" }
const READER = { id: "node:human:2:reader", name: "A reader", role: "participant", tier: null, seats: [] }
const SECOND = { id: "node:human:3:second", name: "A second reader", role: "participant", tier: "read" }

const ID = "67b359483b7d"
const OTHER = "1234567890ab"
const GONE = "fedcba987654"
const SECRET = "the words of an unsent draft never leave the author's host"
const draft = (over = {}) => ({
  id: ID,
  subject: `draft:${over.id ?? ID}`,
  state: "ready",
  kind: "mctgo",
  pane: "mctgo-2611130417:0.0",
  team: "T8",
  target_session: "t8-loomino-cockpit-2611130417",
  session_id: "ae94a9f4-dd48-4bd5-89d4-f7706ffd5e37",
  labels: { paths: ["/a/src/Miadi/app/tide"], addresses: ["miadi-chronicle://548"], packages: ["@miadi/chronicle-tui"], issues: ["jgwill/Miadi#1054"], team: "T8" },
  version: 3,
  changed_at: "2026-11-14T10:00:00+00:00",
  closed_at: null,
  text: SECRET,
  ...over,
})

globalThis.__readersTest = {
  people: Object.fromEntries([AUTHOR, READER, SECOND].map((p) => [p.id, p])),
  ceremonies: {},
  drafts: [draft(), draft({ id: OTHER, target_session: "t2-other-2611140900", changed_at: "2026-11-14T09:00:00+00:00" }), draft({ id: GONE })],
  words: { [ID]: SECRET },
  wordsRead: [],
}

let base
let readers
let implication
let shown

const as = (who) => (who ? { "x-test-person": who.id } : {})
const req = (url, { method = "GET", who = null, body } = {}) =>
  new Request(`http://miadi.test${url}`, {
    method,
    headers: { ...as(who), ...(body === undefined ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const ctx = (id) => ({ params: Promise.resolve({ id }) })
const call = async (handler, request, context) => {
  const r = await handler(request, context)
  return { status: r.status, body: await r.json() }
}
const show = (person, id = ID) => call(readers.POST, req(`/api/tide/drafts/${id}/readers`, { method: "POST", who: AUTHOR, body: { person } }), ctx(id))
const list = (who, since) => {
  const url = `/api/tide/drafts/shown${since ? `?since=${encodeURIComponent(since)}` : ""}`
  const request = req(url, { who })
  // The route reads its query from NextRequest's nextUrl.
  request.nextUrl = new URL(request.url)
  return call(shown.GET, request)
}

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "tide-drafts-shown-"))
  process.env.MIADI_TIDE_DRAFT_READERS_DIR = path.join(base, "draft-readers")
  process.env.MIADI_TIDE_PREPARED_DIR = path.join(base, "prepared")
  process.env.MIADI_VIEW_ROOTS = path.join(base, "served")
  process.env.MIADI_DRAFTS_AUTHOR = AUTHOR.id
  readers = await importRoute("app/api/tide/drafts/[id]/readers/route.ts")
  implication = await importRoute("app/api/tide/drafts/[id]/implication/route.ts")
  shown = await importRoute("app/api/tide/drafts/shown/route.ts")
})
after(() => fs.rmSync(base, { recursive: true, force: true }))

test("a reader with nothing shown gets an empty list, and no one unnamed gets anything", async () => {
  assert.equal((await list(null)).status, 401)
  const empty = await list(READER)
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.body.drafts, [])
})

test("the drafts shown to me, newest change first, by their relations only", async () => {
  assert.equal((await show(READER.id)).status, 200)
  assert.equal((await show(READER.id, OTHER)).status, 200)
  assert.equal((await show(SECOND.id, OTHER)).status, 200)
  const mine = await list(READER)
  assert.equal(mine.status, 200)
  assert.deepEqual(
    mine.body.drafts.map((d) => [d.draft.id, d.shown_by, d.may_ask, d.request]),
    [
      [OTHER, AUTHOR.name, true, null],
      [ID, AUTHOR.name, true, null],
    ],
    "the showing is newer than both drafts' changes, so the one shown last comes first",
  )
  const one = mine.body.drafts.find((d) => d.draft.id === ID)
  assert.deepEqual(one.draft.labels, { addresses: ["miadi-chronicle://548"], packages: ["@miadi/chronicle-tui"] })
  assert.equal(one.draft.target_session, "t8-loomino-cockpit-2611130417")
  const sent = JSON.stringify(mine.body)
  for (const never of [SECRET, "mctgo-2611130417", "ae94a9f4", "/a/src/Miadi", "jgwill/Miadi#1054"]) {
    assert.equal(sent.includes(never), false, `the list carries ${never}`)
  }
  assert.deepEqual((await list(SECOND)).body.drafts.map((d) => d.draft.id), [OTHER], "each reader sees only what is shown to them")
  assert.equal(globalThis.__readersTest.wordsRead.length, 0, "no draft's words were read")
})

test("since the cursor: nothing until something changes, then only what changed", async () => {
  const first = await list(READER)
  const quiet = await list(READER, first.body.cursor)
  assert.deepEqual(quiet.body.drafts, [])
  assert.equal(quiet.body.cursor, first.body.cursor, "the cursor stays where it was")

  assert.equal((await call(implication.POST, req(`/api/tide/drafts/${ID}/implication`, { method: "POST", who: READER }), ctx(ID))).status, 200)
  const asked = await list(READER, first.body.cursor)
  assert.deepEqual(asked.body.drafts.map((d) => [d.draft.id, d.request?.state, d.may_ask]), [[ID, "asked", false]])
  assert.notEqual(asked.body.cursor, first.body.cursor)
})

test("a draft tide no longer holds is answered as withdrawn, with no relation, once past the cursor it is not answered again", async () => {
  assert.equal((await show(READER.id, GONE)).status, 200)
  const before = await list(READER)
  globalThis.__readersTest.drafts = globalThis.__readersTest.drafts.filter((d) => d.id !== GONE)
  const now = await list(READER)
  const gone = now.body.drafts.find((d) => d.draft.id === GONE)
  assert.equal(gone.draft.state, "withdrawn")
  assert.equal(gone.draft.preparing, false)
  assert.deepEqual(gone.draft.labels, {})
  assert.ok(before.body.drafts.some((d) => d.draft.id === GONE))
  assert.equal((await list(READER, now.body.cursor)).body.drafts.length, 0)
})

test("the author lists what they showed to anyone, as a preview that asks nothing", async () => {
  const preview = await list(AUTHOR)
  assert.equal(preview.status, 200)
  assert.equal(preview.body.preview, true)
  assert.deepEqual(preview.body.drafts.map((d) => d.draft.id).sort(), [GONE, ID, OTHER].sort())
  assert.ok(preview.body.drafts.every((d) => d.may_ask === false && d.request === null))
})
