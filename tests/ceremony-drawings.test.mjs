/**
 * The drawings a ceremony holds, beside its episode's (rispecs/ceremony-drawings/SPEC.md, jgwill/Miadi#1197):
 *
 *   GET, POST  /api/ceremony/<id>/drawings          the drawings, where each came from; one brought in
 *   GET        /api/ceremony/<id>/drawings/sources  the drawings of an episode, to choose one
 *   GET, POST  /api/ceremony/<id>/drawings/marks    the marks on one
 *   GET        /api/chronicle/companion/replies/…   the voice of a reply said in a ceremony's conversation
 *
 * The first claim is the one that must never break: the episode here is PUBLIC, and a visitor reads nothing of
 * its ceremony's drawings, by these routes or by any door of the episode.
 *
 * Run: node --experimental-transform-types --test tests/ceremony-drawings.test.mjs
 *
 * The wheel and the companion's service are stubs in this file, the chronicle is a temporary folder, and every
 * name and word is invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" } })
const { NextRequest } = await import("next/server.js")

const T0 = "2026-12-08T12:00:00.000Z"
const ANA = "node:human:1789710464906:anaadm"
const BEN = "node:human:1789710466321:benmem"
const STRANGER = "node:human:1796000000009:strngr"
const CIRCLE = "circle:1796000000000:part01"
const EPISODE = "2026-12-01-episode-901-a-made-up-episode"
const SOURCE = "2026-12-02-episode-902-another-made-up-episode"
const ROOT = "11111111-71d8-415f-a3ea-61064bdee6d4"
const TABLE = "22222222-71d8-415f-a3ea-61064bdee6d4"
const CLOSED = "33333333-71d8-415f-a3ea-61064bdee6d4"
const LOOSE = "44444444-71d8-415f-a3ea-61064bdee6d4"
const CONVERSATION = "2612081205-mia"
const REPLY = "99999999-1111-4111-8111-111111111111"
const SAID = "why does the river turn before the bridge"
const HOST = "https://miadi.example.org"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })
const held = (id, more) => ({ id, type: "talking_circle", direction: "east", participants: [ANA, BEN], medicines_used: [], intentions: ["a made-up circle"], timestamp: T0, circle_id: CIRCLE, ...more })
const nodes = new Map([person(ANA, "Ana", "admin"), person(BEN, "Ben", "participant"), person(STRANGER, "Stranger", "participant"), circleNode({ id: CIRCLE, name: "A made-up circle", intention: "a made-up circle", facilitator_id: ANA }, T0)].map((n) => [n.id, n]))
const edges = [membershipEdge(ANA, CIRCLE, "facilitator", T0), membershipEdge(BEN, CIRCLE, "member", T0)]
const ceremonies = new Map([
  held(ROOT, { episode_path: EPISODE, episode_number: 901 }),
  held(TABLE, { episode_path: EPISODE, episode_number: 901 }),
  held(CLOSED, { episode_path: EPISODE }),
  held("55555555-71d8-415f-a3ea-61064bdee6d4", { type: "closing", episode_path: EPISODE, closes: CLOSED }),
  held(LOOSE, {}),
].map((c) => [c.id, c]))

const machine = (name) => ({ settings: { name }, state: { name: "Root", states: [{ name: "River" }, { name: "Bridge" }] } })
const dir = mkdtempSync(join(tmpdir(), "miadi-ceremony-drawings-"))
const chronicle = join(dir, "chronicle")
const state = join(dir, "state")
const put = (file, body) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, typeof body === "string" ? body : `${JSON.stringify(body, null, 2)}\n`)
}
const inEpisode = (folder, ...rest) => join(chronicle, folder, ...rest)
const inTable = (...rest) => inEpisode(EPISODE, "ceremonies", TABLE, ...rest)
const json = (file) => JSON.parse(readFileSync(file, "utf8"))

const tokens = {}
let server, service, drawings, sources, marks, episodeMarks, files, listing, companion, audience, room, weaverbird

function vessels() {
  rmSync(chronicle, { recursive: true, force: true })
  rmSync(state, { recursive: true, force: true })
  for (const folder of [EPISODE, SOURCE]) put(inEpisode(folder, "episode.yaml"), `episode: ${/episode-(\d+)/.exec(folder)[1]}\ntitle: A made-up episode\nstatus: open\naudience: public\n`)
  put(inEpisode(SOURCE, "diagrams", "river.smdf.json"), machine("River path"))
  put(inEpisode(SOURCE, "diagrams", "river.smdf.marks.json"), { doc: "river.smdf.json", marks: [{ id: "m-old", kind: "comment", text: "a word of the source", author: { id: "z", name: "Zoe", role: "person" }, at: T0, status: "open" }] })
  put(inEpisode(SOURCE, "diagrams", "crossing.dmdf.json"), { settings: { name: "Crossing" }, inputs: [], decisions: [] })
  put(inEpisode(EPISODE, "diagrams", "plan.smdf.json"), machine("The episode's plan"))
  put(inEpisode(EPISODE, "ceremonies", ROOT, "notes.md"), `# Ceremony\n\n**Opened:** ${T0} by Ana through https://miadi.test/api/chronicle/episodes/${EPISODE}/circle\n`)
  put(inTable("notes.md"), `# Ceremony\n\n**Opened:** ${T0} by Ana\n`)
  put(inTable("diagrams", "weaver.smdf.json"), machine("Weaver"))
  put(inTable("diagrams", "weaver.smdf.marks.json"), { doc: "weaver.smdf.json", marks: [{ id: "m-1", kind: "question", elements: ["state:River"], text: SAID, author: { id: ANA, name: "Ana", role: "person" }, at: T0, status: "open" }] })
  put(inEpisode(EPISODE, "ceremonies", CLOSED, "diagrams", "kept.smdf.json"), machine("Kept"))
}

function converse() {
  put(inTable("companion", CONVERSATION, "conversation.json"), { ceremony: TABLE, companion: "mia", people: [{ id: ANA, name: "Ana" }], at: T0 })
  put(inTable("companion", CONVERSATION, "p1.jsonl"), `${JSON.stringify({ schema: "miadi.companion-exchange.v1", id: `walk:${REPLY}`, ceremony_id: TABLE, participation_id: `${TABLE}/p1`, kind: "walk", at: T0, item_id: REPLY, answers: null, text: "The river turns here.", steps: [{ say: "The river turns here.", doc: inTable("diagrams", "weaver.smdf.json"), spotlight: ["state:River"] }], mark: { id: "m-1", doc: inTable("diagrams", "weaver.smdf.json") } })}\n`)
  put(join(state, `${TABLE}.${CONVERSATION}.listening.json`), { at: new Date().toISOString(), pid: process.pid, state: "listening" })
}

before(async () => {
  server = createServer((request, response) => {
    const u = new URL(request.url, "http://stub")
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }
    const one = (at, map, key) => {
      const id = decodeURIComponent(u.pathname.slice(at.length))
      return map.has(id) ? send(200, { [key]: map.get(id) }) : send(404, { error: "not found" })
    }
    if (u.pathname === "/api/nodes") return send(200, { nodes: [...nodes.values()] })
    if (u.pathname.startsWith("/api/nodes/")) return one("/api/nodes/", nodes, "node")
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname === "/api/ceremonies") {
      const closes = u.searchParams.get("closes")
      const list = [...ceremonies.values()].filter((c) => !closes || c.closes === closes)
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) return one("/api/ceremonies/", ceremonies, "ceremony")
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  // The companion's service keeps no reply for the episode itself: the one below was said in a ceremony.
  service = createServer((request, response) => {
    if (request.url.startsWith("/api/thread")) return response.end(JSON.stringify({ items: [] }))
    response.setHeader("content-type", "audio/mpeg")
    response.end("audio")
  })
  await Promise.all([server, service].map((one) => new Promise((resolve) => one.listen(0, "127.0.0.1", resolve))))

  process.env.MIADI_CHRONICLE_MW_URL = `http://127.0.0.1:${server.address().port}`
  process.env.MIADI_PHONE_CAPTURE_URL = `http://127.0.0.1:${service.address().port}`
  process.env.MIADI_PHONE_CAPTURE_STATE_DIR = join(dir, "phone")
  process.env.MIADI_MIA_COMPANION_STATE_DIR = state
  process.env.MIADI_IDENTITY_DIR = join(dir, "identity")
  process.env.MIADI_CHRONICLE_ROOT = chronicle
  process.env.MIADI_SCREENWALK_LANDING = "off"
  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_API_TOKEN_WRITER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_TAILNET_LOGINS", "MIADI_FACTORY_PERSON", "MIADI_VOICE_API_URL"]) delete process.env[name]
  mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ ana: ANA, ben: BEN, stranger: STRANGER })) tokens[name] = (await credentials.issue(id, "test")).token

  drawings = await importRoute("app/api/ceremony/[id]/drawings/route.ts")
  sources = await importRoute("app/api/ceremony/[id]/drawings/sources/route.ts")
  marks = await importRoute("app/api/ceremony/[id]/drawings/marks/route.ts")
  episodeMarks = await importRoute("app/api/chronicle/diagrams/marks/route.ts")
  files = await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts")
  listing = await importRoute("app/api/chronicle/episodes/[ref]/files/route.ts")
  companion = await importRoute("app/api/chronicle/companion/[...path]/route.ts")
  audience = await importRoute("lib/chronicle-audience.ts")
  room = await importRoute("app/chronicle/lib/drawings.ts")
  weaverbird = await importRoute("lib/weaverbird/episode-drawing.ts")
})
beforeEach(vessels)
after(async () => {
  await Promise.all([server, service].map((one) => new Promise((resolve) => (one ? one.close(resolve) : resolve()))))
  rmSync(dir, { recursive: true, force: true })
})

const ask = (url, who, body) => new NextRequest(`${HOST}${url}`, {
  headers: { host: "miadi.example.org", ...(who ? { authorization: `Bearer ${tokens[who]}` } : {}), ...(body ? { "content-type": "application/json" } : {}) },
  ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
})
const at = (id) => ({ params: Promise.resolve({ id }) })
const base = (id) => `/api/ceremony/${id}/drawings`
const read = (who, id = TABLE, query = "") => drawings.GET(ask(`${base(id)}${query}`, who), at(id))
const bring = (who, body, id = TABLE) => drawings.POST(ask(base(id), who, body), at(id))
const choose = (who, episode, id = TABLE) => sources.GET(ask(`${base(id)}/sources?episode=${episode}`, who), at(id))
const marksOf = (who, file = "weaver.smdf.json", id = TABLE) => marks.GET(ask(`${base(id)}/marks?file=${file}`, who), at(id))
const mark = (who, body, file = "weaver.smdf.json", id = TABLE) => marks.POST(ask(`${base(id)}/marks?file=${file}`, who, body), at(id))
const hear = (who, query) => companion.GET(ask(`/api/chronicle/companion/replies/${REPLY}/steps/0/audio?episode=${EPISODE}${query}`, who), { params: Promise.resolve({ path: ["replies", REPLY, "steps", "0", "audio"] }) })
const RIVER = `miadi-chronicle://902/diagrams/river.smdf.json`

test("a visitor reads nothing of a ceremony's drawings, in a public episode too, and nor does a person outside its circle", async () => {
  for (const [who, status] of [[undefined, 401], ["stranger", 403]]) {
    for (const ask of [
      () => read(who), () => read(who, TABLE, "?summary=1"), () => choose(who, 902), () => marksOf(who),
      () => mark(who, { action: "reply", id: "m-1", text: "let me in", author: { name: "Nobody" } }), () => bring(who, { source: RIVER }),
    ]) {
      const res = await ask()
      const text = await res.text()
      assert.equal(res.status, status, text)
      assert.doesNotMatch(text, new RegExp(`${SAID}|Weaver|weaver`))
    }
  }
  assert.deepEqual(readdirSync(inTable("diagrams")).sort(), ["weaver.smdf.json", "weaver.smdf.marks.json"], "and nothing was written")
})

test("no door of the public episode gives a ceremony's drawing or its marks to a visitor", async () => {
  const rel = `ceremonies/${TABLE}/diagrams`
  for (const name of ["weaver.smdf.json", "weaver.smdf.marks.json"]) {
    const res = await files.GET(ask(`/api/chronicle/episodes/${EPISODE}/files/${rel}/${name}`), { params: Promise.resolve({ ref: EPISODE, path: [...rel.split("/"), name] }) })
    assert.ok(res.status >= 400, `${name}: ${res.status}`)
    assert.doesNotMatch(await res.text(), new RegExp(SAID))
    assert.equal(audience.isPublicChronicleFile(inTable("diagrams", name)), false, name)
  }
  const listed = (await (await listing.GET(ask(`/api/chronicle/episodes/${EPISODE}/files`), { params: Promise.resolve({ ref: EPISODE }) })).json()).files.map((f) => f.relativePath)
  assert.ok(listed.includes("diagrams/plan.smdf.json"))
  assert.deepEqual(listed.filter((name) => name.startsWith("ceremonies/")), [])
  assert.deepEqual(room.readEpisodeDrawings(EPISODE).drawings.map((d) => d.file), ["plan.smdf.json"], "the room draws the episode's own only")
  for (const file of [`../${rel}/weaver.smdf.json`, `${rel}/weaver.smdf.json`]) {
    assert.equal((await episodeMarks.GET(ask(`/api/chronicle/diagrams/marks?episode=${EPISODE}&file=${encodeURIComponent(file)}`, "ana"))).status, 400)
  }
  assert.equal(weaverbird.parseEpisodeDrawingAddress(`miadi-chronicle://901/${rel}/weaver.smdf.json`).ok, false)
})

test("who sits in the ceremony reads its drawings with their marks; writing is for who may write", async () => {
  const res = await read("ben")
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("cache-control"), "no-store")
  const body = await res.json()
  assert.deepEqual(body.drawings.map((d) => [d.file, d.name, d.marks.map((m) => m.text)]), [["weaver.smdf.json", "Weaver", [SAID]]])
  assert.deepEqual([body.episode, body.mayWrite, body.companion], [{ path: EPISODE, number: 901 }, false, null])
  assert.equal((await (await marksOf("ben")).json()).mayWrite, false)
  assert.equal((await mark("ben", { action: "add", mark: { text: "mine", elements: ["state:River"] } })).status, 403)
  assert.equal((await bring("ben", { source: RIVER })).status, 403)
  assert.equal((await (await read("ana")).json()).mayWrite, true)
})

test("a drawing is brought in as a copy that keeps its source, and says when the source changed", async () => {
  const chosen = await (await choose("ana", 902)).json()
  assert.deepEqual(chosen.sources.map((s) => [s.address, s.kind]).sort(), [[`miadi-chronicle://${SOURCE}/diagrams/crossing.dmdf.json`, "decision"], [`miadi-chronicle://${SOURCE}/diagrams/river.smdf.json`, "machine"]])
  const river = chosen.sources.find((s) => s.kind === "machine")
  assert.equal((await bring("ana", { source: river.address, expect: "0".repeat(64) })).status, 409, "what is copied is what was shown")
  const res = await bring("ana", { source: river.address, expect: river.sha256 })
  assert.equal(res.status, 201)
  assert.deepEqual((await res.json()).open, `/ceremony/${TABLE}/drawings?diagram=river.smdf.json`)
  const source = inEpisode(SOURCE, "diagrams", "river.smdf.json")
  assert.equal(readFileSync(inTable("diagrams", "river.smdf.json"), "utf8"), readFileSync(source, "utf8"))
  const origin = json(inTable("diagrams", "river.smdf.origin.json"))
  assert.deepEqual([origin.schema, origin.source, origin.copied_by.name], ["miadi.drawing-origin.v1", `miadi-chronicle://${SOURCE}/diagrams/river.smdf.json`, "Ana"])
  assert.match(origin.sha256, /^[0-9a-f]{64}$/)
  assert.equal(existsSync(inTable("diagrams", "river.smdf.marks.json")), false, "the marks stay with the source")

  const since = async () => (await (await read("ben")).json()).drawings.find((d) => d.file === "river.smdf.json").origin
  assert.deepEqual([(await since()).since, (await since()).label, (await since()).href], ["same", "Episode 902, river.smdf.json", `/chronicle/${SOURCE}?diagram=river.smdf.json`])
  put(source, machine("River path, redrawn"))
  assert.equal((await since()).since, "changed")
  rmSync(source)
  assert.equal((await since()).since, "unreachable")
})

test("a name already there is refused with a free one, and nothing is replaced", async () => {
  put(inEpisode(SOURCE, "diagrams", "weaver.smdf.json"), machine("Another weaver"))
  const before_ = readFileSync(inTable("diagrams", "weaver.smdf.json"), "utf8")
  const refused = await bring("ana", { source: "miadi-chronicle://902/diagrams/weaver.smdf.json" })
  assert.equal(refused.status, 409)
  assert.equal((await refused.json()).suggested, "weaver-2.smdf.json")
  assert.equal(readFileSync(inTable("diagrams", "weaver.smdf.json"), "utf8"), before_)
  assert.equal(existsSync(inTable("diagrams", "weaver.smdf.origin.json")), false)
  assert.equal((await bring("ana", { source: "miadi-chronicle://902/diagrams/weaver.smdf.json", as: "weaver-2.smdf.json" })).status, 201)
  assert.equal((await bring("ana", { source: RIVER })).status, 201)
  assert.equal((await bring("ana", { source: RIVER, as: "river-2.smdf.json" })).status, 201)
  const names = (await (await read("ben")).json()).drawings.map((d) => d.name)
  assert.ok(names.includes("River path (river)") && names.includes("River path (river-2)") && names.includes("Weaver"), names.join(", "))
  assert.ok(names.indexOf("River path (river)") < names.indexOf("River path (river-2)"), "a copy comes after what it copies")

  for (const [body, status] of [
    [{ source: RIVER, as: "../../../out.smdf.json" }, 400], [{ source: RIVER, as: "river.erdf.json" }, 400],
    [{ source: inTable("diagrams", "weaver.smdf.json") }, 400], [{ source: `miadi-chronicle://901/ceremonies/${CLOSED}/diagrams/kept.smdf.json` }, 400],
    [{ source: "miadi-chronicle://902/diagrams/none.smdf.json" }, 404], [{ source: "miadi-chronicle://999/diagrams/river.smdf.json" }, 404], [{}, 400],
  ]) assert.equal((await bring("ana", body)).status, status, JSON.stringify(body))
})

test("a mark is kept beside the ceremony's drawing, counted while it waits, and the episode's marks do not move", async () => {
  const summary = async () => (await read("ben", TABLE, "?summary=1")).json()
  const first = await summary()
  assert.deepEqual([first.count, first.waiting, first.href, first.held], [1, 1, `/ceremony/${TABLE}/drawings`, true])
  assert.deepEqual(first.drawings, [{ file: "weaver.smdf.json", name: "Weaver", kind: "machine", open: `/ceremony/${TABLE}/drawings?diagram=weaver.smdf.json`, waiting: 1, answers: 0 }])
  const res = await mark("ana", { action: "add", mark: { text: "and here?", elements: ["state:Bridge"] } })
  assert.equal(res.status, 200)
  const kept = json(inTable("diagrams", "weaver.smdf.marks.json")).marks
  assert.deepEqual(kept.map((m) => [m.text, m.author.name, m.author.role]), [[SAID, "Ana", "person"], ["and here?", "Ana", "person"]])
  assert.equal(existsSync(inEpisode(EPISODE, "diagrams", "weaver.smdf.marks.json")), false)
  const second = await summary()
  assert.equal(second.waiting, 2)
  assert.notEqual(second.version, first.version, "an open page sees that something changed")
  assert.equal((await mark("ana", { action: "resolve", id: "m-1" })).status, 200)
  assert.equal((await summary()).waiting, 1)
})

test("a closed ceremony keeps its drawings and takes nothing new; one outside any episode holds none", async () => {
  assert.deepEqual((await (await read("ana", CLOSED)).json()).drawings.map((d) => d.name), ["Kept"])
  assert.equal((await (await read("ana", CLOSED)).json()).mayWrite, false)
  assert.equal((await bring("ana", { source: RIVER }, CLOSED)).status, 409)
  assert.equal((await mark("ana", { action: "add", mark: { text: "late" } }, "kept.smdf.json", CLOSED)).status, 409)
  const loose = await (await read("ana", LOOSE, "?summary=1")).json()
  assert.deepEqual([loose.held, loose.count], [false, 0])
  assert.equal((await bring("ana", { source: RIVER }, LOOSE)).status, 409)
  assert.equal((await read("ana", "77777777-71d8-415f-a3ea-61064bdee6d4")).status, 404)
})

test("the page names the companion that answers here: a conversation's, or the episode's own seat for its root ceremony", async () => {
  converse()
  const body = await (await read("ben")).json()
  assert.deepEqual(body.companion, { name: "Mia", state: "listening" })
  assert.deepEqual(body.walks.map((w) => [w.id, w.mark.id, w.steps[0].spotlight]), [[REPLY, "m-1", ["state:River"]]])
  assert.deepEqual((await (await read("ben", ROOT)).json()).companion, { name: "Mia", state: "away" })
  put(join(state, `${EPISODE}.listening.json`), { at: new Date().toISOString(), pid: process.pid, state: "listening" })
  assert.equal((await (await read("ben", ROOT)).json()).companion.state, "listening")
  put(inTable("companion", CONVERSATION, "conversation.json"), { ceremony: TABLE, companion: "mia", closed_at: T0 })
  assert.equal((await (await read("ben")).json()).companion, null)
})

test("a reply said in a ceremony's conversation is heard by who reads that ceremony, and by nobody else", async () => {
  converse()
  assert.equal((await hear("ben", `&ceremony=${TABLE}`)).status, 200)
  assert.equal((await hear("ben", "")).status, 404, "the episode's own conversation does not hold it")
  assert.equal((await hear("ben", `&ceremony=${ROOT}`)).status, 404)
  assert.equal((await hear("stranger", `&ceremony=${TABLE}`)).status, 404)
  assert.equal((await hear(undefined, `&ceremony=${TABLE}`)).status, 401)
})

test("a decision model is drawn in the ceremony, and the episode's room is as it was", async () => {
  assert.equal((await bring("ana", { source: "miadi-chronicle://902/diagrams/crossing.dmdf.json" })).status, 201)
  assert.deepEqual((await (await read("ben")).json()).drawings.map((d) => d.kind), ["decision", "machine"])
  assert.deepEqual(room.readEpisodeDrawings(SOURCE).drawings.map((d) => d.file), ["river.smdf.json"])
})
