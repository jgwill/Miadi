/**
 * A companion in a ceremony (jgwill/Miadi#1197):
 *
 *   POST /api/tide/companion                takes a ceremony, checks it for the person who asks,
 *                                           and hands it to tide with their name
 *   GET  /api/tide/companion                whether the caller may open a seat
 *   GET  /api/ceremony/<id>/exchange        what was said with a companion there
 *   lib/ceremony-exchange.ts                the same words, matched for the circle's memory
 *
 * Run:
 *   node --experimental-transform-types --test tests/companion-in-ceremony.test.mjs
 *
 * The wheel is a stub in this file, tide a script that keeps the arguments it was given, and the
 * episodes are made in a temporary folder. The words in them are invented.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" } })

const T0 = "2026-12-08T12:00:00.000Z"
const ANA = "node:human:1789710464906:anaadm"
const BEN = "node:human:1789710466321:benmem"
const STRANGER = "node:human:1796000000009:strngr"
const CIRCLE = "circle:1796000000000:part01"
const EPISODE = "2026-12-01-episode-901-a-made-up-episode"
const OTHER = "2026-12-02-episode-902-another-made-up-episode"
const ROOT = "11111111-71d8-415f-a3ea-61064bdee6d4"
const SECOND = "22222222-71d8-415f-a3ea-61064bdee6d4"
const CLOSED = "33333333-71d8-415f-a3ea-61064bdee6d4"
const LOOSE = "44444444-71d8-415f-a3ea-61064bdee6d4"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })
const held = (id, more) => ({ id, type: "talking_circle", direction: "east", participants: [ANA, BEN], medicines_used: [], intentions: ["a made-up circle"], timestamp: T0, circle_id: CIRCLE, ...more })

const nodes = new Map(
  [person(ANA, "Ana", "admin"), person(BEN, "Ben", "participant"), person(STRANGER, "Stranger", "participant"), circleNode({ id: CIRCLE, name: "Episode 901 Root Circle", intention: "a made-up circle", facilitator_id: ANA }, T0)].map((n) => [n.id, n]),
)
const edges = [membershipEdge(ANA, CIRCLE, "facilitator", T0), membershipEdge(BEN, CIRCLE, "member", T0)]
const ceremonies = new Map(
  [
    held(ROOT, { episode_path: EPISODE, episode_number: 901, source: `https://miadi.test/api/chronicle/episodes/${EPISODE}/circle` }),
    held(SECOND, { episode_path: EPISODE }),
    held(CLOSED, { episode_path: EPISODE }),
    held("55555555-71d8-415f-a3ea-61064bdee6d4", { type: "closing", episode_path: EPISODE, closes: CLOSED }),
    held(LOOSE, {}),
  ].map((c) => [c.id, c]),
)

const dir = mkdtempSync(join(tmpdir(), "miadi-companion-ceremony-"))
const chronicle = join(dir, "chronicle")
const argsFile = join(dir, "args.json")
const answerFile = join(dir, "answer.json")
const tokens = {}
let server
let door
let exchangeDoor
let matchExchanges
let exchangeForPrompt

const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n"

function episodes() {
  for (const name of [EPISODE, OTHER]) {
    mkdirSync(join(chronicle, name), { recursive: true })
    writeFileSync(join(chronicle, name, "episode.yaml"), `number: ${/episode-(\d+)/.exec(name)[1]}\ntitle: A made-up episode\n`)
  }
  const take = join(chronicle, EPISODE, "captures", "261208120010")
  mkdirSync(take, { recursive: true })
  writeFileSync(join(take, "capture.json"), JSON.stringify({ storedAt: "2026-12-08T12:00:10.000Z", audio: { filename: "take.m4a" } }))
  writeFileSync(join(take, "take.m4a"), "sound")
  writeFileSync(join(take, "transcription_261208120010_EN.txt"), "Can the river path be drawn before the bridge?")
  const kept = join(chronicle, EPISODE, "ceremonies", ROOT, "companion")
  mkdirSync(kept, { recursive: true })
  writeFileSync(
    join(kept, "p1.jsonl"),
    jsonl([
      { schema: "miadi.companion-exchange.v1", id: "take:261208120010", ceremony_id: ROOT, participation_id: `${ROOT}/p1`, kind: "take", at: "2026-12-08T12:00:10.000Z", take: "261208120010", item_id: "261208120010", path: "captures/261208120010" },
      { schema: "miadi.companion-exchange.v1", id: "reply:r1", ceremony_id: ROOT, participation_id: `${ROOT}/p1`, kind: "reply", at: "2026-12-08T12:01:00.000Z", item_id: "r1", answers: "261208120010", text: "Yes, the river path comes first, and the bridge stands on it." },
    ]),
  )
}

before(async () => {
  episodes()
  server = createServer((request, response) => {
    const u = new URL(request.url, "http://stub")
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }
    if (u.pathname === "/api/nodes") return send(200, { nodes: [...nodes.values()] })
    if (u.pathname.startsWith("/api/nodes/")) {
      const id = decodeURIComponent(u.pathname.slice("/api/nodes/".length))
      return nodes.has(id) ? send(200, { node: nodes.get(id) }) : send(404, { error: "Node not found" })
    }
    if (u.pathname === "/api/edges") return send(200, { edges })
    if (u.pathname === "/api/ceremonies") {
      const closes = u.searchParams.get("closes")
      const list = [...ceremonies.values()].filter((c) => !closes || c.closes === closes)
      return send(200, { ceremonies: list, count: list.length, matched: list.length, truncated: false })
    }
    if (u.pathname.startsWith("/api/ceremonies/")) {
      const id = decodeURIComponent(u.pathname.slice("/api/ceremonies/".length))
      return ceremonies.has(id) ? send(200, { ceremony: ceremonies.get(id) }) : send(404, { error: "Ceremony not found" })
    }
    send(404, { error: `stub wheel has no ${u.pathname}` })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))

  const tide = join(dir, "tide")
  writeFileSync(
    tide,
    `#!/usr/bin/env node
const fs = require("node:fs")
fs.writeFileSync(${JSON.stringify(argsFile)}, JSON.stringify(process.argv.slice(2)))
const { exit, plan } = JSON.parse(fs.readFileSync(${JSON.stringify(answerFile)}, "utf8"))
process.stdout.write(JSON.stringify(plan))
process.exitCode = exit
`,
  )
  chmodSync(tide, 0o755)

  process.env.MIADI_CHRONICLE_MW_URL = `http://127.0.0.1:${server.address().port}`
  process.env.MIADI_IDENTITY_DIR = join(dir, "identity")
  process.env.MIADI_CHRONICLE_ROOT = chronicle
  process.env.TIDE_BIN = tide
  for (const name of ["MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_API_TOKEN_READER", "MIADI_API_TOKEN_WRITER", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_FACTORY_PERSON", "MIADI_VOICE_API_URL"]) delete process.env[name]
  mkdirSync(process.env.MIADI_IDENTITY_DIR, { recursive: true })
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  for (const [name, id] of Object.entries({ ana: ANA, ben: BEN, stranger: STRANGER })) tokens[name] = (await credentials.issue(id, "test")).token
  // Ana holds the factory's own account, so its seats are hers to open.
  const { factoryAccount } = await importRoute("lib/cockpit-accounts.ts")
  nodes.get(ANA).metadata.local_accounts = [factoryAccount()]
  door = await importRoute("app/api/tide/companion/route.ts")
  exchangeDoor = await importRoute("app/api/ceremony/[id]/exchange/route.ts")
  ;({ matchExchanges, exchangeForPrompt } = await importRoute("lib/ceremony-exchange.ts"))
})

beforeEach(() => {
  rmSync(argsFile, { force: true })
  writeFileSync(answerFile, JSON.stringify({ exit: 0, plan: { seat: "mia", action: "create", episode: { dir: join(chronicle, EPISODE) }, steps: [] } }))
})

after(async () => {
  await new Promise((resolve) => server?.close(resolve))
  rmSync(dir, { recursive: true, force: true })
})

async function open(who, body) {
  const { NextRequest } = await import("next/server.js")
  return door.POST(new NextRequest("http://localhost:3335/api/tide/companion", { method: "POST", headers: { ...(who ? { authorization: `Bearer ${tokens[who]}` } : {}), "content-type": "application/json" }, body: JSON.stringify(body) }))
}
const asked = () => (existsSync(argsFile) ? JSON.parse(readFileSync(argsFile, "utf8")) : null)
const after_ = (args, flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined)
const read = (who, ceremony, query = "") =>
  exchangeDoor.GET(new Request(`http://localhost:3335/api/ceremony/${ceremony}/exchange${query}`, { headers: who ? { authorization: `Bearer ${tokens[who]}` } : {} }), { params: Promise.resolve({ id: ceremony }) })

test("an episode alone goes to tide with the person's name and no ceremony: tide finds the root", async () => {
  const res = await open("ana", { episode: 901 })
  assert.equal(res.status, 200)
  const args = asked()
  assert.equal(after_(args, "--episode"), "901")
  assert.ok(args.includes("--person=Ana"))
  assert.equal(args.includes("--ceremony"), false)
})

test("a ceremony alone brings its own episode", async () => {
  const res = await open("ana", { ceremony: SECOND, seat: "orpheus" })
  assert.equal(res.status, 200)
  const args = asked()
  assert.equal(after_(args, "--episode"), EPISODE)
  assert.equal(after_(args, "--ceremony"), SECOND)
  assert.equal(after_(args, "--seat"), "orpheus")
})

test("a ceremony that cannot hold a companion is refused before tide is asked", async () => {
  for (const [body, status, said] of [
    [{ ceremony: "22222222" }, 400, /whole id/],
    [{ ceremony: 7 }, 400, /ceremony's id/],
    [{ ceremony: "99999999-71d8-415f-a3ea-61064bdee6d4" }, 404, /No ceremony/],
    [{ ceremony: LOOSE }, 409, /outside any episode/],
    [{ ceremony: SECOND, episode: "902" }, 409, /another episode/],
    [{ ceremony: CLOSED }, 409, /closed/],
    [{}, 400, /is required/],
  ]) {
    const res = await open("ana", body)
    assert.equal(res.status, status, JSON.stringify(body))
    assert.match((await res.json()).error, said)
    assert.equal(asked(), null, "tide was not asked")
  }
})

test("an episode with no root ceremony is refused with the reason tide gives", async () => {
  const refusal = "refused: the episode has no root ceremony"
  writeFileSync(answerFile, JSON.stringify({ exit: 4, plan: { seat: "mia", action: refusal, refusal: "Episode 902 has no root ceremony. Open its Root Circle first.", episode: { dir: join(chronicle, OTHER) }, steps: [] } }))
  const res = await open("ana", { episode: "902" })
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.plan.action, refusal)
  assert.match(body.message, /no root ceremony/)
})

test("only a person who may write opens a seat, and the page can ask first", async () => {
  const { NextRequest } = await import("next/server.js")
  const may = async (headers) => (await (await door.GET(new NextRequest("http://localhost:3335/api/tide/companion", { headers }))).json()).open
  assert.equal(await may({ authorization: `Bearer ${tokens.ana}` }), true)
  assert.equal(await may({ cookie: `miadi_identity=${tokens.ana}` }), true, "signed in on a page")
  assert.equal(await may({ authorization: `Bearer ${tokens.ben}` }), false)
  assert.equal(await may({}), false)
  assert.ok([401, 403, 404].includes((await open("ben", { episode: 901 })).status))
  assert.equal(asked(), null)
})

test("the exchange of a ceremony is read by who sits in it, the takes by a writer only", async () => {
  const whole = await read("ana", ROOT)
  assert.equal(whole.status, 200)
  const body = await whole.json()
  assert.deepEqual(body.episode, { path: EPISODE, number: 901 })
  assert.deepEqual(body.exchange.takes.map((t) => [t.id, t.text]), [["261208120010", "Can the river path be drawn before the bridge?"]])
  assert.deepEqual(body.exchange.replies.map((r) => r.id), ["r1"])
  assert.equal(body.takes_withheld, false)
  assert.deepEqual([body.total, body.shown], [2, 2])

  const member = await (await read("ben", ROOT)).json()
  assert.deepEqual(member.exchange.takes, [])
  assert.equal(member.takes_withheld, true)
  assert.equal(JSON.stringify(member).includes("river path be drawn"), false, "a take's words do not leave in another field")
  assert.deepEqual(member.exchange.replies.map((r) => r.id), ["r1"])

  assert.equal((await read("stranger", ROOT)).status, 403)
  assert.equal((await read(null, ROOT)).status, 401)
  assert.equal((await read("ana", "99999999-71d8-415f-a3ea-61064bdee6d4")).status, 404)
  assert.equal((await read("ana", ROOT, "?limit=none")).status, 400)
  const last = await (await read("ana", ROOT, "?limit=1")).json()
  assert.deepEqual([last.exchange.takes.length, last.exchange.replies.length, last.total, last.shown], [0, 1, 2, 1])
  assert.equal((await (await read("ana", SECOND)).json()).exchange, null, "nothing was said there")
})

test("the circle's memory finds the words of an exchange, and a take for a writer only", () => {
  const reach = [ceremonies.get(ROOT), ceremonies.get(SECOND), ceremonies.get(LOOSE)]
  const writer = matchExchanges("where does the river path go?", reach, { takes: true })
  assert.deepEqual(writer.map((s) => s.wheel_kind).sort(), ["companion reply", "take"])
  assert.ok(writer.every((s) => s.ceremony_id === ROOT && s.provider === "exchange"))
  const member = matchExchanges("where does the river path go?", reach, { takes: false })
  assert.deepEqual(member.map((s) => s.wheel_kind), ["companion reply"])
  assert.deepEqual(matchExchanges("tax returns of the moon", reach, { takes: true }), [])
  const prompt = exchangeForPrompt(member, () => "A made-up circle")
  assert.match(prompt, /in "A made-up circle": .*river path comes first/)
  assert.equal(exchangeForPrompt([], () => ""), "")
})
