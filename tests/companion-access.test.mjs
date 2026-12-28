/**
 * Who opens a companion's conversation, and who may talk with one or start one (jgwill/Miadi#1427):
 *
 *   lib/companion-access.ts                 the one answer, for a person and an episode
 *   GET  /api/companion/access              the same answer, as the companion's page asks it
 *   POST /api/tide/companion                a start, by the permission given to a person
 *   GET  /api/tide/companion/running        what runs, for a person who was given it
 *        /api/chronicle/companion/*         the relay: whose conversation, and in whose name
 *        /api/voice/*, the marks of a drawing and its file, the conversation page's reading:
 *                                           the same answer, wherever a word of it can be read or heard
 *
 * Run:
 *   node --experimental-transform-types --test tests/companion-access.test.mjs
 *
 * The wheel and phone-capture are stubs in this file, tide is a script that writes down its arguments, and the
 * episodes are made in a temporary folder. Every name, login and word in them is invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@miadi/voice": "voice-ledger.mjs" }, aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" } })

const T0 = "2026-12-08T12:00:00.000Z"
const id = (n) => `node:human:17897104${n}:person`
/** ana: an admin with a seat. ada: an admin with none. ben, dov: seated. eve: seated in another circle. fay: nowhere. */
const PEOPLE = { ana: id("64906"), ada: id("64907"), ben: id("66321"), dov: id("66400"), eve: id("66500"), fay: id("66600"), gus: id("66700") }
const ROOT_CIRCLE = "circle:1796000000000:root01"
const RIVER = "circle:1796000000000:river1"
const EPISODE = "2026-12-01-episode-901-a-made-up-episode"
const OTHER = "2026-12-01-episode-902-another-made-up-episode"
const ROOT = "11111111-71d8-415f-a3ea-61064bdee6d4"
const IN_ROOT = "22222222-71d8-415f-a3ea-61064bdee6d4"
const IN_RIVER = "33333333-71d8-415f-a3ea-61064bdee6d4"
const ELSEWHERE = "44444444-71d8-415f-a3ea-61064bdee6d4"
const SERVICE = "miadi.made-up.example"
const HOST_LOGIN = "host@example.org"

const person = (key, name, role, more = {}) => ({ id: PEOPLE[key], name, type: "human", metadata: { kind: "person", role, api_access: false, email: `${key}@example.org`, ...more }, created_at: T0, updated_at: T0 })
const held = (ceremony, circle_id, more) => ({ id: ceremony, type: "talking_circle", direction: "east", participants: [], medicines_used: [], intentions: ["a made-up circle"], timestamp: T0, circle_id, ...more })

const nodes = new Map(
  [
    person("ana", "Ana", "admin"),
    person("ada", "Ada", "admin"),
    person("ben", "Ben", "participant"),
    person("dov", "Dov", "participant", { email: undefined, github_handle: "Dov-Made-Up" }),
    person("eve", "Eve", "participant"),
    person("fay", "Fay", "participant"),
    person("gus", "Gus", "participant", { status: "deactivated" }),
    { ...circleNode({ id: ROOT_CIRCLE, name: "Episode 901 Root Circle", intention: "a made-up circle", facilitator_id: PEOPLE.ana }, T0) },
    { ...circleNode({ id: RIVER, name: "The river circle", intention: "a made-up circle", facilitator_id: PEOPLE.eve }, T0) },
  ].map((n) => [n.id, n]),
)
Object.assign(nodes.get(ROOT_CIRCLE).metadata, { episode_path: EPISODE, episode_role: "main" })
const edges = [
  membershipEdge(PEOPLE.ana, ROOT_CIRCLE, "facilitator", T0),
  membershipEdge(PEOPLE.ben, ROOT_CIRCLE, "member", T0),
  membershipEdge(PEOPLE.dov, ROOT_CIRCLE, "member", T0),
  membershipEdge(PEOPLE.gus, ROOT_CIRCLE, "member", T0),
  membershipEdge(PEOPLE.eve, RIVER, "facilitator", T0),
]
const ceremonies = new Map(
  [
    held(ROOT, ROOT_CIRCLE, { episode_path: EPISODE, episode_number: 901, source: `https://miadi.test/api/chronicle/episodes/${EPISODE}/circle` }),
    held(IN_ROOT, ROOT_CIRCLE, { episode_path: EPISODE }),
    held(IN_RIVER, RIVER, { episode_path: EPISODE }),
    held(ELSEWHERE, "circle:1796000000000:none01", { episode_path: OTHER, participants: [PEOPLE.fay] }),
  ].map((c) => [c.id, c]),
)

const dir = mkdtempSync(join(tmpdir(), "miadi-companion-access-"))
const chronicle = join(dir, "chronicle")
const argsFile = join(dir, "args.json")
const tokens = {}
const servers = []
let door, starts, running, relay, access, permissions, NextRequest
let wheelUp = true
/** What the stub of phone-capture was asked. */
let asked = []

const listen = async (handle) => {
  const server = createServer((request, response) => {
    handle(new URL(request.url, "http://stub"), (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }, request)
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}
const give = (key, ...grants) => { nodes.get(PEOPLE[key]).metadata.grants = grants }

before(async () => {
  for (const [name, number, held] of [[EPISODE, 901, [ROOT, IN_ROOT, IN_RIVER]], [OTHER, 902, [ELSEWHERE]]]) {
    for (const ceremony of held) mkdirSync(join(chronicle, name, "ceremonies", ceremony, "companion"), { recursive: true })
    writeFileSync(join(chronicle, name, "episode.yaml"), `number: ${number}\ntitle: A made-up episode\n`)
  }
  writeFileSync(join(chronicle, EPISODE, "ceremonies", ROOT, "notes.md"), `# Ceremony ${ROOT} — talking circle, east\n\n**Opened:** ${T0} by Ana through https://miadi.test/api/chronicle/episodes/${EPISODE}/circle\n`)
  mkdirSync(join(chronicle, EPISODE, "ceremonies", IN_ROOT, "companion", "2612081205-orpheus"))
  mkdirSync(join(chronicle, EPISODE, "ceremonies", IN_RIVER, "companion", "2612081206-orpheus"))

  const wheel = await listen((u, send) => {
    if (!wheelUp) return send(503, { error: "the stub wheel is away" })
    if (u.pathname === "/api/nodes") return send(200, { nodes: [...nodes.values()].filter((n) => !u.searchParams.get("type") || n.type === u.searchParams.get("type")) })
    if (u.pathname.startsWith("/api/nodes/")) {
      const node = nodes.get(decodeURIComponent(u.pathname.slice("/api/nodes/".length)))
      return node ? send(200, { node }) : send(404, { error: "Node not found" })
    }
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname === "/api/ceremonies") {
      const [closes, circle] = [u.searchParams.get("closes"), u.searchParams.get("circle_id")]
      const list = [...ceremonies.values()].filter((c) => (!closes || c.closes === closes) && (!circle || c.circle_id === circle))
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) {
      const ceremony = ceremonies.get(decodeURIComponent(u.pathname.slice("/api/ceremonies/".length)))
      return ceremony ? send(200, { ceremony }) : send(404, { error: "Ceremony not found" })
    }
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  const phone = await listen((u, send, request) => {
    asked.push({ method: request.method, path: u.pathname, query: Object.fromEntries(u.searchParams), headers: request.headers })
    if (u.pathname === "/api/conversations") return send(200, { success: true, episode: EPISODE, companions: [], conversations: [{ path: EPISODE, people: [], companion: { id: "mia", name: "Mia" }, presence: { state: "listening" } }, { path: `${EPISODE}/ceremonies/${IN_RIVER}/companion/2612081206-orpheus`, id: "2612081206-orpheus", ceremony: IN_RIVER, people: ["Eve"], companion: { id: "orpheus", name: "Orpheus" }, presence: { state: "listening" } }] })
    send(200, { success: true, items: [] })
  })
  const tide = join(dir, "tide")
  writeFileSync(tide, `#!/usr/bin/env node\nrequire("node:fs").writeFileSync(${JSON.stringify(argsFile)}, JSON.stringify(process.argv.slice(2)))\nprocess.stdout.write(${JSON.stringify(JSON.stringify({ seat: "mia", action: "create", episode: { dir: chronicle }, steps: [] }))})\n`)
  chmodSync(tide, 0o755)
  const tmux = join(dir, "tmux")
  writeFileSync(tmux, "#!/bin/sh\nexit 0\n")
  chmodSync(tmux, 0o755)

  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_FACTORY_PERSON", "MIADI_VOICE_API_URL"]) delete process.env[name]
  Object.assign(process.env, {
    MIADI_CHRONICLE_MW_URL: wheel,
    MIADI_IDENTITY_DIR: join(dir, "identity"),
    MIADI_CHRONICLE_ROOT: chronicle,
    MIADI_PHONE_CAPTURE_URL: phone,
    MIADI_MIA_COMPANION_STATE_DIR: join(dir, "state"),
    MIADI_API_TOKEN_WRITER: "test-writer-token-companion-access",
    MIADI_TRUST_TAILNET_SERVICE: SERVICE,
    MIADI_TAILNET_LOGINS: HOST_LOGIN,
    TIDE_BIN: tide,
    TIDE_TMUX_BIN: tmux,
  })
  mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const key of Object.keys(PEOPLE)) tokens[key] = (await credentials.issue(PEOPLE[key], "test")).token
  tokens.writer = process.env.MIADI_API_TOKEN_WRITER
  const { factoryAccount } = await importRoute("lib/cockpit-accounts.ts")
  nodes.get(PEOPLE.ana).metadata.local_accounts = [factoryAccount()]
  ;({ NextRequest } = await import("next/server.js"))
  access = await importRoute("lib/companion-access.ts")
  permissions = await importRoute("lib/community/permissions.ts")
  door = await importRoute("app/api/companion/access/route.ts")
  starts = await importRoute("app/api/tide/companion/route.ts")
  running = await importRoute("app/api/tide/companion/running/route.ts")
  relay = await importRoute("app/api/chronicle/companion/[...path]/route.ts")
})

beforeEach(() => {
  wheelUp = true
  asked = []
  rmSync(argsFile, { force: true })
  for (const key of Object.keys(PEOPLE)) delete nodes.get(PEOPLE[key]).metadata.grants
})

after(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))
  rmSync(dir, { recursive: true, force: true })
})

const headersOf = (who, more = {}) => ({ ...(who ? { authorization: `Bearer ${tokens[who]}` } : {}), ...more })
const answerFor = async (key, options) => access.companionAccess(await (await importRoute("lib/identity.ts")).identityOfPerson(PEOPLE[key]), options)
const held_ = (answer) => Object.fromEntries(answer.companions.map((c) => [c.id, [c.use, c.start]]))
const askDoor = async (who, query = {}) => {
  const r = await door.GET(new Request(`https://miadi.test/api/companion/access?${new URLSearchParams(query)}`, { headers: headersOf(who) }))
  return { status: r.status, cache: r.headers.get("cache-control"), body: await r.json() }
}
const start = async (who, body) => {
  const r = await starts.POST(new NextRequest("https://miadi.test/api/tide/companion", { method: "POST", headers: headersOf(who, { "content-type": "application/json" }), body: JSON.stringify(body) }))
  return { status: r.status, body: await r.json(), tide: existsSync(argsFile) ? JSON.parse(readFileSync(argsFile, "utf8")) : null }
}
/** One request through the relay, and the request the service then received, if any. */
const through = async (who, method, route, query = {}, headers = {}) => {
  asked = []
  const url = `https://miadi.test/api/chronicle/companion/${route}?${new URLSearchParams({ episode: EPISODE, ...query })}`
  const r = await relay[method](new NextRequest(url, { method, headers: headersOf(who, { host: "miadi.test", ...headers }), ...(method === "POST" ? { body: "sound", duplex: "half" } : {}) }), { params: Promise.resolve({ path: route.split("/") }) })
  return { status: r.status, body: await r.json(), sent: asked.find((one) => one.path === `/api/${route}`) ?? null }
}

test("each companion of the factory has two permissions, assigned from the list /admin draws, and an admin holds them", async () => {
  const { COMPANION_SEATS } = await import("@miadi/companion-ui/seat")
  const ids = COMPANION_SEATS.flatMap((one) => [`companion_use_${one}`, `companion_start_${one}`])
  assert.deepEqual(permissions.PERMISSION_CATALOG.filter((entry) => entry.id.startsWith("companion_")).map((entry) => entry.id), ids)
  assert.ok(permissions.PERMISSION_CATALOG.filter((entry) => ids.includes(entry.id)).every((entry) => entry.label && entry.description))
  assert.deepEqual(held_(await answerFor("ada")), Object.fromEntries(COMPANION_SEATS.map((one) => [one, [true, true]])))
  assert.deepEqual(held_(await answerFor("ben")), Object.fromEntries(COMPANION_SEATS.map((one) => [one, [false, false]])))
})

test("starting a companion includes talking with it, and one permission says nothing of another companion", async () => {
  give("ben", "companion_start_orpheus")
  assert.deepEqual(held_(await answerFor("ben")), { mia: [false, false], orpheus: [true, true] })
  give("ben", "companion_use_mia")
  assert.deepEqual(held_(await answerFor("ben")), { mia: [true, false], orpheus: [false, false] })
})

test("a seat in the Root Circle opens the episode and the conversations of its circle", async () => {
  const answer = await answerFor("ben", { episode: EPISODE })
  assert.deepEqual(answer.person, { id: PEOPLE.ben, name: "Ben" })
  assert.equal(answer.administrator, false)
  assert.deepEqual(answer.episodes, { [EPISODE]: { why: "seat", ceremonies: [ROOT, IN_ROOT] } })
  assert.deepEqual((await answerFor("ben")).episodes, answer.episodes, "asked for every episode, the same")
})

test("the administrator's role opens no conversation: a seat does", async () => {
  const ada = await answerFor("ada")
  assert.equal(ada.administrator, true)
  assert.deepEqual(ada.episodes, {})
  assert.deepEqual((await answerFor("ana")).episodes[EPISODE], { why: "seat", ceremonies: [ROOT, IN_ROOT] })
})

test("a seat in another circle of the episode opens what is held there, and not the episode", async () => {
  assert.deepEqual((await answerFor("eve")).episodes, { [EPISODE]: { why: null, ceremonies: [IN_RIVER] } })
  assert.deepEqual((await answerFor("fay")).episodes, { [OTHER]: { why: null, ceremonies: [ELSEWHERE] } }, "having taken part in a ceremony opens that ceremony")
})

test("a login reaches a person by address, or by GitHub handle when it is a GitHub login", async () => {
  const who = async (login) => (await access.identityOfLogin(login))?.person.name ?? null
  assert.equal(await who("Ben@Example.org"), "Ben")
  assert.equal(await who("dov-made-up@github"), "Dov")
  assert.equal(await who("nobody@github"), null)
  assert.equal(await who("nobody@example.org"), null)
  assert.equal(await who(""), null)
  assert.equal(await who("gus@example.org"), null, "a deactivated person opens nothing")
  assert.deepEqual(access.loginsOf({ email: "ben@example.org", github_handle: "ben" }), ["ben@example.org", "ben@github"])
  assert.deepEqual(access.loginsOf({ github_handle: "Dov-Made-Up" }), ["Dov-Made-Up@github"])
  assert.deepEqual(access.loginsOf({}), [])
})

test("the door answers for oneself, and for another login only to whoever looks after people", async () => {
  const own = await askDoor("ben", { episode: EPISODE })
  assert.deepEqual([own.status, own.cache, own.body.person.name, own.body.episodes[EPISODE].why], [200, "no-store", "Ben", "seat"])
  assert.equal((await askDoor(null)).status, 401)
  assert.equal((await askDoor("ben", { login: "eve@example.org" })).status, 403)
  for (const who of ["ada", "writer"]) {
    const dov = await askDoor(who, { login: "dov-made-up@github" })
    assert.deepEqual([dov.status, dov.body.person.name, Object.keys(dov.body.episodes)], [200, "Dov", [EPISODE]])
  }
  const nobody = await askDoor("ada", { login: "nobody@example.org" })
  assert.deepEqual([nobody.status, nobody.body.person, nobody.body.administrator, nobody.body.episodes], [200, null, false, {}])
  assert.ok(nobody.body.companions.every((c) => !c.use && !c.start))
})

test("a wheel that does not answer is an error, never an answer that opens or closes", async () => {
  assert.equal((await askDoor("writer", { login: "ben@example.org" })).status, 200)
  wheelUp = false
  const { status, body } = await askDoor("writer", { login: "ben@example.org" })
  assert.ok(status >= 500, `answered ${status}`)
  assert.equal("episodes" in body, false)
})

test("a person given the start of one companion starts that one, where their seat opens the episode", async () => {
  give("ben", "companion_start_orpheus")
  const may = await (await starts.GET(new NextRequest("https://miadi.test/api/tide/companion", { headers: headersOf("ben") }))).json()
  assert.deepEqual(may, { open: true, companions: ["orpheus"] })
  const done = await start("ben", { episode: 901, seat: "orpheus" })
  assert.equal(done.status, 200)
  assert.ok(done.tide.includes("--person=Ben"))
  assert.equal(done.tide[done.tide.indexOf("--episode") + 1], EPISODE)
  rmSync(argsFile)
  assert.equal((await start("ben", { ceremony: IN_ROOT, seat: "orpheus" })).status, 200)
  rmSync(argsFile)
  for (const [body, said] of [
    [{ episode: 901, seat: "mia" }, /may not start Mia/],
    [{ episode: 901 }, /may not start Mia/],
    [{ episode: 901, seat: "orpheus", archive: true }, /archives/],
    [{ episode: 902, seat: "orpheus" }, /Root Circle is not open/],
    [{ ceremony: IN_RIVER, seat: "orpheus" }, /not open to you/],
  ]) {
    const { status, body: answer, tide } = await start("ben", body)
    assert.equal(status, 403, JSON.stringify(body))
    assert.match(answer.error, said)
    assert.equal(tide, null, "tide was not asked")
  }
})

test("a seat alone, or the permission to talk, starts nothing; an administrator starts as before", async () => {
  assert.ok([401, 403, 404].includes((await start("ben", { episode: 901, seat: "orpheus" })).status))
  give("ben", "companion_use_orpheus")
  assert.ok([401, 403, 404].includes((await start("ben", { episode: 901, seat: "orpheus" })).status))
  assert.equal((await start(null, { episode: 901 })).status, 401)
  assert.equal(existsSync(argsFile), false)
  assert.equal((await start("ana", { episode: 902, seat: "mia" })).status, 200)
})

test("what runs in an episode is shown to a person who may start one, where it opens to them", async () => {
  const see = async (who, query) => {
    const r = await running.GET(new NextRequest(`https://miadi.test/api/tide/companion/running?${new URLSearchParams(query)}`, { headers: headersOf(who) }))
    return [r.status, ((await r.json()).companions ?? []).map((c) => c.seat)]
  }
  assert.equal((await see("ben", { episode: EPISODE }))[0], 403)
  give("ben", "companion_start_orpheus")
  give("eve", "companion_start_orpheus")
  assert.deepEqual(await see("ben", { episode: EPISODE }), [200, ["mia"]], "the episode's own, and not the river circle's")
  assert.deepEqual(await see("eve", { episode: EPISODE }), [200, ["orpheus"]], "the river circle's, and not the episode's own")
})

test("the relay gives a ceremony's conversation to whoever reads that ceremony, and to nobody else", async () => {
  assert.equal((await through("ben", "GET", "thread", { ceremony: IN_ROOT })).status, 200)
  assert.equal((await through("eve", "GET", "thread", { ceremony: IN_RIVER })).status, 200)
  assert.equal((await through("ana", "GET", "thread", { ceremony: IN_RIVER })).status, 200, "an administrator, as in the site's rooms")
  assert.equal((await through("writer", "GET", "thread", { ceremony: IN_RIVER })).status, 200)
  for (const [who, query, status] of [
    ["ben", { ceremony: IN_RIVER }, 403],
    ["eve", { ceremony: IN_ROOT }, 403],
    ["eve", {}, 403],
    ["fay", {}, 403],
    [null, { ceremony: IN_ROOT }, 401],
    [null, {}, 401],
    ["ben", { ceremony: ELSEWHERE }, 404],
  ]) {
    const { status: got, sent } = await through(who, "GET", "thread", query)
    assert.deepEqual([got, sent], [status, null], `${who} ${JSON.stringify(query)}`)
  }
  assert.equal((await through("eve", "GET", "replies", { ceremony: IN_RIVER })).status, 403, "the service answers the episode's own replies there")
  assert.equal((await through("ben", "GET", "episodes")).status, 403, "every episode's list is a writer's")
})

test("through the relay a seat reads; recording asks for the permission, and starting for the other", async () => {
  assert.equal((await through("ben", "GET", "thread")).status, 200)
  const refused = await through("ben", "POST", "takes")
  assert.deepEqual([refused.status, refused.sent], [403, null])
  assert.match(refused.body.error, /Talk with Mia/)
  give("ben", "companion_use_mia")
  const kept = await through("ben", "POST", "takes")
  assert.deepEqual([kept.status, kept.sent.query.start], [200, "0"], "kept, and it starts nobody")
  assert.equal((await through("ben", "POST", "takes", { start: "1" })).sent.query.start, "0")
  assert.equal((await through("ben", "POST", "takes", { ceremony: IN_ROOT })).status, 403, "Orpheus is another companion")
  give("ben", "companion_start_mia")
  assert.equal((await through("ben", "POST", "takes")).sent.query.start, undefined)
  assert.equal((await through("ana", "POST", "takes")).sent.query.start, undefined)
})

test("what a seat opens is read from one moment, the same for every person and every episode", async () => {
  const from = access.SEAT_READS_FROM
  assert.equal(new Date(from).toISOString(), from)
  assert.equal(access.NO_COMPANION_ACCESS.seat_from, from)
  for (const who of ["ada", "ben", "ana"]) assert.equal((await answerFor(who)).seat_from, from, who)
})

test("the relay tells the service from when a seat reads, and says no such thing of a writer", async () => {
  const told = async (who, method, route, query = {}, headers = {}) => {
    const { status, sent } = await through(who, method, route, query, { "x-miadi-since": "2020-01-01T00:00:00.000Z", ...headers })
    assert.equal(status, 200, `${who} ${route}`)
    return sent.headers["x-miadi-since"]
  }
  const from = access.SEAT_READS_FROM
  assert.equal(await told("ben", "GET", "thread"), from, "never the caller's own word")
  assert.equal(await told("ben", "GET", "thread", { ceremony: IN_ROOT }), from)
  assert.equal(await told("ben", "GET", "replies"), from)
  assert.equal(await told("eve", "GET", "thread", { ceremony: IN_RIVER }), from, "a seat in another circle, by its ceremony")
  give("ben", "companion_use_mia")
  assert.equal(await told("ben", "POST", "takes"), from)
  for (const who of ["ana", "writer"]) assert.equal(await told(who, "GET", "thread"), undefined, who)
})

test("the relay signs its caller, by each login they have", async () => {
  const said = { "tailscale-user-login": "ana@example.org", "x-miadi-login": "ana@example.org" }
  const named = async (who, headers) => {
    const { sent } = await through(who, "GET", "thread", {}, headers)
    return [sent.headers["x-miadi-login"], sent.headers["tailscale-user-login"]]
  }
  assert.deepEqual(await named("ben", said), [encodeURIComponent("ben@example.org"), undefined])
  assert.deepEqual(await named("dov", said), [encodeURIComponent("Dov-Made-Up@github"), undefined])
  nodes.get(PEOPLE.ben).metadata.github_handle = "Ben-Made-Up"
  assert.deepEqual(await named("ben", said), [["ben@example.org", "Ben-Made-Up@github"].map(encodeURIComponent).join(","), undefined])
  delete nodes.get(PEOPLE.ben).metadata.github_handle
  assert.deepEqual(await named("writer", said), [undefined, undefined])
  assert.deepEqual(await named("writer", { ...said, host: SERVICE, "x-forwarded-for": "100.101.102.103", "tailscale-user-login": HOST_LOGIN }), [encodeURIComponent(HOST_LOGIN), undefined], "the tailnet's own word, as the site's gate reads it")
})

/** What was said in this episode before a seat reads and after, and in a conversation of the river circle's ceremony. */
const SAID = { before: "2026-12-10T10:00:00.000Z", after: "2026-12-26T10:00:00.000Z" }
const spoken = (n, at, episode, source = "phone-capture") => ({ id: `${String(n).repeat(8)}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`, timestamp: at, text: `made-up words ${n}`, lang: "en", persona: "mia", audio_file: `${n}.mp3`, pwd: "/x", listened: false, source, metadata: { episode } })
const HELD = `${EPISODE}/ceremonies/${IN_RIVER}/companion/2612081206-orpheus`
const VOICES = { old: spoken(1, SAID.before, EPISODE), late: spoken(2, SAID.after, EPISODE), recording: spoken(3, SAID.before, EPISODE, "some-session"), river: spoken(4, SAID.after, HELD) }
const nameOf = (id) => Object.keys(VOICES).find((name) => VOICES[name].id === id)
const seen = {
  voices: async (who, place = EPISODE) => {
    const r = await (await importRoute("app/api/voice/messages/route.ts")).GET(new Request(`https://miadi.test/api/voice/messages?${new URLSearchParams({ episode: place })}`, { headers: headersOf(who) }))
    return ((await r.json()).voices ?? []).map((one) => nameOf(one.messageId)).sort()
  },
  sound: async (who, name) => (await (await importRoute("app/api/voice/audio/[...key]/route.ts")).GET(new Request(`https://miadi.test/api/voice/audio/${VOICES[name].audio_file}`, { headers: headersOf(who) }), { params: Promise.resolve({ key: [VOICES[name].audio_file] }) })).status,
  marks: async (who) => {
    const r = await (await importRoute("app/api/chronicle/diagrams/marks/route.ts")).GET(new NextRequest(`https://miadi.test/api/chronicle/diagrams/marks?${new URLSearchParams({ episode: EPISODE, file: "path.smdf.json" })}`, { headers: headersOf(who) }))
    return (await r.json()).marks.map((mark) => mark.id)
  },
  marksFile: async (who) => (await (await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts")).GET(new Request(`https://miadi.test/api/chronicle/episodes/${EPISODE}/files/diagrams/path.smdf.marks.json`, { headers: headersOf(who) }), { params: Promise.resolve({ ref: EPISODE, path: ["diagrams", "path.smdf.marks.json"] }) })).status,
}
const saySomething = () => {
  globalThis.__testVoiceMessages = Object.values(VOICES)
  mkdirSync(join(chronicle, EPISODE, "diagrams"), { recursive: true })
  writeFileSync(join(chronicle, EPISODE, "diagrams", "path.smdf.json"), JSON.stringify({ settings: { name: "Path" }, state: { name: "Root" } }))
  const mark = (id, at) => ({ id, kind: "comment", text: "made-up words", author: { id: "someone", name: "Someone", role: "person" }, at, status: "open", target: { kind: "element", elements: ["Root"] }, replies: [] })
  writeFileSync(join(chronicle, EPISODE, "diagrams", "path.smdf.marks.json"), JSON.stringify({ doc: "path.smdf.json", marks: [mark("m-old", SAID.before), mark("m-late", SAID.after)] }))
}

test("whoever the conversation is closed to reads and hears none of it at the episode's other doors", async () => {
  saySomething()
  for (const who of ["eve", "fay"]) {
    assert.equal((await through(who, "GET", "thread")).status, 403, who)
    assert.deepEqual(await seen.voices(who), ["recording"], `${who} keeps the episode's other recordings`)
    assert.deepEqual([await seen.sound(who, "old"), await seen.sound(who, "late"), await seen.sound(who, "recording")], [403, 403, 200], who)
    assert.deepEqual([await seen.marks(who), await seen.marksFile(who)], [[], 404], who)
  }
})

test("a seat reads and hears there from the moment it reads the conversation, and an administrator from the start", async () => {
  saySomething()
  assert.deepEqual(await seen.voices("ben"), ["late", "recording"])
  assert.deepEqual([await seen.sound("ben", "old"), await seen.sound("ben", "late")], [403, 200])
  assert.deepEqual([await seen.marks("ben"), await seen.marksFile("ben")], [["m-late"], 404])
  for (const who of ["ada", "ana", "writer"]) {
    assert.deepEqual(await seen.voices(who), ["late", "old", "recording"], who)
    assert.deepEqual([await seen.sound(who, "old"), await seen.marks(who), await seen.marksFile(who)], [200, ["m-old", "m-late"], 200], who)
  }
})

test("what is said in a ceremony's conversation is heard by whoever reads that ceremony", async () => {
  saySomething()
  assert.deepEqual([await seen.voices("eve", HELD), await seen.sound("eve", "river")], [["river"], 200])
  assert.deepEqual([await seen.voices("ben", HELD), await seen.sound("ben", "river")], [[], 403])
})

test("what a ceremony's page is given holds the voices of its own replies, and none of the episode's conversation", async () => {
  saySomething()
  const river = VOICES.river
  writeFileSync(join(chronicle, EPISODE, "ceremonies", IN_RIVER, "companion", "p1.jsonl"), `${JSON.stringify({ schema: "miadi.companion-exchange.v1", id: "reply:r1", ceremony_id: IN_RIVER, participation_id: `${IN_RIVER}/p1`, kind: "reply", at: SAID.before, item_id: "r1", text: river.text })}\n`)
  globalThis.__testVoiceMessages = [...Object.values(VOICES), { ...river, id: "55555555-aaaa-4aaa-8aaa-aaaaaaaaaaaa", pwd: VOICES.old.pwd, metadata: VOICES.old.metadata }]
  process.env.MIADI_API_URL = await listen((u, send) => send(200, { messages: globalThis.__testVoiceMessages }))
  const { GET } = await importRoute("app/api/ceremony/[id]/exchange/route.ts")
  const answer = await (await GET(new Request(`https://miadi.test/api/ceremony/${IN_RIVER}/exchange`, { headers: headersOf("eve") }), { params: Promise.resolve({ id: IN_RIVER }) })).json()
  assert.equal(answer.exchange.replies.length, 1)
  assert.deepEqual(answer.voices.map((one) => one.text), [river.text])
})

test("a reply's voice through the relay follows the conversation, and the service is told from when", async () => {
  const REPLY = "77777777-7777-4777-8777-777777777777"
  const kept = join(dir, "phone", "replies")
  mkdirSync(kept, { recursive: true })
  process.env.MIADI_PHONE_CAPTURE_STATE_DIR = join(dir, "phone")
  writeFileSync(join(kept, `${EPISODE}.jsonl`), `${JSON.stringify({ id: REPLY, episode: EPISODE, take: null, text: "made-up words", seat: "made-up", at: SAID.after })}\n`)
  for (const route of [`replies/${REPLY}/audio`, `replies/${REPLY}/steps/0/audio`]) {
    for (const who of ["eve", "fay"]) assert.deepEqual([(await through(who, "GET", route)).status, asked.length], [404, 0], `${who} ${route}`)
    assert.equal((await through(null, "GET", route)).status, 401)
    const ben = await through("ben", "GET", route)
    assert.deepEqual([ben.status, ben.sent.headers["x-miadi-since"]], [200, access.SEAT_READS_FROM])
    const ana = await through("ana", "GET", route)
    assert.deepEqual([ana.status, ana.sent.headers["x-miadi-since"]], [200, undefined])
  }
})

test("the conversation page shows a seat what was said since that moment", async () => {
  saySomething()
  const { readEpisodeCompanion } = await importRoute("app/chronicle/lib/episodeCompanion.ts")
  const voices = [VOICES.old, VOICES.late].map((one) => ({ id: one.id, at: one.timestamp, text: one.text, persona: "mia", source: one.source, src: `/api/voice/audio/${one.audio_file}` }))
  const words = (options) => readEpisodeCompanion(EPISODE, voices, { mayWrite: false, ...options }).thread.turns.map((turn) => [turn.kind, turn.at])
  assert.deepEqual(words({ from: access.SEAT_READS_FROM }).filter(([, at]) => at < access.SEAT_READS_FROM), [])
  assert.equal(words({ from: access.SEAT_READS_FROM }).length, 2)
  assert.equal(words({}).length, 4)
})
