import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import { researchIssueBody, saveResearchArtefact, resumeSavedResearch, artefactVisibility, GITHUB_ISSUE_BODY_LIMIT, ResearchReportValidationError } from "../dist/index.js"

const REPO = "owner/shelf"
const OWNER = { person_id: "node:human:1:abc", name: "Guillaume" }

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
}

/** A fake gh that numbers issues from 100 and keeps them in a JSON file. */
async function makeGh(base) {
  const bin = join(base, "fake-gh")
  const state = join(base, "fake-gh.json")
  await writeFile(
    bin,
    `#!/usr/bin/env node
const fs = require("fs")
const state = ${JSON.stringify(state)}
const s = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, "utf8")) : { next: 100, issues: {} }
const args = process.argv.slice(2)
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
let out = ""
if (args[0] === "issue" && args[1] === "create") {
  const n = s.next++
  s.issues[n] = { title: flag("--title"), body: flag("--body") }
  out = "https://github.com/" + flag("--repo") + "/issues/" + n
}
fs.writeFileSync(state, JSON.stringify(s))
process.stdout.write(out + "\\n")
`,
  )
  await chmod(bin, 0o755)
  return { bin, read: async () => JSON.parse(await readFile(state, "utf8")) }
}

async function makeShelf(t) {
  const base = await mkdtemp(join(tmpdir(), "iw-research-"))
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
  const gh = await makeGh(base)
  return { base, origin, root, inquiryRoot, gh, env: { ...process.env, INQUIRY_WEAVE_GH_BIN: gh.bin } }
}

const REPORT = "# Quinless and decolonizing data\n\nA report.\r\nWith a CRLF line and trailing spaces   \n"

test("saveResearchArtefact saves the report unchanged, opens its issue and pushes the folder", async (t) => {
  const s = await makeShelf(t)
  const r = await saveResearchArtefact({
    inquiryRoot: s.inquiryRoot, repo: REPO, title: "Quinless — Decolonizing Data", markdown: REPORT,
    owner: OWNER, via: "miadi-connector", refs: ["inquiry:f928d93e"], env: s.env,
  })
  assert.equal(r.status, "saved")
  assert.match(r.artefact, /^quinless-decolonizing-data-\d{6}-[0-9a-f-]{36}$/)
  assert.equal(await readFile(join(r.artefactDir, "report.md"), "utf8"), REPORT)
  assert.equal(r.issue, "owner/shelf#100")
  assert.equal(r.shelf.state, "landed")

  const weave = parse(await readFile(join(r.artefactDir, ".weave.yaml"), "utf8"))
  assert.deepEqual(weave.owner, OWNER)
  assert.equal(weave.visibility, "private")
  assert.equal(weave.issue, "owner/shelf#100")
  assert.equal(weave.source.sha256, r.sha256)
  assert.deepEqual(weave.source.refs, ["inquiry:f928d93e"])

  // pushed: the origin holds the report (line endings are the host git's to normalise)
  assert.match(git(s.origin, "show", `main:prototypes/artefacts/${r.artefact}/report.md`), /^# Quinless and decolonizing data/)
  const issues = (await s.gh.read()).issues
  assert.match(issues[100].body, /sha256/)
  assert.ok(issues[100].body.endsWith(REPORT))
})

test("the same owner saving the same bytes again gets the folder already saved, and nothing new", async (t) => {
  const s = await makeShelf(t)
  const input = { inquiryRoot: s.inquiryRoot, repo: REPO, title: "Report", markdown: REPORT, owner: OWNER, env: s.env }
  const first = await saveResearchArtefact(input)
  const again = await saveResearchArtefact(input)
  assert.equal(again.status, "existing")
  assert.equal(again.artefact, first.artefact)
  assert.equal(again.issue, first.issue)
  assert.equal(again.issueStatus, "already-recorded")
  assert.equal((await readdir(s.inquiryRoot)).length, 1)
  assert.equal(Object.keys((await s.gh.read()).issues).length, 1)

  const other = await saveResearchArtefact({ ...input, owner: { person_id: "node:human:2:xyz" } })
  assert.equal(other.status, "saved")
  assert.notEqual(other.artefact, first.artefact)
})

test("visibility: private by default, circle names its circle, published is refused", async (t) => {
  const s = await makeShelf(t)
  const base = { inquiryRoot: s.inquiryRoot, repo: REPO, title: "R", markdown: REPORT, owner: OWNER, env: s.env, land: false }
  await assert.rejects(saveResearchArtefact({ ...base, visibility: "published" }), /public-inquiry route/)
  await assert.rejects(saveResearchArtefact({ ...base, visibility: "circle" }), /names the circle/)
  await assert.rejects(saveResearchArtefact({ ...base, owner: { person_id: " " } }), /owner/)
  await assert.rejects(saveResearchArtefact({ ...base, markdown: "  \n" }), /empty/)
  const r = await saveResearchArtefact({ ...base, visibility: "circle", circle: "stewardship" })
  const weave = parse(await readFile(join(r.artefactDir, ".weave.yaml"), "utf8"))
  assert.equal(weave.visibility, "circle")
  assert.equal(weave.circle, "stewardship")
  assert.equal(r.shelf.state, "skipped")
  assert.equal(artefactVisibility(undefined), "private")
  assert.equal(artefactVisibility({ visibility: "bogus" }), "private")
})

test("a dry run writes nothing and creates no issue", async (t) => {
  const s = await makeShelf(t)
  const r = await saveResearchArtefact({ inquiryRoot: s.inquiryRoot, repo: REPO, title: "R", markdown: REPORT, owner: OWNER, env: s.env, dryRun: true })
  assert.equal(r.status, "dry-run")
  assert.equal(r.issueStatus, "dry-run")
  assert.deepEqual(await readdir(s.inquiryRoot), [])
})

test("a report longer than an issue holds is cut with a pointer to the file", () => {
  const body = researchIssueBody({ artefact: "a", sha256: "0", owner: OWNER, markdown: "x".repeat(GITHUB_ISSUE_BODY_LIMIT) })
  assert.ok(body.length <= GITHUB_ISSUE_BODY_LIMIT)
  assert.match(body, /longer than an issue holds/)
})

test("an academic report writes one portable document to the shelf and the issue, including on retry", async (t) => {
  const s = await makeShelf(t)
  const input = { inquiryRoot: s.inquiryRoot, repo: REPO, title: "Synthetic study", owner: OWNER, env: s.env }
  await assert.rejects(saveResearchArtefact({ ...input, markdown: "Broken citeturn42search1" }), ResearchReportValidationError)
  assert.deepEqual(await readdir(s.inquiryRoot), [])
  assert.equal(git(s.origin, "rev-list", "--count", "main"), "1")

  const reference = "Example, A. (2022). *Field observations*. Example Press."
  const r = await saveResearchArtefact({ ...input, markdown: "# Synthetic study\n\nAn observation [@observations].\n", bibliography: {
    style: "apa7", sources: [{ id: "observations", citation: "Example, 2022", reference }],
  } })
  const markdown = await readFile(join(r.artefactDir, "report.md"), "utf8")
  assert.equal(markdown, `# Synthetic study\n\nAn observation (Example, 2022).\n\n## References\n\n${reference}\n`)
  assert.ok((await s.gh.read()).issues[100].body.endsWith(markdown))
  assert.deepEqual(r.report.bibliography, { style: "apa7", source_count: 1 })
  const resumed = await resumeSavedResearch({ ...input, artefact: r.artefact })
  assert.equal(resumed.artefact, r.artefact)
  assert.deepEqual(resumed.report.bibliography, r.report.bibliography)
  assert.equal(Object.keys((await s.gh.read()).issues).length, 1)
})

test("a long research issue keeps its reference list with the excerpt", () => {
  const reference = "Example, A. (2022). *Field observations*. Example Press."
  const markdown = `An observation (Example, 2022).\n\n${"Long paragraph.\n\n".repeat(5000)}## References\n\n${reference}\n`
  const body = researchIssueBody({ artefact: "a", sha256: "0", owner: OWNER, markdown })
  assert.ok(body.length <= GITHUB_ISSUE_BODY_LIMIT)
  assert.ok(body.endsWith(`## References\n\n${reference}`))
})
