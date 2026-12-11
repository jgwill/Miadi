/**
 * The shelf's share door and what tells people of a share (jgwill/Miadi#1005), proven against the
 * real route handlers and the real @miadi/inquiry-weave on a fixture shelf (a git repository with
 * a bare origin in a temporary folder). Nothing is shared with anyone real, and no mail leaves the
 * process: the mail stub keeps every message.
 *
 *   /api/research/reports/{folder}/shares   owner only; 404 for anyone who cannot read the folder;
 *                                           a circle the owner does not sit in; a deactivated
 *                                           person; withdraw status codes; the notice
 *   /api/research/shared                    what reaches a person, counted, for /me
 *   /api/circles/{id}/shared                what is shared with a circle, for its members
 *
 * Run:
 *   node --experimental-transform-types --test tests/research-shares-route.test.mjs
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "research-shares-access.mjs",
    "@/lib/wheel": "research-shares-wheel.mjs",
    "@/lib/mail": "research-shares-mail.mjs",
  },
})

const { circleNode, membershipEdge, personNode } = await import("@medicine-wheel/community-identity")
const { newArtefactWeave, writeArtefactWeave, readArtefactWeave } = await import("@miadi/inquiry-weave")

const OWNER = { id: "node:human:1:owner", name: "An owner", role: "participant", tier: null }
const ADMIN = { id: "node:human:2:admin", name: "An admin", role: "admin", tier: "write" }
const READER = { id: "node:human:3:reader", name: "A reader", role: "participant", tier: null, email: "reader@example.invalid" }
const STRANGER = { id: "node:human:4:stranger", name: "A stranger", role: "participant", tier: null }
const GONE = { id: "node:human:5:gone", name: "A deactivated person", role: "participant", tier: null }
const QUIET = { id: "node:human:6:quiet", name: "No address", role: "participant", tier: null }
const CIRCLE_IN = "circle:1:owner-sits"
const EPISODE = "2026-11-12-episode-584-synthetic"
const CIRCLE_OUT = "circle:2:owner-does-not"
const FOLDER = "fixture-report-261112-abc"

let base
let shares
let sharedRoute
let circleRoute
let episodeRoute
let saveRoute
let lib

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
const S = () => globalThis.__sharesTest
const node = (p) => personNode({ id: p.id, name: p.name, role: p.role, ...(p.email ? { email: p.email } : {}) })

before(async () => {
  base = fs.mkdtempSync(path.join(os.tmpdir(), "research-shares-route-"))
  const origin = path.join(base, "shelf.git")
  const root = path.join(base, "shelf")
  execFileSync("git", ["init", "--bare", "--initial-branch=main", origin], { stdio: "ignore" })
  execFileSync("git", ["clone", "--quiet", origin, root], { stdio: "ignore" })
  git(root, "config", "user.name", "shelf-test")
  git(root, "config", "user.email", "shelf-test@example.invalid")
  git(root, "checkout", "-q", "-b", "main")
  const inquiryRoot = path.join(root, "prototypes", "artefacts")
  process.env.MIADI_CHRONICLE_ROOT = path.join(base, "chronicle")
  fs.mkdirSync(path.join(process.env.MIADI_CHRONICLE_ROOT, EPISODE), { recursive: true })
  fs.mkdirSync(path.join(inquiryRoot, FOLDER), { recursive: true })
  fs.writeFileSync(path.join(root, "README.md"), "shelf\n")
  fs.writeFileSync(path.join(inquiryRoot, FOLDER, "report.md"), "# A fixture report\n\nWritten for this test only.\n")
  await writeArtefactWeave(path.join(inquiryRoot, FOLDER), { ...newArtefactWeave(path.join(inquiryRoot, FOLDER)), owner: { person_id: OWNER.id, name: OWNER.name }, visibility: "private", issue: "example/fixtures#310", issue_url: "https://github.com/example/fixtures/issues/310" })
  git(root, "add", "--", "README.md", "prototypes")
  git(root, "commit", "-q", "-m", "fixture shelf")
  git(root, "push", "-q", "-u", "origin", "main")
  process.env.MIADI_INQUIRY_DIR = inquiryRoot

  const gone = personNode({ id: GONE.id, name: GONE.name, role: GONE.role })
  gone.metadata.status = "deactivated"
  globalThis.__sharesTest = {
    people: Object.fromEntries([OWNER, ADMIN, READER, STRANGER, GONE, QUIET].map((p) => [p.id, p])),
    nodes: {
      ...Object.fromEntries([OWNER, ADMIN, READER, STRANGER, QUIET].map((p) => [p.id, node(p)])),
      [GONE.id]: gone,
      [CIRCLE_IN]: circleNode({ id: CIRCLE_IN, name: "The owner's circle", intention: "Read together", facilitator_id: OWNER.id, episode_path: EPISODE }),
      [CIRCLE_OUT]: circleNode({ id: CIRCLE_OUT, name: "Another circle", intention: "Elsewhere", facilitator_id: STRANGER.id }),
    },
    edges: [membershipEdge(OWNER.id, CIRCLE_IN, "facilitator"), membershipEdge(STRANGER.id, CIRCLE_OUT, "facilitator")],
    mails: [],
  }
  shares = await importRoute("app/api/research/reports/[artefact]/shares/route.ts")
  sharedRoute = await importRoute("app/api/research/shared/route.ts")
  circleRoute = await importRoute("app/api/circles/[id]/shared/route.ts")
  episodeRoute = await importRoute("app/api/chronicle/episodes/[ref]/inquiry/route.ts")
  saveRoute = await importRoute("app/api/research/reports/route.ts")
  lib = await importRoute("lib/research-shares.ts")
})

test("the research API offers the shared template and refuses opaque citations with a line number", async () => {
  const endpoint = "http://localhost/api/research/reports"
  const template = await saveRoute.GET(new Request(`${endpoint}?style=apa6`)).json()
  assert.equal(template.style, "apa6")
  assert.deepEqual(template.bibliography_schema.properties.style.enum, ["apa7", "apa6"])

  const refused = await saveRoute.POST(new Request(endpoint, { method: "POST", headers: { "x-test-person": ADMIN.id, "content-type": "application/json" }, body: JSON.stringify({ title: "Invalid export", markdown: "# Invalid export\n\nciteturn42search1" }) }))
  assert.equal(refused.status, 422)
  const body = await refused.json()
  assert.equal(body.error, "invalid_report")
  assert.equal(body.diagnostics[0].line, 3)
})

after(() => {
  fs.rmSync(base, { recursive: true, force: true })
  delete process.env.MIADI_INQUIRY_DIR
  delete process.env.MIADI_CHRONICLE_ROOT
})

const ctx = (artefact = FOLDER) => ({ params: Promise.resolve({ artefact }) })
const headers = (who, json) => ({ ...(who ? { "x-test-person": who.id } : {}), ...(json ? { "content-type": "application/json" } : {}) })
const url = (q = "", artefact = FOLDER) => `http://localhost/api/research/reports/${artefact}/shares${q}`
const get = async (who, artefact) => shares.GET(new Request(url("", artefact), { headers: headers(who) }), ctx(artefact))
const post = async (who, body, artefact) => shares.POST(new Request(url("", artefact), { method: "POST", headers: headers(who, true), body: JSON.stringify(body) }), ctx(artefact))
const del = async (who, q, artefact) => shares.DELETE(new Request(url(q, artefact), { method: "DELETE", headers: headers(who) }), ctx(artefact))
const read = async (res) => ({ status: res.status, body: await res.json() })

test("a person not signed in is answered 401 on every verb", async () => {
  assert.equal((await get(null)).status, 401)
  assert.equal((await post(null, { person_id: READER.id })).status, 401)
  assert.equal((await del(null, `?person_id=${READER.id}`)).status, 401)
})

test("anyone who cannot read the folder gets 404, as if it did not exist; a missing or malformed folder too", async () => {
  for (const r of [await get(STRANGER), await post(STRANGER, { person_id: READER.id }), await del(STRANGER, `?person_id=${READER.id}`)]) {
    assert.deepEqual(await read(r), { status: 404, body: { error: "not_found" } })
  }
  assert.equal((await get(OWNER, "no-such-folder")).status, 404)
  assert.equal((await get(OWNER, ".hidden")).status, 404)
  assert.equal((await post(OWNER, { person_id: READER.id }, "..")).status, 404)
})

test("whom the owner may share with: one target, a circle they sit in, an active person who is not themselves", async () => {
  assert.equal((await read(await post(OWNER, {}))).status, 400)
  assert.equal((await read(await post(OWNER, { person_id: READER.id, circle_id: CIRCLE_IN }))).status, 400)
  const out = await read(await post(OWNER, { circle_id: CIRCLE_OUT }))
  assert.equal(out.status, 403)
  assert.match(out.body.message, /do not sit in Another circle/)
  assert.equal((await read(await post(OWNER, { circle_id: "circle:none" }))).status, 404)
  const gone = await read(await post(OWNER, { person_id: GONE.id }))
  assert.deepEqual(gone, { status: 409, body: { error: "deactivated", message: "A deactivated person is deactivated." } })
  assert.equal((await read(await post(OWNER, { person_id: "node:human:none" }))).status, 404)
  assert.equal((await read(await post(OWNER, { person_id: OWNER.id }))).status, 400)
  // An admin shares into a circle they do not sit in (checked without the route: they are not the owner here).
  const admin = await lib.checkShareTarget({ id: ADMIN.id, role: "admin" }, { circle_id: `miadi-circle://${CIRCLE_OUT}` })
  assert.deepEqual(admin, { ok: true, target: { circle: CIRCLE_OUT, name: "Another circle" } })
  assert.equal(S().mails.length, 0, "no refused share told anyone")
})

test("a share with a person is recorded, pushed and told to them by email; sharing again tells no one twice", async () => {
  const made = await read(await post(OWNER, { person_id: READER.id }))
  assert.equal(made.status, 201, JSON.stringify(made.body))
  assert.equal(made.body.status, "shared")
  assert.equal(made.body.shelf.state, "landed")
  assert.deepEqual(made.body.notice, { by: "email", sent: true })
  assert.equal(S().mails.length, 1)
  const mail = S().mails[0]
  assert.equal(mail.to, READER.email)
  assert.match(mail.subject, /An owner shared a report with you: A fixture report/)
  assert.match(mail.text, new RegExp(`https://miadi\\.test/research\\?report=${FOLDER}#shared`))
  assert.doesNotMatch(mail.text, /Written for this test only/, "the report's text stays on the shelf")
  // The address is read for the notice, never written into the share record.
  const weave = await readArtefactWeave(path.join(process.env.MIADI_INQUIRY_DIR, FOLDER))
  assert.equal(JSON.stringify(weave.shares).includes(READER.email), false)

  const again = await read(await post(OWNER, { person_id: READER.id }))
  assert.equal(again.status, 200)
  assert.equal(again.body.status, "already_shared")
  assert.equal(again.body.notice, undefined)
  assert.equal(S().mails.length, 1)
})

test("only the owner shares, withdraws or sees whom it is shared with; the write tier sees it too", async () => {
  // The reader can read the folder now, so they are told it is not theirs to change, not that it is missing.
  const seen = await read(await get(READER))
  assert.equal(seen.status, 403)
  assert.equal((await read(await post(READER, { person_id: QUIET.id }))).status, 403)
  assert.equal((await read(await del(READER, `?person_id=${READER.id}`))).status, 403)
  const admin = await read(await get(ADMIN))
  assert.equal(admin.status, 200)
  assert.deepEqual(admin.body.shares.map((s) => s.person_id), [READER.id])
  assert.equal((await read(await post(ADMIN, { person_id: QUIET.id }))).status, 403, "the write tier reads every folder, and shares only its own")
})

test("a share with a circle is told on the circle's page, which lists it to its members only", async () => {
  const made = await read(await post(OWNER, { circle_id: CIRCLE_IN }))
  assert.equal(made.status, 201, JSON.stringify(made.body))
  assert.deepEqual(made.body.notice, { by: "circle_page", href: `/circles/${encodeURIComponent(CIRCLE_IN)}` })
  assert.deepEqual(made.body.episode, { path: EPISODE })
  assert.equal(S().mails.length, 1, "a circle is not emailed")

  const page = async (who, id = CIRCLE_IN) => read(await circleRoute.GET(new Request(`http://localhost/api/circles/${id}/shared`, { headers: headers(who) }), { params: Promise.resolve({ id }) }))
  const owner = await page(OWNER)
  assert.equal(owner.status, 200)
  assert.deepEqual(owner.body.items.map((i) => [i.artefact, i.title, i.by.person_id]), [[FOLDER, "A fixture report", OWNER.id]])
  assert.equal(owner.body.items[0].issue_url, "https://github.com/example/fixtures/issues/310")
  assert.equal((await page(STRANGER)).status, 403)
  assert.equal((await page(ADMIN)).status, 200)
  assert.equal((await page(null)).status, 401)
  assert.equal((await page(OWNER, "circle:none")).status, 404)
  // Seated later: they see it from that moment.
  S().edges.push(membershipEdge(QUIET.id, CIRCLE_IN))
  assert.equal((await page(QUIET)).body.count, 1)

  const inquiry = async (who) => read(await episodeRoute.GET(new Request(`http://localhost/api/chronicle/episodes/${EPISODE}/inquiry`, { headers: headers(who) }), { params: Promise.resolve({ ref: EPISODE }) }))
  for (const who of [OWNER, QUIET]) {
    const result = await inquiry(who)
    assert.equal(result.status, 200, JSON.stringify(result.body))
    assert.deepEqual(result.body.shared.map((i) => [i.artefact, i.issue]), [[FOLDER, "example/fixtures#310"]])
    assert.deepEqual(result.body.woven, [])
  }
  for (const who of [STRANGER, null]) assert.deepEqual((await inquiry(who)).body.shared, [])
})

test("a person with no address on their profile is shared with, and the owner hears they were not told", async () => {
  S().edges = S().edges.filter((e) => !(e.from_id === QUIET.id && e.to_id === CIRCLE_IN))
  const made = await read(await post(OWNER, { person_id: QUIET.id }))
  assert.equal(made.status, 201)
  assert.deepEqual(made.body.notice, { by: "email", sent: false, reason: "no email address on their profile" })
})

test("/api/research/shared counts what reaches a person, directly or through a circle they sit in", async () => {
  const count = async (who) => read(await sharedRoute.GET(new Request("http://localhost/api/research/shared", { headers: headers(who) })))
  const reader = await count(READER)
  assert.equal(reader.status, 200)
  assert.equal(reader.body.count, 1)
  assert.deepEqual(reader.body.items[0].routes.map((r) => r.via), ["person"])
  assert.equal(reader.body.href, "/research#shared")
  assert.equal((await count(STRANGER)).body.count, 0)
  assert.equal((await count(OWNER)).body.count, 0, "your own folders are not shared with you")
  assert.equal((await count(null)).status, 401)
  S().edges.push(membershipEdge(STRANGER.id, CIRCLE_IN))
  assert.deepEqual((await count(STRANGER)).body.items[0].routes.map((r) => r.via), ["circle"])
})

test("withdrawing: 200 and withdrawn, then 404 not_shared; the reader stops reading on the next read", async () => {
  const gone = await read(await del(OWNER, `?person_id=${READER.id}`))
  assert.equal(gone.status, 200)
  assert.equal(gone.body.status, "withdrawn")
  assert.equal(gone.body.notice, undefined, "a withdrawal tells no one")
  const again = await read(await del(OWNER, `?person_id=${READER.id}`))
  assert.equal(again.status, 404)
  assert.equal(again.body.status, "not_shared")
  assert.equal((await read(await del(OWNER, ""))).status, 400)
  assert.equal((await read(await del(OWNER, `?person_id=${READER.id}&circle_id=${CIRCLE_IN}`))).status, 400)
  assert.equal((await read(await del(OWNER, `?circle_id=${encodeURIComponent(CIRCLE_IN)}`))).body.status, "withdrawn")
  // Nothing reaches the reader now, so the door answers them as it answers a stranger.
  assert.deepEqual(await read(await get(READER)), { status: 404, body: { error: "not_found" } })
})
