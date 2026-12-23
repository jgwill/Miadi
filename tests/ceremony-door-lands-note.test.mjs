/**
 * The ceremony door lands the note it writes (jgwill/Miadi#1229).
 *
 * POST /api/circles/<id>/ceremonies with an episode_path writes
 * ceremonies/<id>/notes.md into the episode's vessel. The Factory commits
 * and pushes that note for every authorized opener, so the other host
 * receives it with a pull. Explicit land: false leaves the note owed.
 *
 * Run:
 *   node --experimental-transform-types --test tests/ceremony-door-lands-note.test.mjs
 *
 * Every write lands in a throwaway git repository (bare origin, this host's
 * clone, the other host's clone) and a stub wheel in this file. Nothing here
 * touches /srv/miadi/episodes or http://127.0.0.1:8040.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createServer } from "node:http"
import { existsSync, mkdtempSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore, circleNode, membershipEdge } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos, pushFromOtherHost } from "../packages/inquiry-weave/test/door-fixtures.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-1229-ceremony"
const T0 = "2026-12-08T12:00:00.000Z"
const MIA = "node:human:1789710466321:95nnhl"
const NOOR = "node:human:1796000000001:noor01"
const CIRCLE = "circle:1796000000000:lands1"
const EPISODE = "2026-12-08-episode-592-the-assembly-s-seats-come-to-the-factory-s-circle"

const person = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: false }, created_at: T0, updated_at: T0 })

let repos
let server
let store
let route
let listRoute
let minted = 0
const tokens = {}

function reset() {
  store = {
    nodes: new Map([person(MIA, "Mia", "ceremony_facilitator"), person(NOOR, "Noor", "participant"), circleNode({ id: CIRCLE, name: "Episode 592 Root Circle", intention: "to hold the episode", facilitator_id: MIA }, T0)].map((n) => [n.id, n])),
    edges: [membershipEdge(MIA, CIRCLE, "facilitator", T0), membershipEdge(NOOR, CIRCLE, "member", T0)],
    ceremonies: [],
  }
}

before(async () => {
  reset()
  server = createServer(async (request, response) => {
    const u = new URL(request.url, "http://stub")
    let raw = ""
    for await (const chunk of request) raw += chunk
    const body = raw ? JSON.parse(raw) : undefined
    const send = (status, value) => {
      response.writeHead(status, { "content-type": "application/json" })
      response.end(JSON.stringify(value))
    }
    if (request.method === "GET" && u.pathname === "/api/nodes") {
      const type = u.searchParams.get("type")
      const kind = u.searchParams.get("kind")
      return send(200, { nodes: [...store.nodes.values()].filter((n) => (!type || n.type === type) && (!kind || n.metadata?.kind === kind)) })
    }
    if (request.method === "GET" && u.pathname.startsWith("/api/nodes/")) {
      const id = decodeURIComponent(u.pathname.slice("/api/nodes/".length))
      return store.nodes.has(id) ? send(200, { node: store.nodes.get(id) }) : send(404, { error: `Node not found: ${id}` })
    }
    if (request.method === "GET" && u.pathname === "/api/edges") return send(200, { edges: store.edges })
    if (request.method === "POST" && u.pathname === "/api/ceremonies") {
      const ceremony = { ...body, id: `cer-1229-${++minted}`, timestamp: new Date().toISOString() }
      store.ceremonies.push(ceremony)
      return send(201, { ceremony })
    }
    send(404, { error: `stub wheel has no ${request.method} ${u.pathname}` })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  repos = await makeChronicleRepos({ withHook: true })
  await pushFromOtherHost(repos, EPISODE, { manifest: "episode: 592\ntitle: The assembly's seats come to the factory's circle\n" })
  git(repos.gitRoot, "pull", "-q", "--rebase", "origin", "main")
  process.env.MIADI_CHRONICLE_MW_URL = `http://127.0.0.1:${server.address().port}`
  delete process.env.MW_API_URL
  delete process.env.MW_API_URL_OVERRIDE
  process.env.MIADI_CHRONICLE_ROOT = repos.chronicleRoot
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-ceremony-lands-"))
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_API_TOKEN_READER
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_FACTORY_PERSON
  const credentials = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  tokens.mia = (await credentials.issue(MIA, "test")).token
  route = await importRoute("app/api/circles/[id]/ceremonies/route.ts")
  listRoute = await importRoute("app/api/ceremony/list/route.ts")
})

beforeEach(reset)

after(async () => {
  await new Promise((resolve) => server?.close(resolve))
  await repos?.cleanup()
})

const open = (token, body) =>
  route.POST(
    new Request(`http://localhost:3335/api/circles/${CIRCLE}/ceremonies`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: CIRCLE }) },
  )

const notePath = (root, id) => join(root, "miadi-chronicle", EPISODE, "ceremonies", id, "notes.md")

test("a writer's ceremony lands its note: committed, pushed, and the other host has it after a pull", async () => {
  const res = await open(WRITER, { intention: "the seats of the assembly take their place", episode_path: EPISODE })
  assert.equal(res.status, 201)
  const body = await res.json()
  const id = body.ceremony.id
  assert.equal(body.note.written, true)
  assert.equal(body.note.relative_path, `ceremonies/${id}/notes.md`)
  assert.equal(body.landing.commit.state, "committed", JSON.stringify(body, null, 2))
  assert.equal(body.landing.push.state, "pushed", JSON.stringify(body, null, 2))
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", `miadi-chronicle/${EPISODE}`), "", "nothing of the episode is left uncommitted")
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%s"), new RegExp(`^ep592: ceremony ${id} opens \\(talking circle, Episode 592 Root Circle\\)`))
  git(repos.otherRoot, "pull", "-q", "--rebase", "origin", "main")
  assert.match(await readFile(notePath(repos.otherRoot, id), "utf8"), new RegExp(`# Ceremony ${id}`))
})

test("land: false keeps the note in the vessel and names the land door", async () => {
  const res = await open(WRITER, { intention: "held for now", episode_path: EPISODE, land: false })
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.note.written, true)
  assert.equal(body.landing, null)
  assert.equal(body.owedActions.length, 1)
  assert.match(body.owedActions[0], new RegExp(`^POST /api/chronicle/episodes/${EPISODE}/land`))
  assert.ok(existsSync(notePath(repos.gitRoot, body.ceremony.id)))
  assert.match(git(repos.gitRoot, "status", "--porcelain", "--", `miadi-chronicle/${EPISODE}`), /^\?\? /)
})

test("a facilitator's note lands by the Factory without sweeping up other work", async () => {
  const episode = join("miadi-chronicle", EPISODE)
  const draft = join(episode, "episode.yaml")
  const companion = join(episode, "ceremonies", "earlier", "companion", "p1.jsonl")
  await writeFile(join(repos.gitRoot, draft), "episode: 592\ntitle: Someone's manifest draft\n")
  git(repos.gitRoot, "add", "--", draft)
  await mkdir(join(repos.gitRoot, episode, "ceremonies", "earlier", "companion"), { recursive: true })
  await writeFile(join(repos.gitRoot, companion), "{}\n")
  const res = await open(tokens.mia, { intention: "a person opens it", episode_path: EPISODE })
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.note.written, true)
  assert.equal(body.landing.commit.state, "committed")
  assert.equal(body.landing.push.state, "pushed")
  assert.deepEqual(body.owedActions, [])
  assert.equal(git(repos.gitRoot, "show", "--format=", "--name-only", "HEAD"), join(episode, body.note.relative_path))
  assert.equal(git(repos.gitRoot, "diff", "--cached", "--name-only"), draft)
  git(repos.otherRoot, "pull", "-q", "--ff-only", "origin", "main")
  assert.ok(existsSync(notePath(repos.otherRoot, body.ceremony.id)))
  assert.equal(existsSync(join(repos.otherRoot, companion)), false)
  assert.match(git(repos.gitRoot, "status", "--porcelain", "--", companion), /^\?\? /)
})

test("the general ceremony creation door also lands the new note", async () => {
  const res = await listRoute.POST(new Request("http://localhost:3335/api/ceremony/list", {
    method: "POST",
    headers: { authorization: `Bearer ${WRITER}`, "content-type": "application/json" },
    body: JSON.stringify({ type: "talking_circle", direction: "east", intentions: ["share the note"], episode_path: EPISODE }),
  }))
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.note.written, true)
  assert.equal(body.landing.commit.state, "committed")
  assert.equal(body.landing.push.state, "pushed")
  assert.deepEqual(body.owedActions, [])
  git(repos.otherRoot, "pull", "-q", "--ff-only", "origin", "main")
  assert.ok(existsSync(notePath(repos.otherRoot, body.created.id)))
})

test("without an episode there is no note, nothing to land and nothing owed", async () => {
  const res = await open(WRITER, { intention: "a ceremony with no chronicle" })
  assert.equal(res.status, 201)
  const body = await res.json()
  assert.equal(body.note, undefined)
  assert.equal(body.landing, null)
  assert.deepEqual(body.owedActions, [])
})

test("land must be a boolean", async () => {
  const res = await open(WRITER, { intention: "x", episode_path: EPISODE, land: "yes" })
  assert.equal(res.status, 400)
  assert.equal(store.ceremonies.length, 0)
})
