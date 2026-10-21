import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import {
  firstHeading,
  mintEpisode,
  resolveArtefact,
  splitTitle,
  withRelatedFirst,
} from "../dist/index.js"
import { runCli } from "../dist/cli.js"
import { captureStream } from "./fixtures.mjs"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const REPO = "owner/shelf"

/** A fake gh that numbers issues from 100, keeps them in a JSON file, and answers view and edit. */
async function makeRecordingGh(base) {
  const bin = join(base, "fake-gh")
  const state = join(base, "fake-gh.json")
  await writeFile(
    bin,
    `#!/usr/bin/env node
const fs = require("fs")
const state = ${JSON.stringify(state)}
const s = fs.existsSync(state) ? JSON.parse(fs.readFileSync(state, "utf8")) : { next: 100, issues: {}, log: [] }
const args = process.argv.slice(2)
s.log.push(args)
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined }
const all = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []))
const repo = flag("--repo")
let out = ""
if (args[0] === "issue" && args[1] === "create") {
  const n = s.next++
  s.issues[n] = { title: flag("--title"), body: flag("--body"), labels: all("--label") }
  out = "https://github.com/" + repo + "/issues/" + n
} else if (args[0] === "issue" && args[1] === "view") {
  const n = Number(args[2]); const i = s.issues[n]
  out = JSON.stringify({ number: n, title: i.title, body: i.body, url: "https://github.com/" + repo + "/issues/" + n, state: "OPEN", labels: i.labels.map((name) => ({ name })), comments: [] })
} else if (args[0] === "issue" && args[1] === "edit") {
  const n = Number(args[2]); s.issues[n].body = flag("--body")
  out = "https://github.com/" + repo + "/issues/" + n
}
fs.writeFileSync(state, JSON.stringify(s))
process.stdout.write(out + "\\n")
`,
  )
  await chmod(bin, 0o755)
  return { bin, read: async () => JSON.parse(await readFile(state, "utf8")) }
}

/** The shelf: its own origin and clone, the artefacts under prototypes/artefacts. */
async function makeShelf(base) {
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
  return { origin, root, inquiryRoot }
}

async function setup(t) {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const shelf = await makeShelf(repos.base)
  const gh = await makeRecordingGh(repos.base)
  const flags = [
    "--inquiry-root", shelf.inquiryRoot,
    "--chronicle-root", repos.chronicleRoot,
    "--repo", REPO,
    "--mw-url", wheel.url,
  ]
  const env = { ...process.env, INQUIRY_WEAVE_GH_BIN: gh.bin, GIT_TERMINAL_PROMPT: "0" }
  const run = async (args) => {
    const stdout = captureStream()
    const stderr = captureStream()
    const code = await runCli([...args, ...flags], { stdout, stderr, env, now: () => new Date("2026-10-21T12:00:00Z") })
    return { code, out: stdout.text, err: stderr.text }
  }
  const door = { chronicleRoot: repos.chronicleRoot, inquiryRoot: shelf.inquiryRoot, wheelUrl: wheel.url }
  return { repos, wheel, shelf, gh, run, door }
}

const ACTIONS = `# The desktop UI exists as a parallel code surface

## Context

- Two Perplexity documents describe the surface.

## Related

- miadi-chronicle://295
`

test("open: two issues, both recorded, woven into the episode its ep<N>- prefix names, both repositories pushed", async (t) => {
  const { repos, wheel, shelf, gh, run, door } = await setup(t)
  const minted = await mintEpisode(door, { title: "parallel code", goal: "g", references: ["jgwill/Miadi#1"], number: 295 })
  assert.equal(minted.ok, true, JSON.stringify(minted.closing))

  const name = "ep295-dr-parallel-code-2610210643-b173"
  const dir = join(shelf.inquiryRoot, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "00-disc.md"), "# Parallel code as a desktop UI\n\nThe discussion.\n")
  await writeFile(join(dir, "00-result.md"), "# Result\n\nThe document.\n")
  const actionsFile = join(repos.base, "actions.md")
  await writeFile(actionsFile, ACTIONS)

  const opened = await run(["open", "--artefact", name, "--actions-file", actionsFile, "--actions-label", "enhancement"])
  assert.equal(opened.code, 0, opened.out + opened.err)
  assert.match(opened.out, /\[prefix\]/)
  assert.match(opened.out, /^ {2}woven: {4}miadi-chronicle:\/\/295 <- inquiry owner\/shelf#100, actions owner\/shelf#101$/m)
  assert.match(opened.out, /owner\/shelf#100 \[created\] https:\/\/github\.com\/owner\/shelf\/issues\/100 labels: inquiry/)

  const state = await gh.read()
  const inquiry = state.issues[100]
  const actions = state.issues[101]
  assert.equal(inquiry.title, "Parallel code as a desktop UI")
  assert.deepEqual(inquiry.labels, ["inquiry"])
  assert.match(inquiry.body, /The discussion\./)
  assert.match(inquiry.body, /The document\./)
  assert.match(inquiry.body, /Chronicle episode: `2026-\d\d-\d\d-episode-295-parallel-code`/)
  assert.match(inquiry.body, /\nWoven into miadi-chronicle:\/\/295 \(2026-\d\d-\d\d-episode-295-parallel-code\)\nActions that follow from this inquiry: owner\/shelf#101\n$/)
  // The woven line ends the actions issue too, though its Related section already names the episode.
  assert.match(actions.body, /\nWoven into miadi-chronicle:\/\/295 \(2026-\d\d-\d\d-episode-295-parallel-code\)\n$/)
  assert.equal(actions.title, "The desktop UI exists as a parallel code surface")
  assert.deepEqual(actions.labels, ["enhancement"])
  assert.doesNotMatch(actions.body, /^# /m)
  assert.match(actions.body, /## Related\n\n- owner\/shelf#100 \(the inquiry[^\n]*\n- miadi-chronicle:\/\/295/)

  const artefactWeave = parse(await readFile(join(dir, ".weave.yaml"), "utf8"))
  assert.equal(artefactWeave.issue, "owner/shelf#100")
  assert.deepEqual(artefactWeave.related_issues.map((r) => [r.issue, r.kind]), [["owner/shelf#101", "actions"]])
  const episodeWeave = parse(await readFile(join(minted.identity.dir, "inquiry", "weave.yaml"), "utf8"))
  const entry = episodeWeave.inquiries.find((i) => i.artefact === name)
  assert.equal(entry.issue, "owner/shelf#100")
  assert.equal(entry.related_issues[0].issue, "owner/shelf#101")
  assert.equal(existsSync(join(minted.identity.dir, "inquiry", name, "00-disc.md")), true)
  const agents = await readFile(join(dir, "AGENTS.md"), "utf8")
  assert.match(agents, /related issue owner\/shelf#100\nrelated issue owner\/shelf#101 \(actions\)/)

  const posted = wheel.store.weaves.at(-1)
  assert.equal(posted.issue, "owner/shelf#100")
  assert.equal(posted.related_issues[0].issue, "owner/shelf#101")

  const shelfHead = git(shelf.origin, "log", "-1", "--format=%s", "main")
  assert.match(shelfHead, /^inquiry ep295-dr-parallel-code-2610210643-b173: woven to miadi-chronicle:295, owner\/shelf#100 \(inquiry\), owner\/shelf#101 \(actions\)$/)
  assert.match(git(shelf.origin, "show", "--stat", "--format=", "main"), /00-disc\.md/)
  assert.match(git(repos.origin, "show", "--stat", "--format=", "main"), /inquiry\/weave\.yaml/)

  // Both trees are busy with other seats' edits: git's "nothing to commit" message
  // lists them first and runs past the 500 characters observeGit keeps.
  for (const root of [shelf.root, repos.gitRoot]) {
    const busy = Array.from({ length: 30 }, (_, i) => `another-seat-is-editing-this-file-with-a-long-name-${i}.md`)
    for (const file of busy) await writeFile(join(root, file), "draft\n")
    git(root, "add", "--", ...busy)
    git(root, "commit", "-q", "-m", "other seats' files")
    git(root, "push", "-q", "origin", "main")
    for (const file of busy) await writeFile(join(root, file), "draft, edited\n")
  }

  // A second run reuses both issues, creates nothing, and has nothing owed.
  const again = await run(["open", "--artefact", name, "--actions-file", actionsFile, "--actions-label", "enhancement"])
  assert.equal(again.code, 0, again.out + again.err)
  assert.doesNotMatch(again.out, /owed/)
  assert.match(again.out, /chronicle: already committed, push pushed/)
  assert.match(again.out, /shelf: {4}landed /)
  assert.equal((await gh.read()).next, 102)
  assert.match(again.out, /owner\/shelf#100 \[existing\]/)
  assert.match(again.out, /owner\/shelf#101 \[existing\]/)
  assert.doesNotMatch(again.out, /appended:/)
})

test("open --new-episode mints the episode through the door and names it in the inquiry issue", async (t) => {
  const { repos, shelf, gh, run } = await setup(t)
  const name = "jgtSurvey-261018-TimeSeries-4a00"
  const dir = join(shelf.inquiryRoot, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "blueprint.md"), "# Wave analysis blueprint\n\nLabels before models.\n")
  const actionsFile = join(repos.base, "actions.md")
  await writeFile(actionsFile, "# Wave labelling has a causal replay\n\n## Context\n\n- one file\n")

  const missing = await run(["open", "--artefact", name])
  assert.equal(missing.code, 2)
  assert.match(missing.err, /no episode for jgtSurvey-261018-TimeSeries-4a00/)

  const opened = await run(["open", "--artefact", name, "--new-episode", "wave labelling", "--actions-file", actionsFile, "--actions-label", "enhancement"])
  assert.equal(opened.code, 0, opened.out + opened.err)
  assert.match(opened.out, /\[new\]/)
  const state = await gh.read()
  assert.match(state.issues[100].body, /Woven into miadi-chronicle:\/\/\d+ \(\d{4}-\d\d-\d\d-episode-\d+-wave-labelling\)\n/)
  assert.match(state.issues[101].body, /## Related\n\n- owner\/shelf#100 /)
  assert.match(state.issues[101].body, /Woven into miadi-chronicle:\/\/\d+ /)
  assert.match(opened.out, /woven: {4}miadi-chronicle:\/\/\d+ <- inquiry owner\/shelf#100, actions owner\/shelf#101/)
  const woven = parse(await readFile(join(dir, ".weave.yaml"), "utf8"))
  assert.equal(woven.episodes.length, 1)
  assert.match(woven.episodes[0].path, /-wave-labelling$/)
})

test("open --dry-run creates nothing and reports what it would open", async (t) => {
  const { repos, shelf, gh, run, door } = await setup(t)
  await mintEpisode(door, { title: "seven", goal: "g", references: ["jgwill/Miadi#1"], number: 7, register: false })
  const name = "ep7-a-folder-261021-abcd"
  const dir = join(shelf.inquiryRoot, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "a.md"), "# A folder\n")
  const actionsFile = join(repos.base, "actions.md")
  await writeFile(actionsFile, "# Steps\n\nbody\n")
  const result = await run(["open", "--artefact", name, "--actions-file", actionsFile, "--actions-label", "enhancement", "--dry-run"])
  assert.equal(result.code, 0, result.out + result.err)
  assert.match(result.out, /would open/)
  assert.match(result.out, /\[would-create\]/)
  assert.equal(existsSync(join(repos.base, "fake-gh.json")), false)
  assert.equal(existsSync(join(dir, ".weave.yaml")), false)
  assert.equal(gh.bin.length > 0, true)
})

test("an actions file without --actions-label is refused before anything is created", async (t) => {
  const { repos, run } = await setup(t)
  const actionsFile = join(repos.base, "actions.md")
  await writeFile(actionsFile, "# Steps\n")
  const result = await run(["open", "--artefact", ".", "--actions-file", actionsFile])
  assert.equal(result.code, 2)
  assert.match(result.err, /--actions-label/)
})

test("resolveArtefact: '.' is the working directory, never the inquiry root", () => {
  const root = process.cwd() + "/test"
  assert.equal(resolveArtefact(root, ".").dir, process.cwd())
  assert.equal(resolveArtefact(root, "./").dir, process.cwd())
})

test("firstHeading, splitTitle and withRelatedFirst", () => {
  assert.equal(firstHeading("intro\n## not this\n# This one\n"), "This one")
  assert.equal(firstHeading("## only second level\n"), undefined)
  assert.deepEqual(splitTitle("# Title\n\nbody\n"), { title: "Title", body: "body" })
  assert.deepEqual(splitTitle("no title\n"), { body: "no title" })
  assert.equal(withRelatedFirst("a\n\n## Related\n\n- x\n", "o/r#1", "- o/r#1 (inquiry)"), "a\n\n## Related\n\n- o/r#1 (inquiry)\n- x\n")
  assert.equal(withRelatedFirst("a\n", "o/r#1", "- o/r#1"), "a\n\n## Related\n\n- o/r#1\n")
  assert.equal(withRelatedFirst("names o/r#1 already", "o/r#1", "- o/r#1"), "names o/r#1 already")
})
