/**
 * Sharing a shelf folder: only its owner shares, a share is recorded with who,
 * whom and when, a withdrawal stays in the record, and only `.weave.yaml` is
 * committed and pushed. jgwill/Miadi#1005.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import { activeShares, newArtefactWeave, shareResearchArtefact, ShareRefusal, writeArtefactWeave } from "../dist/index.js"

const OWNER = { person_id: "node:human:1:owner", name: "Guillaume" }
const JERRY = { person_id: "node:human:2:jerry", name: "Jerry (Gerico)" }
const CIRCLE = "circle:1793405508847:qnefki"
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim()

async function shelfWithReport(t) {
  const base = await mkdtemp(join(tmpdir(), "iw-share-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const origin = join(base, "shelf.git")
  const root = join(base, "shelf")
  execFileSync("git", ["init", "--bare", "--initial-branch=main", origin], { stdio: "ignore" })
  execFileSync("git", ["clone", "--quiet", origin, root], { stdio: "ignore" })
  git(root, "config", "user.name", "shelf-test")
  git(root, "config", "user.email", "shelf-test@example.invalid")
  git(root, "checkout", "-q", "-b", "main")
  const inquiryRoot = join(root, "prototypes", "artefacts")
  await mkdir(inquiryRoot, { recursive: true })
  await writeFile(join(root, "README.md"), "shelf\n")
  git(root, "add", "--", "README.md")
  git(root, "commit", "-q", "-m", "shelf fixture")
  git(root, "push", "-q", "-u", "origin", "main")
  // A folder as a door saves it: a report and its weave with the owner. The issue is not this test's subject.
  const name = "report-261111-abc"
  await mkdir(join(inquiryRoot, name))
  await writeFile(join(inquiryRoot, name, "report.md"), "# Report\n")
  await writeArtefactWeave(join(inquiryRoot, name), { ...newArtefactWeave(join(inquiryRoot, name)), owner: OWNER, visibility: "private" })
  git(root, "add", "--", "prototypes")
  git(root, "commit", "-q", "-m", "report")
  git(root, "push", "-q")
  return { origin, root, inquiryRoot, name, dir: join(inquiryRoot, name) }
}

const weaveOf = async (dir) => parse(await readFile(join(dir, ".weave.yaml"), "utf8"))

test("the owner shares with a circle and with a person; each share says who, whom and when, and is pushed", async (t) => {
  const s = await shelfWithReport(t)
  const now = () => new Date("2026-11-11T20:00:00Z")
  const circle = await shareResearchArtefact({ inquiryRoot: s.inquiryRoot, artefact: s.name, target: { circle: CIRCLE, name: "Episode 567 Root Circle" }, by: OWNER, now })
  assert.equal(circle.status, "shared")
  assert.deepEqual(circle.share, { circle: CIRCLE, name: "Episode 567 Root Circle", by: OWNER, at: "2026-11-11T20:00:00.000Z" })
  assert.equal(circle.shelf.state, "landed")

  const person = await shareResearchArtefact({ inquiryRoot: s.inquiryRoot, artefact: `inquiry-artefact:${s.name}`, target: { person_id: JERRY.person_id, name: JERRY.name }, by: OWNER, now })
  assert.equal(person.status, "shared")
  assert.equal(person.share.person_id, JERRY.person_id)
  assert.equal(person.share.circle, undefined)

  const weave = await weaveOf(s.dir)
  assert.equal(weave.shares.length, 2)
  assert.equal(weave.visibility, "private", "sharing does not rewrite the saved visibility")
  // Pushed, and the commit holds .weave.yaml alone.
  const pushed = parse(git(s.origin, "show", `main:prototypes/artefacts/${s.name}/.weave.yaml`))
  assert.equal(pushed.shares.length, 2)
  assert.deepEqual(git(s.root, "show", "--name-only", "--format=", "HEAD").split("\n"), [`prototypes/artefacts/${s.name}/.weave.yaml`])
  assert.match(git(s.root, "log", "-1", "--format=%B"), /jgwill\/Miadi#1005/)
})

test("sharing again is not repeated; withdrawing keeps the record; sharing after a withdrawal adds a new entry", async (t) => {
  const s = await shelfWithReport(t)
  const base = { inquiryRoot: s.inquiryRoot, artefact: s.name, by: OWNER, land: false }
  await shareResearchArtefact({ ...base, target: { circle: CIRCLE } })
  const again = await shareResearchArtefact({ ...base, target: { circle: CIRCLE } })
  assert.equal(again.status, "already_shared")
  assert.equal(again.shelf.state, "skipped")

  const out = await shareResearchArtefact({ ...base, target: { circle: CIRCLE }, withdraw: true, now: () => new Date("2026-11-12T00:00:00Z") })
  assert.equal(out.status, "withdrawn")
  assert.deepEqual(out.share.withdrawn, { by: OWNER, at: "2026-11-12T00:00:00.000Z" })
  assert.equal(activeShares(await weaveOf(s.dir)).length, 0)
  assert.equal((await weaveOf(s.dir)).shares.length, 1, "the withdrawn share stays in the record")

  const nothing = await shareResearchArtefact({ ...base, target: { person_id: JERRY.person_id }, withdraw: true })
  assert.equal(nothing.status, "not_shared")

  const back = await shareResearchArtefact({ ...base, target: { circle: CIRCLE } })
  assert.equal(back.status, "shared")
  const weave = await weaveOf(s.dir)
  assert.equal(weave.shares.length, 2)
  assert.equal(activeShares(weave).length, 1)
})

test("only the owner shares, and a share names one circle or one person", async (t) => {
  const s = await shelfWithReport(t)
  const base = { inquiryRoot: s.inquiryRoot, artefact: s.name, land: false }
  await assert.rejects(shareResearchArtefact({ ...base, by: JERRY, target: { circle: CIRCLE } }), (e) => e instanceof ShareRefusal && e.code === "forbidden")
  await assert.rejects(shareResearchArtefact({ ...base, by: OWNER, target: {} }), (e) => e.code === "invalid_input")
  await assert.rejects(shareResearchArtefact({ ...base, by: OWNER, target: { circle: CIRCLE, person_id: JERRY.person_id } }), (e) => e.code === "invalid_input")
  await assert.rejects(shareResearchArtefact({ ...base, artefact: "../x", by: OWNER, target: { circle: CIRCLE } }), (e) => e.code === "invalid_input")
  await assert.rejects(shareResearchArtefact({ ...base, artefact: "no-such-folder", by: OWNER, target: { circle: CIRCLE } }), (e) => e.code === "not_found")
  assert.equal((await weaveOf(s.dir)).shares, undefined)
})
