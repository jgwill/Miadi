/**
 * What a companion and a person say to each other, against the real route handlers
 * (jgwill/Miadi#1367): a visitor of a public episode reads and hears none of it, and
 * neither does a person signed in whom no seat opens it to (jgwill/Miadi#1427; the seats
 * themselves are in companion-access.test.mjs).
 *
 * Run:
 *   node --experimental-transform-types --test tests/private-exchange.test.mjs
 *
 * The doors: the voices of an episode, one voice's audio, a companion reply's audio, a
 * drawing's marks by their route, by the episode's files and by /v. The chronicle, the
 * credentials and the ledger are the test's own; the wheel is a stub.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { JsonlCredentialStore } from "@medicine-wheel/community-identity"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: { "@/lib/wheel": "wheel-people.mjs", "@miadi/voice": "voice-ledger.mjs" },
  aliases: { "@miadi/voice-client": "packages/voice-client/dist/index.js" },
})

const OPEN = "2026-10-07-episode-902-open-to-everyone"
const OTHER = "2026-10-08-episode-903-open-too"
const CLOSED = "2026-10-09-episode-904-for-the-community"
const PERSON = "node:human:test:participant"
const REPLY = "11111111-1111-4111-8111-111111111111"
const DRAWING = "path.smdf.json"
const MARKS = "path.smdf.marks.json"
const SAID = "the words a person said to the seat"
const PUBLIC_HOST = "https://miadi.example.org"

const voice = (n, episode, source, persona = "mia") => {
  const id = `${String(n).repeat(8)}-2222-4222-8222-222222222222`
  return { id, timestamp: `2026-10-07T10:0${n}:00Z`, text: `${source} speaks`, lang: "en", persona, audio_file: `${id}.mp3`, pwd: "/x", listened: false, source, metadata: { episode } }
}
const V = {
  reply: voice(1, OPEN, "phone-capture"),
  report: voice(2, OPEN, "some-session"),
  teaching: voice(3, OPEN, "teaching", "miette"),
  // Says it teaches, but no text of the episode names it: nothing proves it is a reading.
  unnamed: voice(4, OPEN, "teaching", "miette"),
  // Named by the other episode's teaching, bound to this one.
  borrowed: voice(5, OPEN, "phone-capture"),
  closedTeaching: voice(6, CLOSED, "teaching", "miette"),
  // A conversation opened in its own ceremony binds its voices to a path inside the episode, not to
  // its folder, so asking whether that folder is closed never matched.
  inClosedCeremony: voice(7, `${CLOSED}/ceremonies/33333333-3333-4333-8333-333333333333/companion/20261007-mia`, "phone-capture"),
  inOpenCeremony: voice(8, `${OPEN}/ceremonies/33333333-3333-4333-8333-333333333333/companion/20261007-mia`, "phone-capture"),
}

let root, identityDir, repliesDir, service, token
let list, audio, marks, files, listing, companion, audience

const teaching = (slug, voiceId) => `---\nteaching: ${slug}\ntitle: A teaching\nvoice: ${voiceId}\n---\n\nWhat it teaches.\n`

function episode(folder, audienceName, voiceId) {
  const dir = path.join(root, folder)
  fs.mkdirSync(path.join(dir, "teachings"), { recursive: true })
  fs.mkdirSync(path.join(dir, "diagrams"))
  fs.writeFileSync(path.join(dir, "episode.yaml"), `episode: ${folder.match(/episode-(\d+)/)[1]}\ntitle: Under test\nstatus: open\naudience: ${audienceName}\n`)
  fs.writeFileSync(path.join(dir, "teachings", "one.md"), teaching("one", voiceId))
  fs.writeFileSync(path.join(dir, "diagrams", DRAWING), JSON.stringify({ settings: { name: "Path" }, state: { name: "Root" } }))
  fs.writeFileSync(
    path.join(dir, "diagrams", MARKS),
    JSON.stringify({ doc: DRAWING, marks: [{ id: "m1", kind: "comment", text: SAID, author: { id: "someone", name: "Someone" }, createdAt: "2026-10-07T10:00:00Z", status: "open", target: { kind: "element", elements: ["Root"] }, replies: [] }] }),
  )
}

before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "private-exchange-"))
  identityDir = fs.mkdtempSync(path.join(os.tmpdir(), "private-exchange-people-"))
  repliesDir = fs.mkdtempSync(path.join(os.tmpdir(), "private-exchange-replies-"))
  episode(OPEN, "public", V.teaching.id)
  episode(OTHER, "public", V.borrowed.id)
  episode(CLOSED, "community", V.closedTeaching.id)
  globalThis.__testVoiceMessages = Object.values(V)

  // The companion's own service: it knows one reply of the open episode.
  service = http.createServer((req, res) => {
    if (req.url.startsWith("/api/thread")) return res.end(JSON.stringify({ items: [{ kind: "reply", id: REPLY }] }))
    res.setHeader("content-type", "audio/mpeg")
    res.end("audio")
  })
  await new Promise((resolve) => service.listen(0, "127.0.0.1", resolve))

  process.env.MIADI_CHRONICLE_ROOT = root
  process.env.MIADI_IDENTITY_DIR = identityDir
  process.env.MIADI_PHONE_CAPTURE_STATE_DIR = repliesDir
  process.env.MIADI_PHONE_CAPTURE_URL = `http://127.0.0.1:${service.address().port}`
  process.env.MIADI_API_TOKEN_WRITER = "test-writer-token-private-exchange"
  process.env.MIADI_API_TOKEN_READER = "test-reader-token-private-exchange"
  delete process.env.MIADI_GATE_TRUST_LOOPBACK_HOST
  delete process.env.MIADI_TRUST_TAILNET_SERVICE
  delete process.env.MIADI_TAILNET_LOGINS
  token = (await new JsonlCredentialStore(path.join(identityDir, "credentials.jsonl")).issue(PERSON, "test")).token
  globalThis.__testWheelNodes = {
    [PERSON]: { id: PERSON, name: "Participant", type: "human", metadata: { kind: "person", role: "participant", status: "active", grants: [] }, created_at: "2026-10-01T00:00:00.000Z", updated_at: "2026-10-01T00:00:00.000Z" },
  }

  list = await importRoute("app/api/voice/messages/route.ts")
  audio = await importRoute("app/api/voice/audio/[...key]/route.ts")
  marks = await importRoute("app/api/chronicle/diagrams/marks/route.ts")
  files = await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts")
  listing = await importRoute("app/api/chronicle/episodes/[ref]/files/route.ts")
  companion = await importRoute("app/api/chronicle/companion/[...path]/route.ts")
  audience = await importRoute("lib/chronicle-audience.ts")
})

after(() => {
  service?.close()
  for (const dir of [root, identityDir, repliesDir]) if (dir) fs.rmSync(dir, { recursive: true, force: true })
})

const { NextRequest } = await import("next/server.js")
const ask = (url, bearer) => new NextRequest(`${PUBLIC_HOST}${url}`, { headers: { host: "miadi.example.org", ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) } })
const READERS = { reader: () => "test-reader-token-private-exchange", writer: () => "test-writer-token-private-exchange" }

const heardIn = async (folder, bearer) => (await (await list.GET(ask(`/api/voice/messages?episode=${folder}`, bearer))).json()).voices.map((v) => v.messageId)
const play = async (message, bearer) => (await audio.GET(ask(`/api/voice/audio/${message.audio_file}`, bearer), { params: Promise.resolve({ key: [message.audio_file] }) })).status
const fileOf = (name, bearer) => files.GET(ask(`/api/chronicle/episodes/${OPEN}/files/diagrams/${name}`, bearer), { params: Promise.resolve({ ref: OPEN, path: ["diagrams", name] }) })
const namesOf = async (bearer) => (await (await listing.GET(ask(`/api/chronicle/episodes/${OPEN}/files`, bearer), { params: Promise.resolve({ ref: OPEN }) })).json()).files.map((f) => f.relativePath)
const marksOf = async (bearer) => (await (await marks.GET(ask(`/api/chronicle/diagrams/marks?episode=${OPEN}&file=${DRAWING}`, bearer))).json()).marks
const replyAudio = (bearer) => companion.GET(ask(`/api/chronicle/companion/replies/${REPLY}/audio?episode=${OPEN}`, bearer), { params: Promise.resolve({ path: ["replies", REPLY, "audio"] }) })

test("a visitor is given only the voice a text of the episode names", async () => {
  assert.deepEqual(await heardIn(OPEN), [V.teaching.id])
  const text = await (await list.GET(ask(`/api/voice/messages?episode=${OPEN}`))).text()
  assert.ok(!text.includes("phone-capture speaks") && !text.includes("some-session speaks"), "no word of a held voice")
})

test("a visitor plays that voice and no other, by its own address", async () => {
  assert.equal(await play(V.teaching), 200)
  for (const name of ["reply", "report", "unnamed", "borrowed", "closedTeaching", "inClosedCeremony", "inOpenCeremony"]) assert.equal(await play(V[name]), 401, name)
})

test("a visitor does not hear a companion's reply", async () => {
  assert.equal((await replyAudio()).status, 401)
})

test("a visitor reads no mark, at any of its doors, and still reads the drawing", async () => {
  assert.deepEqual(await marksOf(), [])
  const refused = await fileOf(MARKS)
  assert.equal(refused.status, 404)
  assert.ok(!(await refused.text()).includes(SAID))
  assert.equal((await fileOf(DRAWING)).status, 200)
  const names = await namesOf()
  assert.ok(names.includes(`diagrams/${DRAWING}`) && !names.includes(`diagrams/${MARKS}`))
  assert.equal(audience.isPublicChronicleFile(path.join(root, OPEN, "diagrams", MARKS)), false)
  assert.equal(audience.isPublicChronicleFile(path.join(root, OPEN, "diagrams", DRAWING)), true)
})

test("a different spelling of the marks file is refused too", async () => {
  const res = await files.GET(ask(`/api/chronicle/episodes/${OPEN}/files/teachings/../diagrams/${MARKS}`), { params: Promise.resolve({ ref: OPEN, path: ["teachings", "..", "diagrams", MARKS] }) })
  assert.ok(res.status >= 400)
  assert.ok(!(await res.text()).includes(SAID))
})

for (const [who, bearer] of Object.entries(READERS)) {
  test(`nothing changes for a caller with the ${who}'s token`, async () => {
    const t = bearer()
    assert.deepEqual((await heardIn(OPEN, t)).sort(), [V.reply, V.report, V.teaching, V.unnamed, V.borrowed].map((m) => m.id).sort())
    for (const name of ["reply", "report", "unnamed", "borrowed", "inClosedCeremony", "inOpenCeremony"]) assert.equal(await play(V[name], t), 200, name)
    assert.equal((await replyAudio(t)).status, 200)
    assert.deepEqual((await marksOf(t)).map((m) => m.text), [SAID])
    assert.equal((await fileOf(MARKS, t)).status, 200)
    assert.ok((await namesOf(t)).includes(`diagrams/${MARKS}`))
  })
}

test("a person signed in, with no seat, keeps the episode's recordings and reads nothing of the conversation", async () => {
  assert.deepEqual((await heardIn(OPEN, token)).sort(), [V.report, V.teaching, V.unnamed].map((m) => m.id).sort())
  for (const name of ["report", "teaching", "unnamed"]) assert.equal(await play(V[name], token), 200, name)
  for (const name of ["reply", "borrowed", "inClosedCeremony", "inOpenCeremony"]) assert.equal(await play(V[name], token), 403, name)
  assert.equal((await replyAudio(token)).status, 404)
  assert.deepEqual(await marksOf(token), [])
  assert.equal((await fileOf(MARKS, token)).status, 404)
  assert.ok(!(await namesOf(token)).includes(`diagrams/${MARKS}`))
  assert.equal((await fileOf(DRAWING, token)).status, 200)
})

test("an episode for the community still answers a visitor as before", async () => {
  assert.equal((await list.GET(ask(`/api/voice/messages?episode=${CLOSED}`))).status, 404)
})

test("an episode whose manifest cannot be opened stays closed to a visitor", { skip: process.getuid?.() === 0 && "root opens every file" }, async () => {
  const manifest = path.join(root, CLOSED, "episode.yaml")
  fs.chmodSync(manifest, 0)
  try {
    assert.equal(audience.hiddenFrom(false, CLOSED), true)
    assert.equal(audience.isPublicChronicleFile(path.join(root, CLOSED, "teachings", "one.md")), false)
    assert.equal(audience.hiddenFrom(true, CLOSED), false, "a person signed in still enters")
  } finally {
    fs.chmodSync(manifest, 0o644)
  }
  assert.equal(audience.hiddenFrom(false, OPEN), false)
})
