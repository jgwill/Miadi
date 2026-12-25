/**
 * The list of the chronicle's uncommitted files: who reads it, and how it is grouped (jgwill/Miadi#1229).
 * Run: node --experimental-transform-types --test tests/chronicle-uncommitted.test.mjs
 */
import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
import { git, makeChronicleRepos, pushFromOtherHost } from "../packages/inquiry-weave/test/door-fixtures.mjs"

registerRouteTestHooks()
const READER = "test-reader-token-jgwill-miadi-1229-list"
const EPISODE = "2026-12-24-episode-903-the-list"
let repos, route, groups

before(async () => {
  repos = await makeChronicleRepos()
  await pushFromOtherHost(repos, EPISODE, { manifest: "episode: 903\ntitle: The list\n" })
  git(repos.gitRoot, "pull", "-q", "--ff-only", "origin", "main")
  await writeFile(join(repos.chronicleRoot, EPISODE, "notes.md"), "words\n")
  process.env.NODE_ENV = "production"
  process.env.MIADI_CHRONICLE_ROOT = repos.chronicleRoot
  process.env.MIADI_API_TOKEN_READER = READER
  process.env.MIADI_API_TOKEN_WRITER = "test-writer-token-jgwill-miadi-1229-list"
  for (const name of ["MIADI_GATE_TRUST_LOOPBACK_HOST", "MIADI_TRUST_TAILNET_SERVICE", "MW_API_URL", "MW_API_URL_OVERRIDE", "MIADI_CHRONICLE_MW_URL"]) delete process.env[name]
  route = await importRoute("app/api/chronicle/uncommitted/route.ts")
  groups = await importRoute("app/chronicle/lib/uncommittedGroups.ts")
})
after(() => repos?.cleanup())

const get = (token) => route.GET(new Request("https://miadi.example.test/api/chronicle/uncommitted", { headers: { host: "miadi.example.test", "x-forwarded-for": "203.0.113.9", ...(token ? { authorization: `Bearer ${token}` } : {}) } }))

test("a reader gets the list; a visitor gets none of its names", async () => {
  const denied = await get()
  assert.equal(denied.status, 401)
  assert.doesNotMatch(await denied.text(), /episode-903/)
  const res = await get(READER)
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.files.map((f) => [f.number, f.state]), [[903, "new"]])
  assert.equal(body.gitRoot, undefined)
})

test("files are grouped by episode, the others by their folder, the oldest first", () => {
  const file = (path, since, more = {}) => ({ path, since, state: "new", staged: false, ...more })
  const files = [
    file("miadi-chronicle/output/1.txt", "2026-08-18T22:46:00Z"),
    file("miadi-chronicle/output/2.txt", "2026-08-18T22:47:00Z"),
    file("___.md", "2026-08-05T00:00:00Z"),
    file(`miadi-chronicle/${EPISODE}/captures/1/capture.json`, "2026-12-21T00:00:00Z", { episode: EPISODE, number: 903, door: "phone service" }),
  ]
  const said = groups.groupFiles(files).map((g) => [g.number, g.folder, g.files.map((f) => f.name)])
  assert.deepEqual(said, [
    [null, "", ["___.md"]],
    [null, "miadi-chronicle/output", ["1.txt", "2.txt"]],
    [903, `miadi-chronicle/${EPISODE}`, ["captures/1/capture.json"]],
  ])
  assert.equal(groups.splitClaimed(files).owed.length, 1)
  assert.equal(groups.agoWords("2026-12-21T00:00:00Z", Date.parse("2026-12-24T00:00:00Z")), "3 days")
  assert.equal(groups.agoWords("2026-12-24T00:00:00Z", Date.parse("2026-12-24T00:20:00Z")), "20 min")
})

test("a commit that is not shared yet is read in the same rows, under its episode", () => {
  const path = `miadi-chronicle/${EPISODE}/captures/1/capture.json`
  const listed = groups.pushFiles([{ door: "phone service", at: "2026-12-24T00:00:00Z", paths: [path, "miadi-chronicle/CATALOG.md"], observed: "origin did not answer" }])
  assert.deepEqual(listed.map((f) => [f.path, f.number, f.door, f.owed.observed]), [[path, 903, "phone service", "origin did not answer"], ["miadi-chronicle/CATALOG.md", undefined, "phone service", "origin did not answer"]])
  assert.deepEqual(groups.groupFiles(listed).map((g) => g.number).sort(), [903, null])
  assert.equal(groups.slugWords(`miadi-chronicle/${EPISODE}`), "the list")
  assert.equal(groups.slugWords("miadi-chronicle/output"), "")
})

test("a file a door could not commit is listed with the reason, and the host's folders are not in it", async () => {
  const { landWritten } = await import("../packages/inquiry-weave/dist/index.js")
  await writeFile(join(repos.gitRoot, ".git", "MERGE_HEAD"), `${git(repos.gitRoot, "rev-parse", "HEAD")}\n`)
  const landing = await landWritten({ chronicleRoot: repos.chronicleRoot, files: [join(repos.chronicleRoot, EPISODE, "notes.md")], door: "a test door", by: "Ada", subject: "ep903: notes", body: "" })
  assert.equal(landing.state, "owed")
  const text = await (await get(READER)).text()
  const [file] = JSON.parse(text).files.filter((f) => f.door)
  assert.deepEqual([file.door, file.by], ["a test door", "Ada"])
  assert.match(file.owed.observed, /MERGE_HEAD is present under the checkout/)
  assert.ok(!text.includes(repos.gitRoot), "no place on the host")
  assert.equal(groups.reasonWords(file.owed.observed), "A merge is unfinished in the checkout. Whoever started it has to finish it first.")
  assert.equal(groups.reasonWords("origin did not answer"), "origin did not answer")
})
