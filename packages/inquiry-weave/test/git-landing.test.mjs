import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import {
  chronicleGitRoot,
  integrateOrigin,
  landPaths,
  originTreeNames,
  preflightChronicle,
  pushMain,
  withChronicleLock,
} from "../dist/git-landing.js"
import { git, makeChronicleRepos, pushFromOtherHost } from "./door-fixtures.mjs"

async function writeVessel(chronicleRoot, name) {
  const dir = join(chronicleRoot, name)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, "episode.yaml"), `episode: 1\ntitle: ${name}\n`)
  await writeFile(join(dir, ".mw-registration.json"), '{"state":"registered"}\n')
  return dir
}

test("chronicleGitRoot measures the toplevel above the chronicle", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  assert.equal(await chronicleGitRoot(repos.chronicleRoot), repos.gitRoot)
})

test("preflight refuses a non-main branch and an in-flight merge", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  assert.equal((await preflightChronicle(repos.gitRoot)).ok, true)
  git(repos.gitRoot, "checkout", "-q", "-b", "side")
  const notMain = await preflightChronicle(repos.gitRoot)
  assert.equal(notMain.ok, false)
  assert.equal(notMain.code, "chronicle_not_main")
  git(repos.gitRoot, "checkout", "-q", "main")
  await writeFile(join(repos.gitRoot, ".git", "MERGE_HEAD"), "deadbeef\n")
  const busy = await preflightChronicle(repos.gitRoot)
  assert.equal(busy.code, "chronicle_busy")
})

test("integrateOrigin fast-forwards when another host pushed, beside a dirty tracked file", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  await pushFromOtherHost(repos, "2026-09-01-episode-010-from-elsewhere")
  // Another seat is editing AGENTS.md right now; it is not staged, not stashed, not touched.
  await writeFile(join(repos.chronicleRoot, "AGENTS.md"), "# edited by another seat\n")

  const preview = await integrateOrigin(repos.gitRoot, { dryRun: true })
  assert.equal(preview.state, "would-integrate")
  assert.equal(preview.behind, 1)

  const result = await integrateOrigin(repos.gitRoot)
  assert.equal(result.state, "fast-forwarded", result.observed)
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", "miadi-chronicle/AGENTS.md"), "M miadi-chronicle/AGENTS.md")
  assert.ok((await originTreeNames(repos.gitRoot, "miadi-chronicle")).names.includes("2026-09-01-episode-010-from-elsewhere"))
})

test("integrateOrigin merges (never rebases) a diverged main, and the ff hook lets it through", async (t) => {
  const repos = await makeChronicleRepos({ withHook: true })
  t.after(repos.cleanup)
  // A local, unpushed commit by another seat …
  await writeVessel(repos.chronicleRoot, "2026-09-01-episode-011-local-seat")
  git(repos.gitRoot, "add", "--", "miadi-chronicle/2026-09-01-episode-011-local-seat")
  git(repos.gitRoot, "commit", "-q", "-m", "local seat: ep011")
  // … and a remote commit by another host.
  await pushFromOtherHost(repos, "2026-09-01-episode-012-remote-host")

  const result = await integrateOrigin(repos.gitRoot)
  assert.equal(result.state, "merged", result.observed)
  assert.equal(result.ahead, 1)
  assert.equal(result.behind, 1)
  const parents = git(repos.gitRoot, "rev-list", "--parents", "-1", "HEAD").split(" ")
  assert.equal(parents.length, 3, "a merge commit with two parents")
})

test("integrateOrigin refuses, without touching anything, when the merge would overwrite a dirty file", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  // Remote changes AGENTS.md; local seat has an unstaged edit to the same file.
  git(repos.otherRoot, "pull", "-q", "--rebase", "origin", "main")
  await writeFile(join(repos.otherRoot, "miadi-chronicle", "AGENTS.md"), "# remote rewrite\n")
  git(repos.otherRoot, "add", "--", "miadi-chronicle/AGENTS.md")
  git(repos.otherRoot, "commit", "-q", "-m", "remote: AGENTS")
  git(repos.otherRoot, "push", "-q", "origin", "main")
  await writeFile(join(repos.chronicleRoot, "AGENTS.md"), "# local seat's unsaved thought\n")

  const result = await integrateOrigin(repos.gitRoot)
  assert.equal(result.state, "refused")
  assert.match(result.observed, /overwritten|local changes/i)
  assert.equal(await (await import("node:fs/promises")).readFile(join(repos.chronicleRoot, "AGENTS.md"), "utf8"), "# local seat's unsaved thought\n")
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")
})

test("landPaths stages and commits exactly the vessel files, leaving another seat's staged path staged", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  const name = "2026-09-04-episode-020-the-door"
  await writeVessel(repos.chronicleRoot, name)
  // Another seat staged a different file and drafted a chapter inside our vessel.
  await writeFile(join(repos.gitRoot, "README.md"), "someone else's staged change\n")
  git(repos.gitRoot, "add", "--", "README.md")
  await writeFile(join(repos.chronicleRoot, name, "chapter-01-script.md"), "# not the door's to commit\n")

  const result = await landPaths({
    gitRoot: repos.gitRoot,
    paths: [`miadi-chronicle/${name}/episode.yaml`, `miadi-chronicle/${name}/.mw-registration.json`, `miadi-chronicle/${name}/inquiry/weave.yaml`],
    subject: "ep020: the door",
    body: "Ref: jgwill/Miadi#621",
  })
  assert.equal(result.commit.state, "committed", result.commit.observed)
  assert.equal(result.push.state, "pushed", result.push.observed)
  assert.deepEqual(result.skipped, [`miadi-chronicle/${name}/inquiry/weave.yaml`])
  const shown = git(repos.gitRoot, "show", "--stat", "--format=%s", "HEAD")
  assert.match(shown, /episode\.yaml/)
  assert.match(shown, /\.mw-registration\.json/)
  assert.doesNotMatch(shown, /README|chapter-01/)
  assert.equal(git(repos.gitRoot, "diff", "--cached", "--name-only"), "README.md", "the other seat's staged path is still staged")
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")
  assert.equal(git(repos.otherRoot, "fetch", "-q", "origin"), "")
  assert.match(git(repos.otherRoot, "ls-tree", "--name-only", "origin/main:miadi-chronicle"), new RegExp(name))
})

test("a rejected push is integrated once and pushed again; a second rejection is reported, never forced", async (t) => {
  const repos = await makeChronicleRepos({ withHook: true })
  t.after(repos.cleanup)
  const name = "2026-09-04-episode-021-race"
  await writeVessel(repos.chronicleRoot, name)
  git(repos.gitRoot, "add", "--", `miadi-chronicle/${name}`)
  git(repos.gitRoot, "commit", "-q", "-m", "ep021: race")
  // Between our commit and our push, another host lands.
  await pushFromOtherHost(repos, "2026-09-04-episode-022-other")

  const push = await pushMain(repos.gitRoot)
  assert.equal(push.state, "pushed", push.observed)
  assert.equal(push.retryIntegration.state, "merged")
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")

  // Now the retry itself cannot integrate: the remote rewrote a file we hold dirty.
  const name2 = "2026-09-04-episode-023-race-two"
  await writeVessel(repos.chronicleRoot, name2)
  git(repos.gitRoot, "add", "--", `miadi-chronicle/${name2}`)
  git(repos.gitRoot, "commit", "-q", "-m", "ep023: race two")
  git(repos.otherRoot, "pull", "-q", "--rebase", "origin", "main")
  await writeFile(join(repos.otherRoot, "README.md"), "remote rewrite\n")
  git(repos.otherRoot, "add", "--", "README.md")
  git(repos.otherRoot, "commit", "-q", "-m", "remote: README")
  git(repos.otherRoot, "push", "-q", "origin", "main")
  await writeFile(join(repos.gitRoot, "README.md"), "local dirty README\n")

  const rejected = await pushMain(repos.gitRoot)
  assert.equal(rejected.state, "rejected")
  assert.equal(rejected.retryIntegration.state, "refused")
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "1", "our commit is still here, unpushed, unforced")
  assert.equal(git(repos.gitRoot, "log", "-1", "--format=%s"), "ep023: race two")
})

test("withChronicleLock serialises landings on one root", async () => {
  const order = []
  const a = withChronicleLock("/x", async () => {
    await new Promise((resolve) => setTimeout(resolve, 20))
    order.push("a")
    return "a"
  })
  const b = withChronicleLock("/x", async () => {
    order.push("b")
    return "b"
  })
  assert.deepEqual(await Promise.all([a, b]), ["a", "b"])
  assert.deepEqual(order, ["a", "b"])
})
