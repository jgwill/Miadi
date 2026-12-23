/**
 * A finished piece delivered to an episode, /api/chronicle/episodes/{ref}/media (jgwill/Miadi#1390).
 *
 * Run:
 *   node --experimental-transform-types --test tests/episode-media-delivery.test.mjs
 *
 * Every write lands in a throwaway git repository, and the media door is a stub on this host. Nothing here touches
 * /srv/miadi, the storage or the real wheel.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { createHash, createHmac } from "node:crypto"
import { createServer } from "node:http"
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos } from "../packages/inquiry-weave/test/door-fixtures.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs" } })

const WRITER = "test-writer-token-jgwill-miadi-1390-writer"
const EP = "2026-12-20-episode-700-a-film"
const SONG = Buffer.from("a finished song, as bytes")
const sha = (b) => createHash("sha256").update(b).digest("hex")
const ADMIN = "node:human:1:admin"
const KEEPER = "node:human:2:keeper"
const GUEST = "node:human:3:guest"
const person = (id, name, role, extra = {}) => ({ id, name, type: "human", metadata: { kind: "person", role, api_access: true, ...extra }, created_at: "2026-10-20T00:00:00.000Z", updated_at: "2026-10-20T00:00:00.000Z" })

let repos, route, delivery, door, tokens, temp
const stored = []
let doorSays = null

before(async () => {
  repos = await makeChronicleRepos()
  door = createServer(async (req, res) => {
    const parts = []
    for await (const c of req) parts.push(c)
    const body = Buffer.concat(parts)
    stored.push({ method: req.method, url: req.url, headers: req.headers, body })
    const [status, answer] = doorSays ?? [201, { digest: sha(body) }]
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(answer))
  })
  await new Promise((r) => door.listen(0, "127.0.0.1", r))
  temp = mkdtempSync(join(tmpdir(), "miadi-delivery-test-"))
  Object.assign(process.env, {
    NODE_ENV: "development",
    TMPDIR: temp,
    MIADI_API_TOKEN_WRITER: WRITER,
    MIADI_IDENTITY_DIR: mkdtempSync(join(temp, "identity-")),
    MIADI_MEDIA_DELIVERY_DIR: join(temp, "approvals"),
    MIADI_CHRONICLE_ROOT: repos.chronicleRoot,
    MIADI_MEDIA_DOOR_INTERNAL_URL: `http://127.0.0.1:${door.address().port}`,
    MIADI_MEDIA_DOOR_URL: "https://media.example.test/",
  })
  for (const k of ["MIADI_API_TOKEN_READER", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_TAILNET_LOGINS", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_DELIVERY_MAX_BYTES", "MIADI_PRIVATE_MEDIA_DIRS"]) delete process.env[k]
  const store = new JsonlCredentialStore(join(process.env.MIADI_IDENTITY_DIR, "credentials.jsonl"))
  tokens = Object.fromEntries(await Promise.all([ADMIN, KEEPER, GUEST].map(async (id) => [id, (await store.issue(id, "test")).token])))
  const dir = join(repos.chronicleRoot, EP)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "episode.yaml"), "episode: 700\ntitle: A film\naudience: community\n")
  git(repos.gitRoot, "add", "--", `miadi-chronicle/${EP}`)
  git(repos.gitRoot, "commit", "-q", "-m", "fixture: episode")
  git(repos.gitRoot, "push", "-q", "origin", "main")
  route = await importRoute("app/api/chronicle/episodes/[ref]/media/route.ts")
  delivery = await importRoute("lib/media-delivery.ts")
})
beforeEach(() => {
  stored.length = 0
  doorSays = null
  globalThis.__testWheelNodes = {
    [ADMIN]: person(ADMIN, "Admin", "admin"),
    [KEEPER]: person(KEEPER, "Keeper", "participant", { grants: ["episode_hold_media"] }),
    [GUEST]: person(GUEST, "Guest", "participant"),
  }
})
after(async () => {
  door?.close()
  await repos?.cleanup()
})

const URL_ = `https://miadi.example.test/api/chronicle/episodes/700/media`
const ctx = (ref = "700") => ({ params: Promise.resolve({ ref }) })
const outside = { host: "miadi.example.test", "x-forwarded-for": "203.0.113.9" }
const post = async (body, token, ref) => {
  const r = await route.POST(new Request(URL_, { method: "POST", headers: { ...outside, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }), ctx(ref))
  return { status: r.status, body: await r.json() }
}
const put = async (bytes, grant, { ref, headers = {} } = {}) => {
  const r = await route.PUT(new Request(URL_, { method: "PUT", headers: { ...outside, ...(grant ? { "x-miadi-delivery": grant } : {}), ...headers }, body: bytes, duplex: "half" }), ctx(ref))
  return { status: r.status, body: await r.json() }
}
const piece = (bytes = SONG, over = {}) => ({ target: { kind: "piece", name: "song" }, title: "La chanson finie", sha256: sha(bytes), bytes: bytes.length, mime_type: "audio/mpeg", nature: "rendering", file_name: "song.mp3", requested_by: "Agent", request: "media_delivery_request:1", ...over })
const commits = () => Number(git(repos.origin, "rev-list", "--count", "main"))
const manifest = () => readFile(join(repos.chronicleRoot, EP, "episode.yaml"), "utf8")
const leftovers = () => readdirSync(temp).filter((f) => f.startsWith("miadi-delivery-"))

test("a dry run and an approval change nothing: no byte, no file, no commit", async () => {
  const [n, before_] = [commits(), await manifest()]
  const dry = await post({ ...piece(), dry_run: true }, tokens[GUEST])
  assert.equal(dry.status, 200, JSON.stringify(dry.body))
  assert.deepEqual([dry.body.record, dry.body.open, dry.body.already, dry.body.visitors], ["episode.yaml", "https://media.example.test/700/song", false, false])
  assert.equal(dry.body.delivery, undefined)
  const approved = await post(piece(), tokens[ADMIN])
  assert.equal(approved.status, 201)
  assert.ok(approved.body.delivery)
  assert.deepEqual([commits(), await manifest(), stored.length], [n, before_, 0])
})

test("only a person with the write tier approves", async () => {
  assert.equal((await post(piece(), null)).status, 401)
  assert.equal((await post({ ...piece(), dry_run: true }, null)).status, 401)
  assert.equal((await post(piece(), WRITER)).body.error, "person_required", "the shared token is nobody")
  const guest = await post(piece(), tokens[GUEST])
  assert.equal(guest.status, 403)
  assert.match(guest.body.message, /does not write|no API access/)
  assert.equal((await post(piece(), tokens[KEEPER])).status, 403, "describing images is another permission")
})

test("what is private, too large or of another kind is refused at the first question", async () => {
  for (const [over, status, error] of [
    [{ file_name: "captures/261223142537/a.m4a" }, 403, "private_media"],
    [{ file_name: "261223142537.m4a" }, 403, "private_media"],
    [{ title: "ceremonies/x/note" }, 403, "private_media"],
    [{ nature: "take" }, 403, "private_media"],
    [{ nature: undefined }, 403, "private_media"],
    [{ bytes: 100 * 1024 * 1024 + 1 }, 413, "too_large"],
    [{ mime_type: "text/html" }, 422, "invalid_media"],
    [{ target: { kind: "film_version", film: "none", version: "v1" } }, 422, "invalid_media"],
    [{ target: "episode.yaml" }, 422, "invalid_media"],
  ]) {
    const r = await post({ ...piece(SONG, over), dry_run: true }, tokens[ADMIN])
    assert.deepEqual([r.status, r.body.error], [status, error], JSON.stringify(over))
  }
  assert.equal((await post({ ...piece(), dry_run: true }, tokens[ADMIN], "999")).status, 404)
})

test("a private recording is refused by its bytes, under its own name, at the question, at the approval and when it comes", async (t) => {
  t.mock.method(console, "error", () => {})
  const captures = join(repos.chronicleRoot, EP, "Captures")
  const phone = mkdtempSync(join(temp, "phone-page-"))
  t.after(() => { delete process.env.MIADI_PRIVATE_MEDIA_DIRS; rmSync(captures, { recursive: true, force: true }) })
  await mkdir(captures)
  const names = ["mia-reply-20261223T142537.mp3", "take-7.m4a", "phone-261223142537.m4a"]
  for (const name of names) {
    const voice = Buffer.from(`what was said in ${name}`)
    await writeFile(join(captures, name), voice)
    for (const over of [{ dry_run: true }, {}]) {
      const r = await post({ ...piece(voice, { file_name: name }), ...over }, tokens[ADMIN])
      assert.deepEqual([r.status, r.body.error, r.body.delivery], [403, "private_media", undefined], name)
      assert.ok(!r.body.message.includes(repos.chronicleRoot))
    }
  }

  // Kept where the setting says, outside the Chronicle.
  const reply = Buffer.from("a companion's voice on the phone page")
  writeFileSync(join(phone, "r.mp3"), reply)
  assert.equal((await post({ ...piece(reply), dry_run: true }, tokens[ADMIN])).status, 200)
  process.env.MIADI_PRIVATE_MEDIA_DIRS = phone
  assert.equal((await post({ ...piece(reply), dry_run: true }, tokens[ADMIN])).body.error, "private_media")

  // Approved, then recorded as private before its bytes came.
  const late = Buffer.from("approved first")
  const { delivery: grant } = (await post(piece(late, { target: { kind: "piece", name: "late" } }), tokens[ADMIN])).body
  await writeFile(join(captures, "late.m4a"), late)
  assert.equal((await put(late, grant)).body.error, "private_media")

  // A folder that cannot be read: nothing was compared, so nothing passes.
  chmodSync(captures, 0)
  const unread = await post({ ...piece(), dry_run: true }, tokens[ADMIN])
  chmodSync(captures, 0o700)
  assert.deepEqual([unread.status, unread.body.error], [503, "not_compared"])
  assert.match(unread.body.message, /could not be compared with the private recordings/)
  assert.ok(!unread.body.message.includes(temp) && !unread.body.message.includes(repos.chronicleRoot))
  assert.equal(stored.length, 0)
})

test("the recordings are read for a piece that can be delivered, asked by someone who may: nothing else costs a reading", async (t) => {
  t.mock.method(console, "error", () => {})
  const captures = join(repos.chronicleRoot, EP, "captures")
  await mkdir(captures)
  // Closed, so a question that reads the recordings says it could not.
  chmodSync(captures, 0)
  t.after(() => { chmodSync(captures, 0o700); rmSync(captures, { recursive: true, force: true }) })
  assert.equal((await post({ ...piece(), dry_run: true }, tokens[GUEST])).body.error, "not_compared")
  const typed = await post({ ...piece(SONG, { mime_type: "text/html" }), dry_run: true }, tokens[GUEST])
  assert.deepEqual([typed.status, typed.body.error], [422, "invalid_media"])
  assert.equal((await post(piece(), tokens[GUEST])).status, 403)
  assert.equal((await post(piece(), WRITER)).body.error, "person_required")
  assert.equal((await post(piece(), tokens[ADMIN])).body.error, "not_compared")
})

test("the media door's own refusal of a private recording reaches whoever sends it", async () => {
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  doorSays = [403, { error: "private_media", message: "This file is a private recording." }]
  const r = await put(SONG, grant)
  assert.deepEqual([r.status, r.body.error, r.body.message], [403, "private_media", "This file is a private recording."])
})

test("no token signs a delivery, and only what a person approved here is taken", async () => {
  const [n, before_] = [commits(), await manifest()]
  const grant = { episode: EP, media: { target: { kind: "piece", name: "song" }, title: "La chanson finie", sha256: sha(SONG), bytes: SONG.length, mime_type: "audio/mpeg", approved_by: "Admin" }, approver: { id: ADMIN, name: "Admin" }, exp: Date.now() + 60_000 }
  const payload = Buffer.from(JSON.stringify(grant)).toString("base64url")
  const signedWith = (key) => `${payload}.${createHmac("sha256", key).update(payload).digest("base64url")}`
  // What a session that carries the shared writer token can make by itself.
  const byWriter = signedWith(createHmac("sha256", WRITER).update("miadi/media-delivery/v1").digest())
  assert.equal((await put(SONG, byWriter)).status, 401)
  assert.deepEqual([stored.length, commits(), await manifest()], [0, n, before_])

  // The secret is the app's own, made at the first approval, and no other account reads it.
  const dir = process.env.MIADI_MEDIA_DELIVERY_DIR
  await rm(dir, { recursive: true, force: true })
  assert.equal((await post(piece(), tokens[ADMIN])).status, 201)
  assert.equal(statSync(dir).mode & 0o777, 0o700)
  for (const f of readdirSync(dir)) assert.equal(statSync(join(dir, f)).mode & 0o777, 0o600, f)
  const secret = readFileSync(join(dir, "secret"), "utf8").trim()
  assert.ok(secret.length >= 43 && !secret.includes(WRITER))
  assert.ok(!readFileSync(join(dir, "approved.jsonl"), "utf8").includes(secret))

  // Signed with that very secret, and approved by nobody.
  assert.equal((await put(SONG, delivery.signDelivery(grant))).status, 401)
  assert.equal(stored.length, 0)
})

test("a secret that another account could read is replaced, and what it signed ends", async (t) => {
  const said = []
  t.mock.method(console, "error", (...a) => said.push(a.join(" ")))
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  const file = join(process.env.MIADI_MEDIA_DELIVERY_DIR, "secret")
  const was = readFileSync(file, "utf8")
  chmodSync(file, 0o640)
  assert.equal((await put(SONG, grant)).status, 401)
  assert.notEqual(readFileSync(file, "utf8"), was)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.match(said.join("\n"), /secret/)
  assert.ok(!said.join("\n").includes(was.trim()))
  // A list whose last line was cut still holds the others, and takes the next.
  const { delivery: next } = (await post(piece(), tokens[ADMIN])).body
  writeFileSync(join(process.env.MIADI_MEDIA_DELIVERY_DIR, "approved.jsonl"), '{"at":"cut', { flag: "a" })
  await post(piece(), tokens[ADMIN])
  doorSays = [500, { error: "down" }]
  assert.equal((await put(SONG, next)).body.error, "storage_unavailable", "it is taken, and the storage is asked")
})

test("bytes that are not the approved ones reach neither the storage nor the episode, and leave no file", async () => {
  const [n, before_] = [commits(), await manifest()]
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  const other = Buffer.from(SONG)
  other[3] ^= 1
  assert.equal((await put(other, grant)).body.error, "digest_mismatch")
  assert.equal((await put(Buffer.concat([SONG, SONG]), grant)).body.error, "size_mismatch")
  assert.equal((await put(SONG.subarray(1), grant)).body.error, "size_mismatch")
  assert.equal((await put(SONG, grant, { headers: { "content-length": "9999999" } })).body.error, "size_mismatch")
  // A body that never says it ends: read only one part past what was approved.
  let pulled = 0
  const endless = new ReadableStream({ pull(c) { pulled++; c.enqueue(Buffer.alloc(16)) } })
  assert.equal((await put(endless, grant)).body.error, "size_mismatch")
  assert.ok(pulled < 6, `read ${pulled} parts`)
  assert.deepEqual([stored.length, commits(), await manifest(), leftovers()], [0, n, before_, []])
})

test("an approval that is absent, changed, of another secret, ended or of another episode opens nothing", async () => {
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  const [payload, mac] = grant.split(".")
  const said = JSON.parse(Buffer.from(payload, "base64url"))
  const larger = Buffer.from(JSON.stringify({ ...said, media: { ...said.media, sha256: sha(Buffer.from("x")), bytes: 1 } })).toString("base64url")
  const foreign = delivery.signDelivery(said, { MIADI_MEDIA_DELIVERY_DIR: join(temp, "another-host") })
  for (const g of [null, "x", `${payload}.`, `${larger}.${mac}`, foreign, `${grant}.x`]) assert.equal((await put(SONG, g)).status, 401, String(g).slice(0, 12))
  assert.equal((await put(SONG, delivery.approveDelivery({ ...said, exp: Date.now() - 1 }))).body.error, "delivery_expired")
  assert.equal((await put(SONG, delivery.approveDelivery({ ...said, episode: "2026-01-01-episode-001-other" }))).status, 403)
  globalThis.__testWheelNodes[ADMIN] = person(ADMIN, "Admin", "participant")
  assert.equal((await put(SONG, grant)).body.error, "approver_lost_access")
  assert.equal(stored.length, 0)
})

test("a body that stops coming is let go, with no file left", async () => {
  const silent = new ReadableStream({ start(c) { c.enqueue(Buffer.alloc(4)) } })
  await assert.rejects(delivery.receiveApproved(silent, { bytes: 10, sha256: sha(SONG) }, { idleMs: 40 }), (e) => e.code === "too_slow")
  let i = 0
  const dripping = new ReadableStream({ async pull(c) { await new Promise((r) => setTimeout(r, 15)); c.enqueue(Buffer.from([i++])) } })
  await assert.rejects(delivery.receiveApproved(dripping, { bytes: 1000, sha256: sha(SONG) }, { idleMs: 1000, totalMs: 80 }), (e) => e.code === "too_slow")
  assert.deepEqual(leftovers(), [])
})

test("a storage that refuses leaves the episode as it was", async () => {
  const [n, before_] = [commits(), await manifest()]
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  for (const says of [[500, { error: "down" }], [201, { digest: "0".repeat(64) }]]) {
    doorSays = says
    assert.equal((await put(SONG, grant)).body.error, "storage_unavailable")
  }
  assert.deepEqual([commits(), await manifest(), leftovers()], [n, before_, []])
})

test("the approved bytes are stored once and named once, in one pushed commit that says who asked and who approved", async () => {
  const n = commits()
  const { delivery: grant } = (await post(piece(), tokens[ADMIN])).body
  const done = await put(SONG, grant)
  assert.equal(done.status, 201, JSON.stringify(done.body))
  assert.deepEqual([done.body.open, done.body.address, done.body.push.state], ["https://media.example.test/700/song", `miadi-media:${sha(SONG)}`, "pushed"])
  const [sent] = stored
  assert.deepEqual([sent.method, sent.url, sent.headers["x-miadi-nature"], sent.headers["x-miadi-stage"], sent.headers["x-miadi-episode"], sent.headers["x-miadi-name"], sent.headers["content-type"]], ["PUT", "/o", "rendering", "distributed", EP, "song", "audio/mpeg"])
  assert.ok(sent.body.equals(SONG))
  assert.match(git(repos.gitRoot, "log", "-1", "--format=%B"), /Asked by Agent, approved by Admin\./)
  const again = await put(SONG, grant)
  assert.deepEqual([again.status, again.body.already], [200, true])
  assert.deepEqual([stored.length, commits(), (await manifest()).split(sha(SONG)).length - 1, leftovers()], [1, n + 1, 1, []])
})
