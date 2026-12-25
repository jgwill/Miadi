/**
 * The chronicle's uncommitted files, in one reading, and the command a script lands its own files with
 * (jgwill/Miadi#1229). Throwaway clones only.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { chmod, mkdir, rm, utimes, writeFile } from "node:fs/promises"
import { userInfo } from "node:os"
import { join } from "node:path"
import { landOwed, landWritten } from "../dist/git-landing.js"
import { listUncommitted } from "../dist/uncommitted.js"
import { runCli } from "../dist/cli.js"
import { git, makeChronicleRepos, pushFromOtherHost } from "./door-fixtures.mjs"

const EPISODE = "2026-12-24-episode-902-what-stays-uncommitted"

async function chronicle(t) {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  await pushFromOtherHost(repos, EPISODE, { manifest: "episode: 902\ntitle: What stays uncommitted\n" })
  git(repos.gitRoot, "pull", "-q", "--ff-only", "origin", "main")
  const put = async (path, text, since) => {
    const file = join(repos.gitRoot, path)
    await mkdir(join(file, ".."), { recursive: true })
    await writeFile(file, text)
    if (since) await utimes(file, new Date(since), new Date(since))
    return file
  }
  const cli = async (...argv) => {
    let out = ""
    let err = ""
    const code = await runCli([...argv, "--chronicle-root", repos.chronicleRoot], { env: {}, stdout: { write: (s) => (out += s) }, stderr: { write: (s) => (err += s) } })
    return { code, out, err }
  }
  return { ...repos, put, cli, own: (name) => `miadi-chronicle/${EPISODE}/${name}` }
}

/** The command's own flags come before `--`. */
async function landFiles(c, flags, files) {
  let out = ""
  let err = ""
  const code = await runCli(["land-files", "--chronicle-root", c.chronicleRoot, ...flags, ...(files.length ? ["--", ...files] : [])], { env: {}, stdout: { write: (s) => (out += s) }, stderr: { write: (s) => (err += s) } })
  return { code, out, err }
}

test("every uncommitted file is listed with since when, the oldest first, and the door that wrote it when one did", async (t) => {
  const c = await chronicle(t)
  await c.put(c.own("episode.yaml"), "episode: 902\ntitle: Changed here\n", "2026-12-22T10:00:00Z")
  await c.put(c.own("notes of a seat.md"), "words\n", "2026-12-23T10:00:00Z")
  await c.put("___.md", "left at the root\n", "2026-12-20T10:00:00Z")
  const cover = await c.put(c.own("images/é.webp"), "RIFF")
  await writeFile(join(c.gitRoot, ".git", "CHERRY_PICK_HEAD"), "deadbeef\n")
  await landWritten({ chronicleRoot: c.chronicleRoot, files: [cover], door: "PUT …/cover", by: "Noor", subject: "s", body: "b" })

  const before = git(c.gitRoot, "status", "--porcelain")
  const report = await listUncommitted(c.chronicleRoot)
  assert.equal(git(c.gitRoot, "status", "--porcelain"), before, "a reading changes nothing")
  assert.deepEqual(report.files.map((f) => [f.path, f.state, f.number, f.door]), [
    ["___.md", "new", undefined, undefined],
    [c.own("episode.yaml"), "changed", 902, undefined],
    [c.own("notes of a seat.md"), "new", 902, undefined],
    [c.own("images/é.webp"), "new", 902, "PUT …/cover"],
  ])
  assert.equal(report.files[0].since, "2026-12-20T10:00:00.000Z")
  assert.equal(report.files[0].account, userInfo().username)
  assert.equal(report.files[3].by, "Noor")
  assert.match(report.files[3].owed.observed, /CHERRY_PICK_HEAD/)
  assert.equal(report.unpushed, 0)
  assert.equal(report.landing, null)

  const said = await c.cli("uncommitted")
  assert.equal(said.code, 0)
  assert.match(said.out, /^4 uncommitted in /)
  assert.match(said.out, /owed by PUT …\/cover: .*CHERRY_PICK_HEAD/)
  assert.match(said.out, /claimed by no door\n {2}2026-12-20 10:00 {2}new {5} {2}\S+ +___\.md/)

  await rm(join(c.gitRoot, ".git", "CHERRY_PICK_HEAD"))
  const again = await landFiles(c, [], [])
  assert.equal(again.code, 0, again.out + again.err)
  assert.match(again.out, /^landed: PUT …\/cover/)
  assert.deepEqual((await listUncommitted(c.chronicleRoot)).files.map((f) => f.path), ["___.md", c.own("episode.yaml"), c.own("notes of a seat.md")], "what nobody claims stays")
  assert.equal((await landFiles(c, [], [])).out, "nothing is owed\n")
})

test("a commit that was not pushed is said to be pushed still, and landOwed pushes it", async (t) => {
  const c = await chronicle(t)
  const origin = git(c.gitRoot, "remote", "get-url", "origin")
  git(c.gitRoot, "remote", "set-url", "origin", `${origin}-away`)
  const file = await c.put(c.own("threads.yaml"), "threads: []\n")
  const landing = await landWritten({ chronicleRoot: c.chronicleRoot, files: [file], door: "a door", subject: "s", body: "b" })
  assert.equal(landing.state, "owed")
  const report = await listUncommitted(c.chronicleRoot)
  assert.deepEqual(report.files, [])
  assert.equal(report.unpushed, 1)
  assert.deepEqual(report.toPush.map((one) => one.paths), [[c.own("threads.yaml")]])
  git(c.gitRoot, "remote", "set-url", "origin", origin)
  const { finished, left } = await landOwed(c.chronicleRoot)
  assert.equal(finished.length, 1)
  assert.deepEqual(left, [])
  assert.equal((await listUncommitted(c.chronicleRoot)).unpushed, 0)
})

test("a folder this account may not read is named, never passed over", { skip: process.getuid?.() === 0 }, async (t) => {
  const c = await chronicle(t)
  await c.put(c.own("closed/a.txt"), "a")
  const folder = join(c.gitRoot, c.own("closed"))
  await chmod(folder, 0o000)
  try {
    assert.deepEqual((await listUncommitted(c.chronicleRoot)).unread, [c.own("closed")])
  } finally {
    await chmod(folder, 0o755)
  }
})

test("land-files lands exactly the files after --, keeps recordings out, and asks who wrote them", async (t) => {
  const c = await chronicle(t)
  const line = await c.put(c.own("ceremonies/x/companion/p1.jsonl"), "{}\n")
  const audio = await c.put(c.own("captures/1/1.m4a"), "sound")
  const other = await c.put(c.own("other.md"), "other\n")
  const flags = ["--door", "mia-listen", "--subject", "ep902: a line kept", "--json"]
  const done = await landFiles(c, flags, [line, audio])
  assert.equal(done.code, 0, done.out + done.err)
  assert.deepEqual(JSON.parse(done.out).keptOut, [c.own("captures/1/1.m4a")])
  assert.equal(git(c.gitRoot, "show", "--format=%s", "--name-only", "HEAD"), `ep902: a line kept\n\n${c.own("ceremonies/x/companion/p1.jsonl")}`)
  assert.equal((await landFiles(c, ["--subject", "x"], [other])).code, 2)
  assert.equal((await landFiles(c, flags, [join(c.gitRoot, c.own("captures"))])).code, 1, "a folder is refused")
})
