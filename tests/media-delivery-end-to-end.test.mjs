/**
 * A client's file, the real connector, Miadi's real door, a real commit (jgwill/Miadi#1390).
 *
 * Run (after packages/connector and packages/inquiry-weave are built):
 *   node --experimental-transform-types --test tests/media-delivery-end-to-end.test.mjs
 *
 * The connector's own build talks over HTTP to the route handlers of app/api/chronicle/episodes/[ref]/media. The media
 * door is a stand-in that counts what it is given, and the chronicle is a throwaway repository.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { createHash, randomBytes } from "node:crypto"
import { createServer } from "node:http"
import { mkdtempSync, readdirSync, rmSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Readable } from "node:stream"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos } from "../packages/inquiry-weave/test/door-fixtures.mjs"
import { createConnectorApp } from "../packages/connector/dist/index.js"
import { configFromEnv } from "../packages/connector/dist/config.js"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const EP = "2026-12-20-episode-700-a-film"
const [ADMIN, ASKER] = ["node:human:1:admin", "node:human:2:asker"]
const node = (id, name, role) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: true }, created_at: "2026-10-20T00:00:00.000Z", updated_at: "2026-10-20T00:00:00.000Z" })
const sha = (b) => createHash("sha256").update(b).digest("hex")
// Larger than any socket buffer, so an answer given before the end of a body is really given early.
const V1 = randomBytes(6 * 1024 * 1024)
const film = { schema: "miadi.film.v1", name: "un-film", in_force: { version: "v2" }, versions: [{ version: "v1", render: "exports/v1.mp4" }, { version: "v2", render: "exports/v2.mp4", media: `miadi-media:${"b".repeat(64)}` }], made: [{ path: "exports/v1.mp4", sha256: sha(V1), bytes: V1.length }] }

let repos, temp, tokens, servers, base, connector, storage
const listen = (handler) => new Promise((resolve) => { const s = createServer(handler); s.listen(0, "127.0.0.1", () => resolve(s)) })
const at = (s) => `http://127.0.0.1:${s.address().port}`

before(async () => {
  repos = await makeChronicleRepos()
  temp = mkdtempSync(join(tmpdir(), "miadi-e2e-"))
  storage = []
  const media = await listen(async (req, res) => {
    const hash = createHash("sha256")
    for await (const c of req) hash.update(c)
    const digest = hash.digest("hex")
    storage.push({ digest, nature: req.headers["x-miadi-nature"], method: req.method, url: req.url })
    res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ digest }))
  })
  Object.assign(process.env, { NODE_ENV: "development", TMPDIR: temp, MIADI_API_TOKEN_WRITER: "test-writer-token-1390-end-to-end-000", MIADI_IDENTITY_DIR: mkdtempSync(join(temp, "identity-")), MIADI_MEDIA_DELIVERY_DIR: join(temp, "approvals"), MIADI_CHRONICLE_ROOT: repos.chronicleRoot, MIADI_MEDIA_DOOR_INTERNAL_URL: at(media), MIADI_MEDIA_DOOR_URL: "https://media.example.test" })
  for (const k of ["MIADI_API_TOKEN_READER", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_TAILNET_LOGINS", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_PRIVATE_MEDIA_DIRS"]) delete process.env[k]
  globalThis.__testWheelNodes = { [ADMIN]: node(ADMIN, "Admin", "admin"), [ASKER]: node(ASKER, "Asker", "participant") }
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  tokens = Object.fromEntries(await Promise.all([ADMIN, ASKER].map(async (id) => [id, (await store.issue(id, "test")).token])))
  const dir = join(repos.chronicleRoot, EP)
  await mkdir(join(dir, "film/x"), { recursive: true })
  await writeFile(join(dir, "episode.yaml"), "episode: 700\ntitle: A film\n")
  await writeFile(join(dir, "film/x/film.json"), `${JSON.stringify(film, null, 1)}\n`)
  git(repos.gitRoot, "add", "--", `miadi-chronicle/${EP}`)
  git(repos.gitRoot, "commit", "-q", "-m", "fixture: episode")
  git(repos.gitRoot, "push", "-q", "origin", "main")
  const route = await importRoute("app/api/chronicle/episodes/[ref]/media/route.ts")
  // What Next does with a request: the body as a stream, the answer sent when it is ready.
  const miadi = await listen(async (req, res) => {
    const m = /^\/api\/chronicle\/episodes\/([^/]+)\/(files|media)$/.exec(req.url)
    if (m?.[2] === "files") return res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ episode: { path: EP, number: 700, title: "A film" }, files: [] }))
    if (!m) return res.writeHead(404).end("{}")
    const request = new Request(`https://miadi.example.test${req.url}`, { method: req.method, headers: { ...req.headers, host: "miadi.example.test" }, body: Readable.toWeb(req), duplex: "half" })
    const answer = await route[req.method](request, { params: Promise.resolve({ ref: m[1] }) })
    res.writeHead(answer.status, { "content-type": "application/json" }).end(await answer.text())
  })
  const people = { [tokens[ADMIN]]: { id: ADMIN, name: "Admin", role: "admin", api_tier: "write", permissions: ["*"] }, [tokens[ASKER]]: { id: ASKER, name: "Asker", role: "participant", api_tier: "read", permissions: [] } }
  connector = createConnectorApp({ ...configFromEnv({}), publicUrl: "https://mcp.example", miadiUrl: at(miadi), stateDir: mkdtempSync(join(temp, "connector-")), inquiryRoot: undefined, inquiryRepo: undefined }, { identify: async (t) => (people[t] ? { ...people[t], token: t } : null), draftReviewEnv: {}, tokenAttemptsPerWindow: 1000, log: () => {} })
  const mcp = await listen(connector.app)
  servers = [media, miadi, mcp]
  base = at(mcp)
})
after(async () => {
  for (const s of servers ?? []) { s.closeAllConnections(); s.close() }
  await repos?.cleanup()
  rmSync(temp, { recursive: true, force: true })
})

async function tool(who, name, args) {
  const r = await fetch(`${base}/mcp`, { method: "POST", headers: { authorization: `Bearer ${tokens[who]}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })
  return JSON.parse((await r.json()).result.content[0].text)
}
const approve = (id) => fetch(`${base}/approve/${encodeURIComponent(id)}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ person_token: tokens[ADMIN], decision: "approve", version: "1" }) })
const put = async (id, body) => {
  const r = await fetch(`${base}/deliveries/${encodeURIComponent(id)}`, { method: "PUT", headers: { authorization: `Bearer ${tokens[ASKER]}` }, body })
  return { status: r.status, body: await r.json() }
}
const commits = () => Number(git(repos.origin, "rev-list", "--count", "main"))
const record = () => readFile(join(repos.chronicleRoot, EP, "film/x/film.json"), "utf8")
const leftovers = () => readdirSync(temp).filter((f) => f.startsWith("miadi-delivery-"))
const ask = (over = {}) => tool(ASKER, "request_media_delivery", { episode: "700", title: "Un film, v1", nature: "rendering", film: "un-film", version: "v1", sha256: sha(V1), bytes: V1.length, mime_type: "video/mp4", ...over })

test("a film's earlier version: asked, approved, sent, stored once, named by one line in one pushed commit", async () => {
  const [n, was] = [commits(), await record()]
  const r = await ask()
  assert.equal(r.approval_state, "awaiting_approval", JSON.stringify(r))
  assert.equal(r.body.opens_at, "https://media.example.test/700/un-film/v1")
  assert.equal((await approve(r.id)).status, 200)
  assert.deepEqual([commits(), await record(), storage.length], [n, was, 0], "an approval stores nothing by itself")

  const other = Buffer.from(V1)
  other[other.length - 1] ^= 1
  const refused = await put(r.id, other)
  assert.deepEqual([refused.status, refused.body.error], [422, "digest_mismatch"])
  assert.deepEqual([commits(), await record(), storage.length, leftovers()], [n, was, 0, []])

  // Two at once: one is taken, the other is told so or finds it done.
  const both = await Promise.all([put(r.id, V1), put(r.id, V1)])
  assert.ok(both.some((x) => x.status === 201), JSON.stringify(both))
  assert.ok(both.every((x) => [200, 201, 409].includes(x.status)), JSON.stringify(both))
  assert.equal((await put(r.id, V1)).body.already, true)
  assert.deepEqual([commits(), storage.map((s) => [s.digest, s.nature, s.method, s.url]), leftovers()], [n + 1, [[sha(V1), "rendering", "PUT", "/o"]], []])
  const now = await record()
  assert.equal(now.split("\n").length, was.split("\n").length + 1)
  assert.equal(JSON.parse(now).versions[0].media, `miadi-media:${sha(V1)}`)
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%B"), new RegExp(`Asked by Asker, approved by Admin\\.\\nRequest: ${r.id}`))
  assert.equal((await ask()).state, "already_in_the_episode")
})

test("the approver loses the right before a large file comes: the reason reaches whoever sends it", async () => {
  const r = await ask({ film: undefined, version: undefined, name: "other", title: "Another", sha256: sha(V1.subarray(1)), bytes: V1.length - 1 })
  await approve(r.id)
  globalThis.__testWheelNodes[ADMIN] = node(ADMIN, "Admin", "participant")
  const said = await put(r.id, V1.subarray(1))
  assert.deepEqual([said.status, said.body.error], [409, "approver_lost_access"], "Miadi answers before the body ends, and its words are kept")
  assert.equal(storage.length, 1)
})

test("a companion's recording, sent by a client under its own name, is refused before a person is asked", async () => {
  const voice = Buffer.from("a companion's reply, recorded")
  await mkdir(join(repos.chronicleRoot, EP, "captures"), { recursive: true })
  await writeFile(join(repos.chronicleRoot, EP, "captures/mia-reply-20261223T142537.mp3"), voice)
  const n = storage.length
  const said = await ask({ film: undefined, version: undefined, name: "reply", title: "A reply", sha256: sha(voice), bytes: voice.length, mime_type: "audio/mpeg", file_name: "mia-reply-20261223T142537.mp3" })
  assert.equal(said.approval_state, undefined, JSON.stringify(said))
  assert.match(JSON.stringify(said), /private_media/)
  assert.equal(storage.length, n)
})
