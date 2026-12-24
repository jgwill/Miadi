/**
 * The companions that run in a place (jgwill/Miadi#1197): GET /api/tide/companion/running, read by the
 * ceremony's page, the talking circle, the episode's room and the cockpit.
 *
 * Run:
 *   node --experimental-transform-types --test tests/running-companions.test.mjs
 *
 * The wheel and phone-capture are stubs in this file, tmux is a script that prints a list, and the episodes
 * are made in a temporary folder. Every name and word in them is invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" } })

const T0 = "2026-12-08T12:00:00.000Z"
const ANA = "node:human:1789710464906:anaadm"
const BEN = "node:human:1789710466321:benmem"
const CLEO = "node:human:1789710466444:cleoad"
const CIRCLE = "circle:1796000000000:part01"
const EPISODE = "2026-12-01-episode-901-a-made-up-episode"
const ROOT = "11111111-71d8-415f-a3ea-61064bdee6d4"
const SECOND = "22222222-71d8-415f-a3ea-61064bdee6d4"
const THIRD = "33333333-71d8-415f-a3ea-61064bdee6d4"
const PHONE = "https://phone.example:8443"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })
const held = (id, more) => ({ id, type: "talking_circle", direction: "east", participants: [ANA, BEN], medicines_used: [], intentions: ["a made-up circle"], timestamp: T0, circle_id: CIRCLE, ...more })
const nodes = new Map(
  [person(ANA, "Ana", "admin"), person(BEN, "Ben", "participant"), person(CLEO, "Cleo", "admin"), circleNode({ id: CIRCLE, name: "The river circle", intention: "a made-up circle", facilitator_id: ANA }, T0)].map((n) => [n.id, n]),
)
const edges = [membershipEdge(ANA, CIRCLE, "facilitator", T0), membershipEdge(BEN, CIRCLE, "member", T0)]
const ceremonies = new Map(
  [
    held(ROOT, { episode_path: EPISODE, episode_number: 901, source: `https://miadi.test/api/chronicle/episodes/${EPISODE}/circle` }),
    held(SECOND, { episode_path: EPISODE }),
    held(THIRD, { episode_path: EPISODE, circle_id: "circle:1796000000000:other1" }),
  ].map((c) => [c.id, c]),
)

const OWN = { path: EPISODE, people: [], companion: { id: "mia", name: "Mia" }, presence: { state: "away", start: "" } }
const conversation = (ceremony, id, presence, more = {}) => ({ path: `${EPISODE}/ceremonies/${ceremony}/companion/${id}`, id, ceremony, at: "2026-12-08T12:05:00.000Z", people: ["Ana"], companion: { id: id.split("-")[1], name: "Mia" }, presence, ...more })

const dir = mkdtempSync(join(tmpdir(), "miadi-running-"))
const chronicle = join(dir, "chronicle")
const state = join(dir, "state")
const sessionsFile = join(dir, "sessions.txt")
const tokens = {}
const servers = []
let door
let words
let runState
/** What the stub of phone-capture answers next; null: it answers 500. */
let kept

const listen = async (handle) => {
  const server = createServer((request, response) => {
    const u = new URL(request.url, "http://stub")
    handle(u, (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}
const tmux = (...rows) => writeFileSync(sessionsFile, rows.map(([name, ageSeconds]) => `${Math.floor(Date.now() / 1000) - ageSeconds} ${name}`).join("\n") + "\n")

before(async () => {
  mkdirSync(join(chronicle, EPISODE, "ceremonies", ROOT), { recursive: true })
  mkdirSync(state, { recursive: true })
  writeFileSync(join(chronicle, EPISODE, "episode.yaml"), "number: 901\ntitle: A made-up episode\n")
  writeFileSync(join(chronicle, EPISODE, "ceremonies", ROOT, "notes.md"), `# Ceremony ${ROOT} — talking circle, east\n\n**Opened:** ${T0} by Ana through https://miadi.test/api/chronicle/episodes/${EPISODE}/circle\n`)
  const wheel = await listen((u, send) => {
    if (u.pathname === "/api/nodes") return send(200, { nodes: [...nodes.values()] })
    if (u.pathname.startsWith("/api/nodes/")) {
      const node = nodes.get(decodeURIComponent(u.pathname.slice("/api/nodes/".length)))
      return node ? send(200, { node }) : send(404, { error: "Node not found" })
    }
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname === "/api/ceremonies") {
      const circle = u.searchParams.get("circle_id")
      const list = [...ceremonies.values()].filter((c) => !circle || c.circle_id === circle)
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) {
      const ceremony = ceremonies.get(decodeURIComponent(u.pathname.slice("/api/ceremonies/".length)))
      return ceremony ? send(200, { ceremony }) : send(404, { error: "Ceremony not found" })
    }
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  const phone = await listen((u, send) => {
    if (!kept) return send(500, { success: false })
    const episode = u.searchParams.get("episode")
    if (u.pathname === "/api/conversations") return send(200, { success: true, episode, companions: [], conversations: kept })
    if (u.pathname === "/api/handoff") return send(200, { success: true, episode, phone: { label: "Phone page", href: `${PHONE}/?episode=${encodeURIComponent(episode)}` } })
    send(404, {})
  })
  const tmuxBin = join(dir, "tmux")
  writeFileSync(tmuxBin, `#!/bin/sh\ncat ${JSON.stringify(sessionsFile)}\n`)
  chmodSync(tmuxBin, 0o755)

  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_API_TOKEN_WRITER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_FACTORY_PERSON", "MIADI_VOICE_API_URL"]) delete process.env[name]
  Object.assign(process.env, {
    MIADI_CHRONICLE_MW_URL: wheel,
    MIADI_IDENTITY_DIR: join(dir, "identity"),
    MIADI_CHRONICLE_ROOT: chronicle,
    MIADI_PHONE_CAPTURE_URL: phone,
    MIADI_MIA_COMPANION_STATE_DIR: state,
    MIADI_URL_BASE: "https://miadi.test",
    TIDE_TMUX_BIN: tmuxBin,
  })
  mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ ana: ANA, ben: BEN, cleo: CLEO })) tokens[name] = (await credentials.issue(id, "test")).token
  // Ana holds the factory's own account. Cleo is an admin too, and holds none.
  const { factoryAccount } = await importRoute("lib/cockpit-accounts.ts")
  nodes.get(ANA).metadata.local_accounts = [factoryAccount()]
  door = await importRoute("app/api/tide/companion/running/route.ts")
  words = await importRoute("lib/running-companion-words.ts")
  ;({ runState } = await importRoute("lib/running-companions.ts"))
})

beforeEach(() => {
  kept = [OWN, conversation(SECOND, "2612081205-mia", { state: "listening", start: "" })]
  tmux(["episode-901-2612081205-mia-companion", 3600], ["another-session", 10])
})

after(async () => {
  await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))
  rmSync(dir, { recursive: true, force: true })
})

async function ask(who, query, headers = {}) {
  const { NextRequest } = await import("next/server.js")
  const r = await door.GET(new NextRequest(`https://miadi.test/api/tide/companion/running?${new URLSearchParams(query)}`, { headers: { ...(who ? { authorization: `Bearer ${tokens[who]}` } : {}), ...headers } }))
  return { status: r.status, cache: r.headers.get("cache-control"), body: await r.json() }
}

test("a ceremony says which companion runs in it, what it does, and the way to it", async () => {
  const { status, cache, body } = await ask("ana", { ceremony: SECOND })
  assert.equal(status, 200)
  assert.equal(cache, "no-store")
  assert.equal(body.answered, true)
  assert.equal(body.companions.length, 1)
  const [one] = body.companions
  assert.equal(one.state, "listening")
  assert.equal(one.session, "episode-901-2612081205-mia-companion")
  assert.deepEqual(one.people, ["Ana"])
  assert.equal(one.held.circle.name, "The river circle")
  assert.deepEqual(one.targets.map((t) => t.key), ["phone", "cockpit"])
  assert.equal(one.targets[0].href, `${PHONE}/?episode=${encodeURIComponent(one.place)}`)
  assert.equal(one.targets[1].href, "https://miadi.test/tide?mux=tmux&session=episode-901-2612081205-mia-companion")
  assert.ok(one.targets.every((t) => t.qr.startsWith("data:image/svg+xml")))
})

test("the circle, the episode and the cockpit's session name the same companion", async () => {
  for (const query of [{ circle: CIRCLE }, { episode: EPISODE }, { episode: "901" }, { session: "episode-901-2612081205-mia-companion" }]) {
    const { status, body } = await ask("ana", query)
    assert.equal(status, 200, JSON.stringify(query))
    assert.deepEqual(body.companions.map((c) => c.ceremony), [SECOND], JSON.stringify(query))
  }
  assert.deepEqual((await ask("ana", { session: "another-session" })).body, { companions: [], answered: true })
})

test("no address reaches a visitor, a member who opens no companion, or an admin without the factory's account", async () => {
  for (const [who, status] of [[null, 401], ["ben", 403], ["cleo", 403]]) {
    for (const query of [{ ceremony: SECOND }, { circle: CIRCLE }, { episode: EPISODE }, { session: "episode-901-2612081205-mia-companion" }]) {
      const said = await ask(who, query)
      assert.equal(said.status, status, `${who} ${JSON.stringify(query)}`)
      assert.equal(said.cache, "no-store")
      assert.doesNotMatch(JSON.stringify(said.body), /phone\.example|8443|qr|tmux/)
    }
  }
})

test("a person signed in on a page is answered as by their token", async () => {
  assert.equal((await ask(null, { ceremony: SECOND }, { cookie: `miadi_identity=${tokens.ana}` })).body.companions.length, 1)
  assert.equal((await ask(null, { ceremony: SECOND }, { cookie: `miadi_identity=${tokens.ben}` })).status, 403)
})

test("the episode's own companion is shown in its root ceremony, and not when none ever ran", async () => {
  assert.deepEqual((await ask("ana", { ceremony: ROOT })).body.companions, [])
  kept = [{ ...OWN, presence: { state: "listening", start: "" } }]
  tmux(["episode-901-mia-companion", 3600])
  const { body } = await ask("ana", { ceremony: ROOT })
  assert.equal(body.companions.length, 1)
  assert.equal(body.companions[0].own, true)
  assert.equal(body.companions[0].place, EPISODE)
  assert.equal((await ask("ana", { ceremony: SECOND })).body.companions.length, 0)
})

test("a companion just started is starting, then listening, then away when its session ended", async () => {
  const away = conversation(SECOND, "2612081205-mia", { state: "away", start: "" })
  const state_ = async () => (await ask("ana", { ceremony: SECOND })).body.companions[0].state
  kept = [away]
  tmux(["episode-901-2612081205-mia-companion", 20])
  assert.equal(await state_(), "starting")
  // Its listener armed and stopped since: it is not starting any more.
  writeFileSync(join(state, `${SECOND}.2612081205-mia.listening.json`), JSON.stringify({ state: "listening", at: new Date().toISOString() }))
  assert.equal(await state_(), "away")
  tmux(["another-session", 10])
  const { body } = await ask("ana", { ceremony: SECOND })
  assert.equal(body.companions[0].state, "away")
  // Its phone page stays, because a message there starts it again. Its pane is gone.
  assert.deepEqual(body.companions[0].targets.map((t) => t.key), ["phone"])
  assert.equal(body.companions[0].paneHref, undefined)
})

test("the state is the service's word first, then the session's age and heartbeat", () => {
  const now = Date.now()
  for (const state of ["listening", "answering", "answered", "waking"]) assert.equal(runState({ state }, { now }), state)
  assert.equal(runState({ state: "away", start: "starting" }, { now }), "starting")
  assert.equal(runState({ state: "away" }, { now, createdAt: now - 1000, beatAt: now - 60_000 }), "starting", "the heartbeat of an earlier session")
  assert.equal(runState({ state: "away" }, { now, createdAt: now - 8 * 60_000, beatAt: null }), "away", "a start that never listened")
  assert.equal(runState(undefined, { now }), "away")
})

test("when phone-capture does not answer, what runs is said to be unknown", async () => {
  kept = null
  const { status, body } = await ask("ana", { ceremony: SECOND })
  assert.equal(status, 200)
  assert.deepEqual(body, { companions: [], answered: false })
})

test("one question at a time, and a place that is not there is said", async () => {
  assert.equal((await ask("ana", {})).status, 400)
  assert.equal((await ask("ana", { ceremony: SECOND, circle: CIRCLE })).status, 400)
  assert.equal((await ask("ana", { ceremony: "99999999-71d8-415f-a3ea-61064bdee6d4" })).status, 404)
  assert.equal((await ask("ana", { episode: "904" })).status, 404)
})

test("a session's name tells its episode, its conversation and its seat", () => {
  assert.deepEqual(words.companionOfSessionName("episode-901-2612081205-mia-companion"), { episode: 901, stamp: "2612081205", seat: "mia" })
  assert.deepEqual(words.companionOfSessionName("episode-901-orpheus-companion"), { episode: 901, seat: "orpheus" })
  for (const name of [null, "", "episode-901-mia", "t8-mia-companion", "episode-901-mia-companion-2612081205"]) assert.equal(words.companionOfSessionName(name), null)
})

test("every state has its sentence", () => {
  for (const state of ["starting", "listening", "answering", "answered", "waking", "away"]) {
    assert.match(words.sayRunState({ name: "Mia", state }), /^Mia (is|has) /)
    assert.equal(typeof words.sayWhatNext({ name: "Mia", state }), "string")
    // When the phone service stopped answering, the last state is said as a past one.
    assert.match(words.sayLastState({ name: "Mia", state }), /^Mia (was|had) .* when last asked$/)
  }
})
