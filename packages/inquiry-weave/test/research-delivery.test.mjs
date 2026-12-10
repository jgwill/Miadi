import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { chmod, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parse } from "yaml"
import { resumeSavedResearch, saveResearchArtefact, shelfGithubIdentity } from "../dist/index.js"

// jgwill/Miadi#1260: a delivery that fails part way (gh answering HTTP 401 after the
// report is written, a refused push) says which steps happened, and saving again
// finishes it without a second folder or a second issue.

const REPO = "owner/shelf"
const OWNER = { person_id: "node:human:1:abc", name: "Guillaume" }
const REPORT = "# Co-creation and accountability\n\nA synthetic report for the regression test.\n"
const TOKEN = "test-token-1260"

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
}

/** A fake gh keeping its issues in a JSON file; its mode decides how it answers. */
async function makeGh(base) {
  const bin = join(base, "fake-gh")
  const state = join(base, "fake-gh.json")
  await writeFile(state, JSON.stringify({ next: 100, issues: {}, mode: "ok", calls: [] }))
  await writeFile(
    bin,
    `#!/usr/bin/env node
const fs = require("fs")
const state = ${JSON.stringify(state)}
const s = JSON.parse(fs.readFileSync(state, "utf8"))
const args = process.argv.slice(2)
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const save = () => fs.writeFileSync(state, JSON.stringify(s))
s.calls.push({ args: args.slice(0, 2).join(" "), token: process.env.GH_TOKEN ? (process.env.GH_TOKEN === ${JSON.stringify(TOKEN)} ? "given" : "other") : "none" })
if (s.mode === "unauthenticated" || (s.needToken && process.env.GH_TOKEN !== ${JSON.stringify(TOKEN)})) {
  save()
  process.stderr.write("HTTP 401: Requires authentication (https://api.github.com/graphql)\\nTry authenticating with:  gh auth login\\n")
  process.exit(1)
}
const url = (n) => "https://github.com/" + flag("--repo") + "/issues/" + n
if (args[0] === "api" && args[1] === "user") { save(); process.stdout.write((s.login || "shelf-bot") + "\\n"); process.exit(0) }
if (args[0] === "api" && String(args[1]).startsWith("repos/")) { save(); process.stdout.write(s.push === false ? "false\\n" : "true\\n"); process.exit(0) }
if (args[0] === "issue" && args[1] === "list") {
  const listed = Object.entries(s.issues).map(([n, i]) => ({ number: Number(n), url: url(n), body: i.body }))
  save()
  process.stdout.write(JSON.stringify(s.searchLags && flag("--search") ? [] : listed))
  process.exit(0)
}
if (args[0] === "issue" && args[1] === "create") {
  const n = s.next++
  s.issues[n] = { title: flag("--title"), body: flag("--body") }
  if (s.mode === "create-then-fail") { s.mode = "ok"; save(); process.stderr.write("HTTP 502: Bad Gateway\\n"); process.exit(1) }
  save()
  process.stdout.write(url(n) + "\\n")
  process.exit(0)
}
save()
`,
  )
  await chmod(bin, 0o755)
  const read = async () => JSON.parse(await readFile(state, "utf8"))
  return {
    bin,
    read,
    set: async (patch) => writeFile(state, JSON.stringify({ ...(await read()), ...patch })),
  }
}

async function makeShelf(t) {
  const base = await mkdtemp(join(tmpdir(), "iw-delivery-"))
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
  const env = { ...process.env, INQUIRY_WEAVE_GH_BIN: gh.bin }
  for (const name of ["GH_TOKEN", "GITHUB_TOKEN", "MIADI_INQUIRY_GITHUB_TOKEN", "MIADI_INQUIRY_GITHUB_USER"]) delete env[name]
  const onOrigin = (name, file) => git(origin, "show", `main:prototypes/artefacts/${name}/${file}`)
  return { base, origin, root, inquiryRoot, gh, env, onOrigin }
}

const save = (shelf, extra = {}) =>
  saveResearchArtefact({ inquiryRoot: shelf.inquiryRoot, repo: REPO, title: "B02 co-creation", markdown: REPORT, owner: OWNER, env: shelf.env, ...extra })

test("HTTP 401 after the report is written: saved, committed and pushed, the issue owed, and the next step named", async (t) => {
  const shelf = await makeShelf(t)
  await shelf.gh.set({ mode: "unauthenticated" })

  const r = await save(shelf)
  assert.equal(r.status, "saved")
  assert.equal(r.complete, false)
  assert.equal(r.steps.saved.state, "saved")
  assert.equal(r.steps.issue.state, "failed")
  assert.match(r.steps.issue.observed, /HTTP 401/)
  assert.match(r.steps.issue.credential, /gh's own store/, "the credential's source is named, never its value")
  assert.equal(r.steps.committed.state, "committed")
  assert.equal(r.steps.pushed.state, "pushed")
  assert.equal(r.steps.woven.state, "not-woven")
  assert.match(r.next, /resume/)
  assert.equal(r.issue, undefined)

  assert.equal(await readFile(join(r.artefactDir, "report.md"), "utf8"), REPORT)
  assert.equal(shelf.onOrigin(r.artefact, "report.md") + "\n", REPORT, "the report reached the remote although its issue failed")
  const weave = parse(await readFile(join(r.artefactDir, ".weave.yaml"), "utf8"))
  assert.equal(weave.issue, undefined)
  assert.equal(weave.source.title, "B02 co-creation", "the title is kept for a retry from the folder")
  assert.equal(Object.keys((await shelf.gh.read()).issues).length, 0)
})

test("the retry after the credential is back opens the one issue, records it and pushes the record", async (t) => {
  const shelf = await makeShelf(t)
  await shelf.gh.set({ mode: "unauthenticated" })
  const first = await save(shelf)
  assert.equal(first.steps.issue.state, "failed")

  await shelf.gh.set({ mode: "ok" })
  const again = await save(shelf)
  assert.equal(again.status, "existing")
  assert.equal(again.artefact, first.artefact, "the same folder, not a second one")
  assert.equal(again.steps.issue.state, "created")
  assert.equal(again.issue, "owner/shelf#100")
  assert.equal(again.steps.pushed.state, "pushed")
  assert.equal(again.complete, true)
  assert.equal(again.next, undefined)
  assert.equal(parse(shelf.onOrigin(first.artefact, ".weave.yaml")).issue, "owner/shelf#100", "the recorded issue is on the remote")

  const third = await save(shelf)
  assert.equal(third.steps.issue.state, "recorded")
  assert.equal(third.complete, true)
  assert.equal(Object.keys((await shelf.gh.read()).issues).length, 1, "one issue, however often it is saved")
})

test("an issue opened on GitHub but never recorded is found on the retry, and none is created", async (t) => {
  const shelf = await makeShelf(t)
  await shelf.gh.set({ mode: "create-then-fail", searchLags: true })
  const first = await save(shelf)
  assert.equal(first.steps.issue.state, "failed")
  assert.match(first.steps.issue.observed, /HTTP 502/)
  assert.equal(Object.keys((await shelf.gh.read()).issues).length, 1, "GitHub opened it although gh answered an error")

  const again = await save(shelf)
  assert.equal(again.steps.issue.state, "reconciled")
  assert.equal(again.issue, "owner/shelf#100")
  assert.equal(again.complete, true)
  const gh = await shelf.gh.read()
  assert.equal(Object.keys(gh.issues).length, 1, "no second issue")
  assert.ok(gh.calls.some((c) => c.args === "issue list"), "a search not yet indexed falls back to the newest issues")
})

test("a refused push leaves the folder committed and the push owed; the retry pushes it", async (t) => {
  const shelf = await makeShelf(t)
  const hook = join(shelf.origin, "hooks", "pre-receive")
  await writeFile(hook, "#!/bin/sh\necho 'refused by the test' >&2\nexit 1\n")
  await chmod(hook, 0o755)

  const r = await save(shelf)
  assert.equal(r.steps.issue.state, "created")
  assert.equal(r.steps.committed.state, "committed")
  assert.equal(r.steps.pushed.state, "owed")
  assert.match(r.steps.pushed.observed, /refused by the test/)
  assert.equal(r.complete, false)
  assert.match(r.next, /its push/)
  assert.throws(() => shelf.onOrigin(r.artefact, "report.md"), "nothing reached the remote")

  await unlink(hook)
  const again = await save(shelf)
  assert.equal(again.steps.issue.state, "recorded")
  assert.equal(again.steps.committed.state, "already-committed")
  assert.equal(again.steps.pushed.state, "pushed")
  assert.equal(again.complete, true)
  assert.equal(shelf.onOrigin(r.artefact, "report.md") + "\n", REPORT)
})

test("resumeSavedResearch finishes a delivery from its folder alone, and refuses bytes that changed", async (t) => {
  const shelf = await makeShelf(t)
  await shelf.gh.set({ mode: "unauthenticated" })
  const first = await save(shelf)
  await shelf.gh.set({ mode: "ok" })

  const resumed = await resumeSavedResearch({ inquiryRoot: shelf.inquiryRoot, repo: REPO, artefact: first.artefact, env: shelf.env })
  assert.equal(resumed.status, "existing")
  assert.equal(resumed.complete, true)
  const gh = await shelf.gh.read()
  assert.equal(gh.issues["100"].title, "B02 co-creation", "the title the report was saved under")
  assert.match(gh.issues["100"].body, new RegExp(first.artefact))

  const other = await save(shelf, { markdown: "# Another report\n", title: "Another" })
  await writeFile(join(other.artefactDir, "report.md"), "# Another report, edited\n")
  await assert.rejects(
    resumeSavedResearch({ inquiryRoot: shelf.inquiryRoot, repo: REPO, artefact: other.artefact, env: shelf.env }),
    /sha256/,
  )
})

test("MIADI_INQUIRY_GITHUB_TOKEN is what gh uses for the shelf, and the identity check names it without its value", async (t) => {
  const shelf = await makeShelf(t)
  await shelf.gh.set({ needToken: true, login: "shelf-bot" })

  const without = await shelfGithubIdentity({ repo: REPO, env: shelf.env })
  assert.equal(without.state, "unauthenticated")
  assert.match(without.credential, /gh's own store/)

  const env = { ...shelf.env, MIADI_INQUIRY_GITHUB_TOKEN: TOKEN, MIADI_INQUIRY_GITHUB_USER: "shelf-bot" }
  const ok = await shelfGithubIdentity({ repo: REPO, env })
  assert.equal(ok.state, "ok")
  assert.equal(ok.login, "shelf-bot")
  assert.equal(ok.push, true)
  assert.equal(ok.credential, "MIADI_INQUIRY_GITHUB_TOKEN")
  assert.ok(!JSON.stringify(ok).includes(TOKEN), "the token is never in the answer")

  const wrong = await shelfGithubIdentity({ repo: REPO, env: { ...env, MIADI_INQUIRY_GITHUB_USER: "someone-else" } })
  assert.equal(wrong.state, "wrong_account")

  const r = await save(shelf, { env })
  assert.equal(r.steps.issue.state, "created")
  assert.equal(r.steps.issue.credential, "MIADI_INQUIRY_GITHUB_TOKEN")
  const calls = (await shelf.gh.read()).calls.filter((c) => c.args === "issue create")
  assert.deepEqual(calls.map((c) => c.token), ["given"], "gh received the shelf's token as GH_TOKEN")
})
