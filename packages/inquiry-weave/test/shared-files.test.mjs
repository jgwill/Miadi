/**
 * What is kept on the shelf and in the chronicle is its group's to read and write, whatever the umask
 * of the process that wrote it (jgwill/Miadi#1275). The connector ran with umask 0077.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { chmodSync, lstatSync, readFileSync, statSync } from "node:fs"
import { mkdir, symlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { landPaths, openToGroup, relate, resolveEpisode, saveResearchArtefact, syncArtefact } from "../dist/index.js"
import { git, makeChronicleRepos } from "./door-fixtures.mjs"
import { makeArtefact, makeEpisode, makeFakeGh, makeRoots } from "./fixtures.mjs"

const modeOf = (...path) => statSync(join(...path)).mode & 0o777
const setgid = (...path) => (statSync(join(...path)).mode & 0o2000) !== 0

function closedUmask(t) {
  const before = process.umask(0o077)
  t.after(() => process.umask(before))
}

test("openToGroup opens folders and files to the group, gives others nothing, and follows no link", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  closedUmask(t)
  const dir = await makeArtefact(roots.inquiryRoot, "closed", { files: { "report.md": "r", "deep/run.sh": "#!/bin/sh\n" } })
  chmodSync(join(dir, "deep/run.sh"), 0o700)
  const outside = join(roots.base, "outside.txt")
  await writeFile(outside, "not on the shelf")
  await symlink(outside, join(dir, "link"))
  assert.equal(modeOf(dir), 0o700)

  await openToGroup(dir)
  assert.equal(modeOf(dir), 0o770)
  assert.ok(setgid(dir))
  assert.equal(modeOf(dir, "deep"), 0o770)
  assert.equal(modeOf(dir, "report.md"), 0o660)
  assert.equal(modeOf(dir, "deep/run.sh"), 0o770)
  assert.ok(lstatSync(join(dir, "link")).isSymbolicLink())
  assert.equal(modeOf(outside), 0o600)

  await openToGroup(join(dir, "not-there"))
})

test("a report saved under a closed umask, and its copy in the episode, are the group's to read and write", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila")
  const gh = await makeFakeGh(roots.base)
  closedUmask(t)
  const saved = await saveResearchArtefact({
    inquiryRoot: roots.inquiryRoot, repo: "o/r", title: "Film kit", markdown: "# Film kit\n\nA report.\n",
    owner: { person_id: "node:human:1:a", name: "Noor" }, land: false,
    env: { ...process.env, INQUIRY_WEAVE_GH_BIN: gh, MIADI_INQUIRY_GH_BIN: gh },
  })
  assert.equal(modeOf(saved.artefactDir), 0o770)
  for (const name of ["report.md", ".weave.yaml"]) assert.equal(modeOf(saved.artefactDir, name), 0o660, name)

  // One saved before this rule: closed on the shelf, and still opened in the episode.
  chmodSync(saved.artefactDir, 0o700)
  chmodSync(join(saved.artefactDir, "report.md"), 0o600)
  const episode = await resolveEpisode(roots.chronicleRoot, "126")
  await relate({ artefact: { name: saved.artefact, dir: saved.artefactDir }, episode, issue: "o/r#1" })
  const { copyDir } = await syncArtefact(saved.artefactDir, episode.dir)
  assert.equal(modeOf(copyDir), 0o770)
  assert.equal(modeOf(copyDir, "report.md"), 0o660)

  // A copy closed before this rule is opened when it is woven again, though nothing in it changed.
  chmodSync(copyDir, 0o700)
  assert.equal((await syncArtefact(saved.artefactDir, episode.dir)).status, "up-to-date")
  assert.equal(modeOf(copyDir), 0o770)
})

test("what a door lands is opened to the group, with the folders it made", async (t) => {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  closedUmask(t)
  const path = "miadi-chronicle/2026-12-24-episode-900-doors/voice/content.md"
  await mkdir(join(repos.gitRoot, path, ".."), { recursive: true })
  await writeFile(join(repos.gitRoot, path), "said\n")
  const landed = await landPaths({ gitRoot: repos.gitRoot, paths: [path], subject: "ep900: said", body: "Ref: jgwill/Miadi#1275" })
  assert.equal(landed.commit.state, "committed", JSON.stringify(landed))
  assert.equal(modeOf(repos.gitRoot, path), 0o660)
  assert.equal(modeOf(repos.gitRoot, path, ".."), 0o770)
  assert.equal(modeOf(repos.gitRoot, path, "../.."), 0o770)
  assert.equal(git(repos.gitRoot, "ls-files", "-s", "--", path).split(" ")[0], "100644")
  assert.equal(readFileSync(join(repos.gitRoot, path), "utf8"), "said\n")
})
