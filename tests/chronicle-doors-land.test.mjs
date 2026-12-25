/**
 * What a door of the app writes in the chronicle, the factory commits (jgwill/Miadi#1229): an attention
 * answer, a cover with its image and record, an image, a record, a file, an audience, a drawing's mark.
 * Each lands its own files and leaves every other one alone; a failure is in the answer, is kept as owed,
 * and the next door finishes it.
 *
 * Run: node --experimental-transform-types --test tests/chronicle-doors-land.test.mjs
 *
 * Every write lands in a throwaway repository with its own bare origin. No wheel is named.
 */
import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync } from "node:fs"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { listOwed } from "@miadi/inquiry-weave"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos, pushFromOtherHost } from "../packages/inquiry-weave/test/door-fixtures.mjs"

registerRouteTestHooks()

const WRITER = "test-writer-token-jgwill-miadi-1229-doors"
const EPISODE = "2026-12-24-episode-901-what-the-doors-write"
const vessel = (name) => `miadi-chronicle/${EPISODE}/${name}`
const api = `/api/chronicle/episodes/${EPISODE}`
let repos
let routes

const open = (id) => ({ id, question: `Question ${id}?`, state: "open", asked: "2026-12-21" })
const put = async (name, text) => {
  const file = join(repos.gitRoot, vessel(name))
  await mkdir(join(file, ".."), { recursive: true })
  await writeFile(file, text)
}

before(async () => {
  repos = await makeChronicleRepos({ withHook: true })
  await pushFromOtherHost(repos, EPISODE, { manifest: "episode: 901\ntitle: What the doors write\nstatus: open\n" })
  git(repos.gitRoot, "pull", "-q", "--ff-only", "origin", "main")
  await put("attention.json", JSON.stringify({ attention: 1, items: [open("a1"), open("a2"), open("a3"), open("a4")] }, null, 2))
  await put("diagrams/flow.smdf.json", "{}\n")
  await put("README.md", "# Read me\n")
  git(repos.gitRoot, "add", "--", vessel("attention.json"), vessel("diagrams/flow.smdf.json"), vessel("README.md"))
  git(repos.gitRoot, "commit", "-q", "-m", "the episode's files")
  // Another seat's work, staged and not: no door may take it.
  await put("draft-of-another-seat.md", "not named by any door\n")
  await put("staged-by-another-seat.md", "staged, not committed\n")
  git(repos.gitRoot, "add", "--", vessel("staged-by-another-seat.md"))

  process.env.NODE_ENV = "development"
  process.env.MIADI_CHRONICLE_ROOT = repos.chronicleRoot
  process.env.MIADI_IDENTITY_DIR = mkdtempSync(join(tmpdir(), "miadi-doors-land-"))
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  for (const name of ["MIADI_API_TOKEN_READER", "MW_API_URL_OVERRIDE", "MW_API_URL", "MIADI_CHRONICLE_MW_URL", "MIADI_TRUST_TAILNET_SERVICE", "MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_FACTORY_PERSON"]) delete process.env[name]
  routes = {
    answer: await importRoute("app/api/chronicle/attention/route.ts"),
    ask: await importRoute("app/api/chronicle/episodes/[ref]/attention/route.ts"),
    cover: await importRoute("app/api/chronicle/episodes/[ref]/cover/route.ts"),
    files: await importRoute("app/api/chronicle/episodes/[ref]/files/[...path]/route.ts"),
    records: await importRoute("app/api/chronicle/episodes/[ref]/records/[...path]/route.ts"),
    audience: await importRoute("app/api/chronicle/episodes/[ref]/audience/route.ts"),
    marks: await importRoute("app/api/chronicle/diagrams/marks/route.ts"),
  }
})

after(async () => {
  await rm(process.env.MIADI_IDENTITY_DIR, { recursive: true, force: true })
  await repos?.cleanup()
})

function call(handler, url, { method = "POST", body, file, token = WRITER, type = "application/json" } = {}) {
  const headers = { "content-type": type, ...(token ? { authorization: `Bearer ${token}` } : {}) }
  const request = new Request(`http://localhost:3335${url}`, { method, headers, ...(method === "GET" ? {} : { body: type === "application/json" ? JSON.stringify(body ?? {}) : body }) })
  Object.assign(request, { nextUrl: new URL(request.url) })
  return handler(request, { params: Promise.resolve({ ref: EPISODE, ...(file ? { path: file.split("/") } : {}) }) })
}
const head = () => git(repos.gitRoot, "rev-parse", "HEAD")
const lastFiles = () => git(repos.gitRoot, "show", "--format=", "--name-only", "HEAD").split("\n").sort()
const subject = () => git(repos.gitRoot, "log", "-1", "--format=%s")
const status = (name) => git(repos.gitRoot, "status", "--porcelain", "--", vessel(name))
const pushed = () => git(repos.gitRoot, "rev-list", "--count", "origin/main..main") === "0"
const owed = () => listOwed(join(repos.gitRoot, ".git"))
const answer = (id, extra = {}, token) => call(routes.answer.POST, "/api/chronicle/attention", { body: { episode: "901", id, answer: `Words for ${id}.`, expectedState: "open", ...extra }, ...(token === undefined ? {} : { token }) })

async function landed(response, expected, files) {
  const body = await response.json()
  assert.equal(response.status, expected, JSON.stringify(body))
  assert.equal(body.landing.state, "landed", JSON.stringify(body.landing))
  assert.deepEqual(lastFiles(), files.map(vessel).sort())
  assert.ok(pushed())
  assert.equal(status("draft-of-another-seat.md"), `?? ${vessel("draft-of-another-seat.md")}`)
  assert.equal(git(repos.gitRoot, "diff", "--cached", "--name-only"), vessel("staged-by-another-seat.md"))
  return body
}

test("an attention answer is committed and pushed with its receipt, and no word of it is in the commit", async () => {
  await landed(await answer("a1"), 200, ["attention.json", ".mw-attention.json"])
  assert.equal(subject(), "ep901: attention a1 answered")
  assert.doesNotMatch(git(repos.gitRoot, "log", "-1", "--format=%B"), /Words for/)
})

test("a refused answer writes nothing and lands nothing", async () => {
  const at = head()
  assert.equal((await answer("a2", {}, null)).status, 401)
  assert.equal(head(), at)
  assert.equal(status("attention.json"), "")
})

test("land: false keeps the answer in the checkout, for a caller that commits its own work", async () => {
  const at = head()
  const body = await (await answer("a2", { land: false })).json()
  assert.equal(body.landing.state, "written")
  assert.equal(head(), at)
  assert.match(status("attention.json"), /^M/)
  assert.deepEqual(await owed(), [])
})

test("a landing that cannot be made is in the answer and kept; the next door finishes it", async () => {
  const marker = join(repos.gitRoot, ".git", "CHERRY_PICK_HEAD")
  await writeFile(marker, "deadbeef\n")
  const response = await answer("a3")
  const body = await response.json()
  assert.equal(response.status, 200, "the person's answer is kept whatever git says")
  assert.equal(body.result.item.state, "answered")
  assert.equal(body.landing.state, "owed")
  assert.match(body.landing.observed, /CHERRY_PICK_HEAD/)
  const [record] = await owed()
  assert.equal(record.door, "POST /api/chronicle/attention")
  assert.deepEqual(record.paths, [vessel("attention.json"), vessel(".mw-attention.json")])
  await rm(marker)

  await landed(await call(routes.audience.POST, `${api}/audience`, { body: { audience: "community" } }), 200, ["episode.yaml"])
  assert.equal(git(repos.gitRoot, "log", "-1", "--skip=1", "--format=%s"), "ep901: attention a3 answered")
  assert.equal(status("attention.json"), "")
  assert.deepEqual(await owed(), [])
})

test("an attention item asked in the room is committed", async () => {
  const body = await landed(await call(routes.ask.POST, `${api}/attention`, { body: { question: "What is next?" } }), 201, ["attention.json"])
  assert.equal(subject(), `ep901: attention ${body.item.id} asked`)
})

test("an added image is committed with its record", async () => {
  const image = await sharp({ create: { width: 32, height: 32, channels: 3, background: "#c84" } }).png().toBuffer()
  await landed(await call(routes.files.POST, `${api}/files/images/drum.png?role=photo`, { file: "images/drum.png", body: image, type: "image/png" }), 201, ["images/drum.webp", "images/drum.webp.yaml"])
})

test("a cover is committed with the image and the record it names, when nothing had committed them", async () => {
  await put("images/made-elsewhere.webp", await sharp({ create: { width: 8, height: 8, channels: 3, background: "#48c" } }).webp().toBuffer())
  await put("images/made-elsewhere.webp.yaml", "media: made-elsewhere.webp\nrole: illustration\n")
  const body = await landed(
    await call(routes.cover.PUT, `${api}/cover`, { method: "PUT", body: { path: "images/made-elsewhere.webp" } }),
    200,
    ["episode.yaml", "images/made-elsewhere.webp", "images/made-elsewhere.webp.yaml"],
  )
  assert.equal(body.cover, "images/made-elsewhere.webp")
  assert.equal(subject(), "ep901: cover images/made-elsewhere.webp")
  await landed(await call(routes.cover.PUT, `${api}/cover`, { method: "PUT", body: { path: null } }), 200, ["episode.yaml"])
})

test("an image's record and an edited file are committed", async () => {
  const read = await (await call(routes.records.GET, `${api}/records/images/drum.webp`, { method: "GET", file: "images/drum.webp", body: undefined, type: "none" })).json()
  await landed(
    await call(routes.records.PUT, `${api}/records/images/drum.webp`, { method: "PUT", file: "images/drum.webp", body: { record: { ...read.record, caption: "A drum" }, expectedRevision: read.revision } }),
    200,
    ["images/drum.webp.yaml"],
  )
  const text = await (await call(routes.files.GET, `${api}/files/README.md`, { method: "GET", file: "README.md", body: undefined, type: "none" })).json()
  await landed(
    await call(routes.files.PUT, `${api}/files/README.md`, { method: "PUT", file: "README.md", body: { content: "# Read me again\n", expectedRevision: text.revision.sha256 } }),
    200,
    ["README.md"],
  )
})

test("a mark on a drawing is committed", async () => {
  const response = await call(routes.marks.POST, `/api/chronicle/diagrams/marks?episode=${EPISODE}&file=flow.smdf.json`, { body: { action: "add", mark: { text: "here" }, author: { name: "Noor" } } })
  await landed(response, 200, ["diagrams/flow.smdf.marks.json"])
  assert.doesNotMatch(subject(), /here/)
  assert.ok(readFileSync(join(repos.gitRoot, lastFiles()[0]), "utf8").includes("here"))
})
