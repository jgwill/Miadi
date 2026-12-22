/**
 * A draft shown to one reader, and what that reader asks (jgwill/Miadi#1023): the rules
 * (lib/tide-draft-readers.ts), the store on a temporary folder (lib/tide-draft-readers-store.ts)
 * and the real route handlers under app/api/tide/drafts/. The identity, the wheel and tide are
 * stubs: no real person is named and no real draft is read.
 *
 * The rule under test above all others: none of a draft's words, its pane, its paths, its
 * repositories or its issues reaches a reader, and none of its words is kept in the store.
 *
 *   node --experimental-transform-types --test tests/tide-draft-readers-route.test.mjs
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
// A reader whose role reads nothing through the API: the record alone lets them in.
const READER = { id: "node:human:2:reader", name: "A reader", role: "participant", tier: null, seats: ["2391ad4f-6dbb-4823-bcda-a784c3dae857"] }
const SECOND = { id: "node:human:3:second", name: "A second reader", role: "participant", tier: "read" }
const ADMIN = { id: "node:human:4:admin", name: "Another admin", role: "admin", tier: "write" }
const GONE = { id: "node:human:5:gone", name: "Someone who left", role: "participant", tier: null, status: "deactivated" }

const ID = "67b359483b7d"
const CLOSED = "aaaaaaaaaaaa"
const SHELL = "bbbbbbbbbbbb"
const SECRET = "the cockpit must unfold the loom before anyone names a model for the mino seat tonight"
const CEREMONY_SEATED = "miadi-ceremony://2391ad4f-6dbb-4823-bcda-a784c3dae857"
const CEREMONY_OTHER = "miadi-ceremony://cbb43f10-d71e-491d-bcf9-af7fb1141c79"
const CAPABILITY = "miadi-capability://jgwill/Miadi/package/@miadi/episode-ui"
const draft = (over = {}) => ({
  id: ID,
  subject: `draft:${ID}`,
  state: "ready",
  kind: "mctgo",
  pane: "mctgo-2611130417-t8-loomino-cockpit:0.0",
  team: "T8",
  target_session: "t8-loomino-cockpit-2611130417",
  session_id: "ae94a9f4-dd48-4bd5-89d4-f7706ffd5e37",
  labels: {
    paths: ["/a/src/Miadi/packages/episode-ui"],
    packages: ["@miadi/episode-ui"],
    repositories: ["jgwill/medicine-wheel"],
    addresses: ["miadi-chronicle://568", CEREMONY_SEATED, CEREMONY_OTHER],
    issues: ["jgwill/Miadi#691"],
    capabilities: [CAPABILITY, "not a capability address"],
    team: "T8",
  },
  completion: ["a single quote closed"],
  version: 5,
  chars: 1453,
  in_view: false,
  reason: "out of view",
  send_at: null,
  scheduler: "judged",
  window_seconds: 3600,
  opened_at: "2026-11-13T09:17:35.709379+00:00",
  changed_at: "2026-11-14T10:07:58.100094+00:00",
  closed_at: null,
  text: SECRET, // tide never lists it; were it to, no reader may receive it
  ...over,
})

globalThis.__readersTest = {
  people: Object.fromEntries([AUTHOR, READER, SECOND, ADMIN, GONE].map((p) => [p.id, p])),
  ceremonies: {
    "2391ad4f-6dbb-4823-bcda-a784c3dae857": { id: "2391ad4f-6dbb-4823-bcda-a784c3dae857", participants: [] },
    "cbb43f10-d71e-491d-bcf9-af7fb1141c79": { id: "cbb43f10-d71e-491d-bcf9-af7fb1141c79", participants: [] },
  },
  drafts: [draft(), draft({ id: CLOSED, state: "withdrawn", closed_at: "2026-11-14T11:00:00+00:00" }), draft({ id: SHELL, kind: "shell", labels: {} })],
  words: { [ID]: SECRET },
  wordsRead: [],
}

let base
let rules
let store
let readers
let reader
let implication
let one
let all
let listing
let shown
let missionStore
let createMission
let missionRead

const as = (who) => (who === "writer" ? { "x-test-writer": "1" } : who ? { "x-test-person": who.id } : {})
const req = (url, { method = "GET", who = null, body, headers = {} } = {}) =>
  new Request(`http://miadi.test${url}`, {
    method,
    headers: { ...as(who), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const ctx = (id, request) => ({ params: Promise.resolve(request ? { id, request } : { id }) })
const call = async (handler, request, context) => {
  const r = await handler(request, context)
  return { status: r.status, body: await r.json() }
}
const show = (who, person, id = ID, headers) => call(readers.POST, req(`/api/tide/drafts/${id}/readers`, { method: "POST", who, body: { person }, headers }), ctx(id))
const view = (who, id = ID) => call(reader.GET, req(`/api/tide/drafts/${id}/reader`, { who }), ctx(id))
const ask = (who, id = ID) => call(implication.POST, req(`/api/tide/drafts/${id}/implication`, { method: "POST", who }), ctx(id))
const act = (who, request, body, id = ID) => call(one.POST, req(`/api/tide/drafts/${id}/implication/${request}`, { method: "POST", who, body }), ctx(id, request))
const dir = () => process.env.MIADI_TIDE_DRAFT_READERS_DIR
const ledger = () => fs.readFileSync(path.join(dir(), "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
const kept = () => fs.readdirSync(dir()).map((name) => fs.readFileSync(path.join(dir(), name), "utf8")).join("\n")
const prepared = (id) => JSON.parse(fs.readFileSync(path.join(process.env.MIADI_TIDE_PREPARED_DIR, `${id}.json`), "utf8"))

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "tide-draft-readers-"))
  process.env.MIADI_TIDE_DRAFT_READERS_DIR = path.join(base, "draft-readers")
  process.env.MIADI_TIDE_PREPARED_DIR = path.join(base, "prepared")
  process.env.MIADI_MISSION_DRAFTS_DIR = path.join(base, "mission-drafts")
  process.env.MIADI_VIEW_ROOTS = path.join(base, "served")
  process.env.MIADI_DRAFTS_AUTHOR = AUTHOR.id
  // The models a session starts on, beside the teams list (lib/factory-models.ts).
  process.env.MIADI_TEAMS_FILE = path.join(base, "teams.json")
  fs.writeFileSync(path.join(base, "models.json"), JSON.stringify({ models: [{ id: "claude-opus-5-6", name: "Opus 5.6" }, { id: "claude-fable-5-2", name: "Fable 5.2" }] }))
  rules = await importRoute("lib/tide-draft-readers.ts")
  store = await importRoute("lib/tide-draft-readers-store.ts")
  readers = await importRoute("app/api/tide/drafts/[id]/readers/route.ts")
  reader = await importRoute("app/api/tide/drafts/[id]/reader/route.ts")
  implication = await importRoute("app/api/tide/drafts/[id]/implication/route.ts")
  one = await importRoute("app/api/tide/drafts/[id]/implication/[request]/route.ts")
  all = await importRoute("app/api/tide/drafts/implications/route.ts")
  listing = await importRoute("app/api/tide/drafts/route.ts")
  shown = await importRoute("app/api/tide/drafts/shown/route.ts")
  missionStore = await importRoute("lib/mission-drafts.ts")
  createMission = await importRoute("app/api/tide/drafts/[id]/mission/route.ts")
  missionRead = await importRoute("app/api/missions/drafts/[id]/route.ts")
})
after(() => fs.rmSync(base, { recursive: true, force: true }))

test("a parked mission reaches its current circle seats through all three doors (#1274)", async () => {
  const id = "127400000000"
  const circle = "node:circle:12:design"
  const otherCircle = "node:circle:12:other"
  const human = { id: "node:human:12:human", name: "Human reader", tier: null }
  const agent = { id: "node:agent:12:agent", name: "Agent reader", tier: null }
  const runtime = globalThis.__readersTest
  Object.assign(runtime.people, { [human.id]: human, [agent.id]: agent })
  runtime.circles = { [circle]: { id: circle, name: "Design Circle" }, [otherCircle]: { id: otherCircle, name: "Other Circle" } }
  const membership = (person) => ({ from_id: person.id, to_id: circle, relationship_type: "member_of" })
  runtime.circleSeats = [AUTHOR, human, agent].map(membership)
  const row = draft({ id, state: "parked" })
  runtime.drafts.push(row)
  const change = (who, method, body) => call(readers[method], req(`/api/tide/drafts/${id}/readers`, { method, who, body }), ctx(id))
  const listed = async (who) => {
    const request = req("/api/tide/drafts/shown", { who })
    request.nextUrl = new URL(request.url)
    return (await call(shown.GET, request)).body.drafts.find((x) => x.draft.id === id)
  }
  const create = (who, version) => call(createMission.POST, req(`/api/tide/drafts/${id}/mission`, { method: "POST", who, body: { version } }), ctx(id))
  const read = (who, ref) => call(missionRead.GET, req(`/api/missions/drafts/${ref}`, { who }), ctx(ref))
  try {
    assert.equal((await change(ADMIN, "POST", { circle })).status, 403)
    assert.equal((await change(AUTHOR, "POST", { circle: otherCircle })).status, 403)
    assert.equal((await change(AUTHOR, "POST", { circle, person: agent.id })).status, 400)
    assert.equal((await change(AUTHOR, "POST", { circle })).body.added, true)
    assert.equal((await change(AUTHOR, "POST", { circle })).body.added, false)
    for (const member of [human, agent]) {
      const direct = await view(member, id)
      assert.equal(direct.status, 200)
      assert.deepEqual((await listed(member)).draft, direct.body.draft)
      assert.equal(direct.body.draft.id, id)
      assert.equal(JSON.stringify(direct.body).includes(SECRET), false)
      assert.equal((await ask(member, id)).status, 200)
    }
    assert.equal((await view(ADMIN, id)).status, 404)
    assert.equal(await listed(ADMIN), undefined)
    assert.equal((await ask(ADMIN, id)).status, 404)

    assert.deepEqual(missionStore.draftMissionViews(AUTHOR.id), [])
    assert.equal((await create(agent, row.version)).status, 403)
    assert.equal((await create(AUTHOR, row.version - 1)).status, 409)
    const created = await create(AUTHOR, row.version)
    assert.equal(created.status, 201)
    const mission = created.body.mission
    assert.match(mission.id, /^mission:[0-9a-f]{32}$/)
    assert.deepEqual(mission.terminal_draft, { id, version: row.version })
    assert.equal(mission.state, "draft")
    assert.equal((await read(AUTHOR, mission.id)).status, 200)
    assert.equal((await read(human, mission.id)).status, 404)
    assert.deepEqual(missionStore.draftMissionViews(agent.id), [])
    assert.equal(missionStore.draftMissionViews(AUTHOR.id)[0].id, mission.id)

    row.version += 1
    assert.equal((await view(agent, id)).body.draft.version, row.version)
    assert.deepEqual((await create(AUTHOR, row.version - 1)).body, { mission, created: false })
    assert.equal((await create(AUTHOR, row.version)).status, 409)
    assert.equal((await change(AUTHOR, "POST", { person: human.id })).status, 200)
    runtime.wheelUnavailable = true
    assert.equal((await view(agent, id)).status, 404)
    assert.equal((await view(human, id)).status, 200)
    runtime.wheelUnavailable = false
    runtime.circleSeats = runtime.circleSeats.filter((seat) => seat.from_id !== agent.id)
    assert.equal((await view(agent, id)).status, 404)
    assert.equal(await listed(agent), undefined)
    assert.equal((await ask(agent, id)).status, 404)
    runtime.circleSeats.push(membership(agent))
    assert.equal((await change(AUTHOR, "DELETE", { circle })).body.removed, true)
    assert.equal((await view(agent, id)).status, 404)
    assert.equal(await listed(agent), undefined)
    assert.equal((await ask(agent, id)).status, 404)
    assert.equal((await view(human, id)).status, 200)
    assert.ok(await listed(human))
    row.state = "launching"
    assert.equal((await view(human, id)).body.draft.preparing, false)
    row.state = "started"
    assert.equal((await view(human, id)).body.draft.state, "started")
    assert.deepEqual((await read(AUTHOR, mission.id)).body, { mission })
    assert.equal(missionStore.draftMissionViews(AUTHOR.id)[0].status, "draft")
  } finally {
    runtime.drafts = runtime.drafts.filter((entry) => entry.id !== id)
    runtime.circleSeats = []
    runtime.wheelUnavailable = false
    // This suite also asserts audit entries for its original fixtures.
    fs.rmSync(dir(), { recursive: true, force: true })
  }
})

test("only the author of a draft shows it, to an active person, from this site", async () => {
  assert.equal((await show(null, READER.id)).status, 401)
  assert.equal((await show("writer", READER.id)).status, 401) // the writer token names nobody
  assert.equal((await show(ADMIN, READER.id)).status, 403) // an admin who is not its author
  assert.equal((await show(READER, READER.id)).status, 403)
  assert.equal((await show(AUTHOR, READER.id, ID, { "sec-fetch-site": "cross-site" })).status, 403)
  assert.equal((await show(AUTHOR, "gerico")).status, 400)
  assert.equal((await show(AUTHOR, READER.id, "cccccccccccc")).status, 404)
  assert.equal((await show(AUTHOR, READER.id, SHELL)).status, 400)
  assert.equal((await show(AUTHOR, "node:human:9:nobody")).status, 404)
  assert.equal((await show(AUTHOR, GONE.id)).status, 404)
  assert.equal(fs.existsSync(dir()), false, "nothing was kept by a refusal")

  const shown = await show(AUTHOR, READER.id)
  assert.equal(shown.status, 200)
  assert.equal(shown.body.added, true)
  assert.equal(shown.body.path, `/drafts/${ID}`)
  assert.deepEqual(shown.body.shown_to.map((s) => [s.person, s.name, s.by.id]), [[READER.id, READER.name, AUTHOR.id]])
  assert.equal((await show(AUTHOR, READER.id)).body.added, false)
  assert.deepEqual(ledger().map((l) => [l.act, l.draft, l.to]), [["shown", ID, READER.id]])
  assert.equal(fs.statSync(dir()).mode & 0o777, 0o700)
  assert.equal(fs.statSync(path.join(dir(), `${ID}.json`)).mode & 0o777, 0o600)
})

test("the reader sees the draft by its relations, and nothing else of it", async () => {
  const seen = await view(READER)
  assert.equal(seen.status, 200)
  assert.deepEqual(seen.body.draft, {
    id: ID,
    state: "ready",
    preparing: true,
    team: "T8",
    target_session: "t8-loomino-cockpit-2611130417",
    version: 5,
    changed_at: "2026-11-14T10:07:58.100094+00:00",
    send_at: null,
    scheduler: "judged",
    // The ceremony this reader is seated in, never the other one; a capability only when it is an address.
    labels: { addresses: ["miadi-chronicle://568", CEREMONY_SEATED], packages: ["@miadi/episode-ui"], capabilities: [CAPABILITY] },
    started_session: null,
    started_at: null,
  })
  assert.equal(seen.body.preview, false)
  assert.equal(seen.body.may_ask, true)
  assert.equal(seen.body.request, null)
  const sent = JSON.stringify(seen.body)
  for (const never of [SECRET, "unfold the loom", "mctgo-2611130417", "ae94a9f4", "out of view", "a single quote closed", "/a/src/Miadi", "jgwill/medicine-wheel", "jgwill/Miadi#691", CEREMONY_OTHER, "digest", "1453"]) {
    assert.equal(sent.includes(never), false, `the reader's view carries ${never}`)
  }
})

test("anyone the draft is not shown to gets the same answer as for a draft that does not exist", async () => {
  assert.equal((await view(null)).status, 401)
  const stranger = await view(SECOND)
  const unknown = await view(READER, "cccccccccccc")
  const malformed = await view(READER, "not-an-id")
  assert.deepEqual([stranger.status, unknown.status, malformed.status], [404, 404, 404])
  assert.deepEqual(stranger.body, unknown.body)
  assert.deepEqual(stranger.body, malformed.body)
  assert.equal((await view(ADMIN)).status, 404) // a role is not the record
})

test("the author reads the same page as a preview and asks nothing through it", async () => {
  const seen = await view(AUTHOR)
  assert.equal(seen.status, 200)
  assert.equal(seen.body.preview, true)
  assert.equal(seen.body.may_ask, false)
  assert.equal("paths" in seen.body.draft.labels, false) // the preview is what the reader sees
  assert.equal((await ask(AUTHOR)).status, 404)
})

test("a draft that is no longer being prepared shows its ending and no relation", async () => {
  await show(AUTHOR, READER.id, CLOSED)
  const seen = await view(READER, CLOSED)
  assert.equal(seen.status, 200)
  assert.deepEqual([seen.body.draft.state, seen.body.draft.preparing, seen.body.draft.labels, seen.body.may_ask], ["withdrawn", false, {}, false])
  assert.equal((await ask(READER, CLOSED)).status, 409)
})

let first

test("the reader asks what it implies: a record on the author's side, one open at a time", async () => {
  assert.equal((await ask(null)).status, 401)
  assert.equal((await ask(SECOND)).status, 404)
  assert.equal((await call(implication.POST, req(`/api/tide/drafts/${ID}/implication`, { method: "POST", who: READER, headers: { "sec-fetch-site": "cross-site" } }), ctx(ID))).status, 403)
  const asked = await ask(READER)
  assert.equal(asked.status, 200)
  assert.match(asked.body.request.id, /^[0-9a-f]{16}$/)
  assert.deepEqual(Object.keys(asked.body.request).sort(), ["asked_at", "id", "state"])
  assert.equal(asked.body.request.state, "asked")
  first = asked.body.request.id
  const again = await ask(READER)
  assert.equal(again.status, 409)
  assert.match(again.body.error, /still open/)
  const seen = await view(READER)
  assert.deepEqual([seen.body.request.id, seen.body.request.state, seen.body.may_ask], [first, "asked", false])

  // The author and a seat of the factory read the requests; a reader and another admin do not.
  const forAuthor = await call(implication.GET, req(`/api/tide/drafts/${ID}/implication`, { who: AUTHOR }), ctx(ID))
  assert.deepEqual(forAuthor.body.requests.map((r) => [r.id, r.asked_by.id, r.version, r.state]), [[first, READER.id, 5, "asked"]])
  assert.equal((await call(implication.GET, req(`/api/tide/drafts/${ID}/implication`, { who: READER }), ctx(ID))).status, 403)
  assert.equal((await call(implication.GET, req(`/api/tide/drafts/${ID}/implication`, { who: ADMIN }), ctx(ID))).status, 403)
  const waiting = await call(all.GET, req("/api/tide/drafts/implications?state=asked", { who: "writer" }))
  assert.deepEqual(waiting.body.requests.map((r) => r.id), [first])
  assert.equal((await call(all.GET, req("/api/tide/drafts/implications", { who: READER }))).status, 403)
  assert.equal((await call(all.GET, req("/api/tide/drafts/implications"))).status, 401)
})

test("the author's listing says how many readers a draft has and how many questions wait", async () => {
  const mine = await call(listing.GET, Object.assign(req("/api/tide/drafts", { who: AUTHOR }), { nextUrl: new URL("http://miadi.test/api/tide/drafts") }))
  assert.equal(mine.status, 200)
  assert.deepEqual(mine.body.readers[ID], { shown: 1, asks: 1 })
  assert.deepEqual(mine.body.drafts.find((d) => d.id === ID).labels.capabilities, [CAPABILITY])
  const other = await call(listing.GET, Object.assign(req("/api/tide/drafts", { who: ADMIN }), { nextUrl: new URL("http://miadi.test/api/tide/drafts") }))
  assert.equal("readers" in other.body, false) // who a draft is shown to is its author's alone
})

test("a gate reading that is not clear leaves the request to the author, who decides", async () => {
  assert.equal((await act(READER, first, { act: "gate", band: "advance" })).status, 403)
  assert.equal((await act(ADMIN, first, { act: "gate", band: "advance" })).status, 403)
  assert.equal((await act(null, first, { act: "gate", band: "advance" })).status, 401)
  assert.equal((await act("writer", first, { act: "gate", band: "maybe" })).status, 400)
  assert.equal((await act("writer", "0000000000000000", { act: "gate", band: "advance" })).status, 404)
  assert.equal((await act("writer", first, { act: "ask-again" })).status, 400)

  const held = await act("writer", first, { act: "gate", band: "hold_for_person", decision_id: "ag-20261115070000000" })
  assert.equal(held.status, 200)
  assert.deepEqual([held.body.request.state, held.body.request.gate.band, held.body.request.gate.decision_id, held.body.request.decided], ["asked", "hold_for_person", "ag-20261115070000000", undefined])

  // A decision is the author's: the writer token names nobody and decides nothing.
  assert.equal((await act("writer", first, { act: "approve" })).status, 403)
  assert.equal((await act("writer", first, { act: "answer", wording: "It implies a change to the episode pages." })).status, 409)
  const declined = await act(AUTHOR, first, { act: "decline" })
  assert.deepEqual([declined.body.request.state, declined.body.request.decided.how, declined.body.request.decided.by.id], ["declined", "person", AUTHOR.id])
  assert.equal((await act(AUTHOR, first, { act: "approve" })).status, 409)
  const seen = await view(READER)
  assert.deepEqual([seen.body.request.state, seen.body.may_ask], ["declined", true])
  assert.equal(JSON.stringify(seen.body.request).includes("hold_for_person"), false) // the gate's reading stays on the author's side
})

test("a clear gate reading approves the request, and the answer is wording, never the draft's words", async () => {
  const asked = await ask(READER)
  const id = asked.body.request.id
  const clear = await act("writer", id, { act: "gate", band: "advance" })
  assert.deepEqual([clear.body.request.state, clear.body.request.decided.how, clear.body.request.decided.by.kind], ["approved", "gate", "writer token"])
  // The approval sets down the session of the agent that answers, for the author alone. Nothing starts.
  assert.match(clear.body.request.prepared, /^[0-9a-f]{32}$/)
  const session = prepared(clear.body.request.prepared)
  assert.deepEqual([session.state, session.team, session.session, session.launch, session.model, session.shown_to, session.prepared_by.kind],
    ["waiting", "T8", "t8-draft-implication-67b35948", "miadia2", "claude-fable-5-2", [AUTHOR.id], "writer token"])
  assert.match(session.prompt, new RegExp(`draft-implication\\.mjs answer ${ID} ${id} --wording-file`))
  assert.match(session.prompt, /the line that would start t8-loomino-cockpit-2611130417/)
  assert.equal(session.prompt.includes("unfold the loom"), false) // the prompt names the draft, and holds none of its words
  assert.match(session.note, /A reader's question/)
  // The author reads that session as its record stands: waiting, then started under the name it was given.
  const agentOf = async () => (await call(readers.GET, req(`/api/tide/drafts/${ID}/readers`, { who: AUTHOR }), ctx(ID))).body.requests.find((r) => r.id === id).agent
  assert.deepEqual(await agentOf(), { id: clear.body.request.prepared, state: "waiting", session: "t8-draft-implication-67b35948" })
  const preparedStore = await importRoute("lib/tide-prepared-store.ts")
  preparedStore.markPreparedStarted(process.env.MIADI_TIDE_PREPARED_DIR, clear.body.request.prepared, { by: { kind: "person", id: AUTHOR.id, name: AUTHOR.name }, session: "t8-renamed-by-its-author-2611150300", pane: "%7" })
  assert.deepEqual(await agentOf(), { id: clear.body.request.prepared, state: "started", session: "t8-draft-implication-67b35948", started_as: "t8-renamed-by-its-author-2611150300" })
  fs.rmSync(path.join(process.env.MIADI_TIDE_PREPARED_DIR, `${clear.body.request.prepared}.json`))
  assert.equal(await agentOf(), null) // a record that is gone is said, never guessed
  assert.equal((await act("writer", id, { act: "gate", band: "advance" })).status, 409)

  globalThis.__readersTest.wordsRead.length = 0
  assert.equal((await act("writer", id, { act: "answer", wording: "  " })).status, 400)
  assert.equal((await act("writer", id, { act: "answer", wording: "x".repeat(1501) })).status, 400)
  const quoted = await act("writer", id, { act: "answer", wording: `It says ${SECRET.split(" ").slice(2, 11).join(" ")}, more or less.` })
  assert.equal(quoted.status, 400)
  assert.match(quoted.body.error, /repeats 8 of the draft's words in a row/)

  const wording = "It implies work on the episode pages of the Chronicle and on how a repository's capabilities are mapped. A T8 session would start, and Episode 568 would receive what it produces."
  const answered = await act("writer", id, { act: "answer", wording })
  assert.equal(answered.status, 200)
  assert.deepEqual([answered.body.request.state, answered.body.request.answer.wording, answered.body.request.answer.version], ["answered", wording, 5])
  assert.equal((await act("writer", id, { act: "answer", wording })).status, 409)
  assert.deepEqual(globalThis.__readersTest.wordsRead, [ID, ID, ID, ID, ID]) // read for each check, where the draft is

  const seen = await view(READER)
  assert.deepEqual([seen.body.request.state, seen.body.request.wording, seen.body.request.about_version, seen.body.may_ask], ["answered", wording, 5, true])
  // Neither the store nor its ledger holds a word of the draft, and the ledger holds no wording.
  assert.equal(kept().includes("unfold the loom"), false)
  assert.equal(fs.readFileSync(path.join(dir(), "ledger.jsonl"), "utf8").includes("episode pages"), false)
  assert.deepEqual(ledger().map((l) => l.act), ["shown", "shown", "asked", "gate", "declined", "asked", "approved", "answered"])
})

test("an answer needs the draft still open on its host", async () => {
  const asked = await ask(READER)
  // On a host with no such team the approval stands, with no session prepared.
  globalThis.__readersTest.teams = []
  const approved = await act(AUTHOR, asked.body.request.id, { act: "approve" })
  delete globalThis.__readersTest.teams
  assert.deepEqual([approved.status, approved.body.request.state, approved.body.request.decided.by.id, "prepared" in approved.body.request], [200, "approved", AUTHOR.id, false])
  const words = globalThis.__readersTest.words
  globalThis.__readersTest.words = {}
  const late = await act("writer", asked.body.request.id, { act: "answer", wording: "It implies work on the episode pages." })
  globalThis.__readersTest.words = words
  assert.equal(late.status, 409)
  assert.match(late.body.error, /no open draft/)
})

test("the author stops showing a draft, and the reader's link answers as if it never was", async () => {
  assert.equal((await call(readers.DELETE, req(`/api/tide/drafts/${ID}/readers`, { method: "DELETE", who: READER, body: { person: READER.id } }), ctx(ID))).status, 403)
  const before = await call(readers.GET, req(`/api/tide/drafts/${ID}/readers`, { who: AUTHOR }), ctx(ID))
  assert.deepEqual([before.body.shown_to.length, before.body.requests.length], [1, 3])
  assert.equal((await call(readers.GET, req(`/api/tide/drafts/${ID}/readers`, { who: ADMIN }), ctx(ID))).status, 403)
  const gone = await call(readers.DELETE, req(`/api/tide/drafts/${ID}/readers`, { method: "DELETE", who: AUTHOR, body: { person: READER.id } }), ctx(ID))
  assert.deepEqual([gone.status, gone.body.removed, gone.body.shown_to], [200, true, []])
  assert.equal((await view(READER)).status, 404)
  assert.equal((await ask(READER)).status, 404)
  const after = await call(readers.GET, req(`/api/tide/drafts/${ID}/readers`, { who: AUTHOR }), ctx(ID))
  assert.equal(after.body.requests.length, 3) // what was asked is kept
})

test("the rules, read directly", () => {
  const r = { id: "0123456789abcdef", draft: ID, asked_by: { id: READER.id, name: READER.name }, asked_at: "2026-11-15T07:00:00.000Z", version: 5, state: "asked" }
  const BY = { kind: "writer token" }
  assert.equal(rules.quotesDraft("one two three four five six seven", "one two three four five six seven eight"), false) // 7 in a row
  assert.equal(rules.quotesDraft("so: ONE two  three four five six seven eight.", "one two three four five six seven eight."), true)
  assert.equal(rules.quotesDraft("it touches @miadi/episode-ui and miadi-chronicle://568", "look at @miadi/episode-ui and miadi-chronicle://568 before anything else is opened"), false)
  assert.deepEqual(rules.gateRead({ ...r, state: "declined" }, "advance", null, BY, "t"), { error: "The request is declined: the gate reads a request that waits." })
  assert.equal(rules.gateRead(r, "seat_reads", "x y", BY, "t").request.gate.decision_id, null)
  assert.equal(rules.readerDraft({ id: ID, kind: "shell", state: "parked" }), null)
  assert.equal(rules.readerDraft({ id: "zz", kind: "mctgo" }), null)
  // A draft that started a session shows the session it became, and nothing it touched (jgwill/Miadi#1080).
  const became = rules.readerDraft({ id: ID, kind: "mctgo", state: "started", target_session: "t8-x-2611220428",
    started_session: "t8-x-2611220428", started_at: "2026-11-22T11:03:02+00:00", labels: { packages: ["@miadi/tide"] } })
  assert.deepEqual([became.preparing, became.started_session, became.started_at, became.labels], [false, "t8-x-2611220428", "2026-11-22T11:03:02+00:00", {}])
  assert.deepEqual(rules.summarize({ draft: ID, shown_to: [{}, {}], requests: [r, { ...r, state: "approved" }, { ...r, state: "asked" }] }), { shown: 2, asks: 2 })
  assert.equal(rules.askRefusal({ draft: ID, shown_to: [{ person: READER.id }], requests: [] }, READER.id, { preparing: true }), null)
})

test("the store refuses a folder the viewer serves, and keeps what a draft is limited to", () => {
  const served = path.join(base, "served", "draft-readers")
  assert.throws(() => store.readReaders(served, ID), /under a root the viewer serves/)
  const dir2 = path.join(base, "limits")
  for (let i = 0; i < 12; i += 1) assert.equal("record" in store.showDraft(dir2, ID, { id: `node:human:${i}:p`, name: `P${i}` }, { kind: "writer token" }), true)
  assert.match(store.showDraft(dir2, ID, { id: "node:human:99:p", name: "P99" }, { kind: "writer token" }).error, /at most 12 people/)
  assert.deepEqual(store.readReaders(dir2, "not-a-draft"), { draft: "not-a-draft", shown_to: [], requests: [] })
  assert.equal(store.changeRequest(dir2, ID, "0123456789abcdef", "approved", { kind: "writer token" }, (request) => ({ request })), null)
})
