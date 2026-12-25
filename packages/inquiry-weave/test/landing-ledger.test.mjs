/**
 * What a door writes, the factory commits (jgwill/Miadi#1229): one landing at a time between
 * processes, a failure kept as owed and finished by the next landing, and nothing landed that
 * no door named. Every repository here is a throwaway clone.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { existsSync, readFileSync, utimesSync } from "node:fs"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { integrateOrigin, isRawRecording, landPaths, landWritten, preflightChronicle, withChronicleLock } from "../dist/git-landing.js"
import { isCheckoutPath, keepOwed, listOwed, takeLandingLock } from "../dist/landing-ledger.js"
import { git, makeChronicleRepos, pushFromOtherHost } from "./door-fixtures.mjs"

const EPISODE = "2026-12-24-episode-900-what-a-door-leaves"
const at = (...parts) => ["miadi-chronicle", EPISODE, ...parts].join("/")

async function chronicle(t, options) {
  const repos = await makeChronicleRepos(options)
  t.after(repos.cleanup)
  await pushFromOtherHost(repos, EPISODE, { manifest: "episode: 900\ntitle: What a door leaves\n" })
  git(repos.gitRoot, "pull", "-q", "--ff-only", "origin", "main")
  const put = async (name, text) => {
    const file = join(repos.gitRoot, at(name))
    await mkdir(join(file, ".."), { recursive: true })
    await writeFile(file, text)
    return file
  }
  return {
    ...repos,
    put,
    gitDir: join(repos.gitRoot, ".git"),
    land: (files, extra = {}) => landWritten({ chronicleRoot: repos.chronicleRoot, files, door: "a test door", subject: "ep900: written by a door", body: "Ref: jgwill/Miadi#1229", ...extra }),
    dirty: () => git(repos.gitRoot, "status", "--porcelain", "-uall", "--", "miadi-chronicle"),
    onOrigin: (name) => git(repos.gitRoot, "ls-tree", "-r", "--name-only", "origin/main").split("\n").includes(at(name)),
    subjects: (n) => git(repos.gitRoot, "log", `-${n}`, "--format=%s").split("\n"),
  }
}

test("a door lands the files it wrote, by name, and nothing else", async (t) => {
  const c = await chronicle(t, { withHook: true })
  const own = await c.put("attention.json", "[]\n")
  await c.put("notes-of-another-seat.md", "not named by any door\n")
  const landing = await c.land([own])
  assert.equal(landing.state, "landed", JSON.stringify(landing))
  assert.match(landing.sha, /^[0-9a-f]{7,}$/)
  assert.ok(c.onOrigin("attention.json"))
  assert.equal(c.dirty(), `?? ${at("notes-of-another-seat.md")}`)
  assert.deepEqual(await listOwed(c.gitDir), [])
})

test("a landing that cannot be made is said, kept as owed, and finished by the next door", async (t) => {
  const c = await chronicle(t)
  const cover = await c.put("images/drum.webp", "RIFF")
  await writeFile(join(c.gitDir, "CHERRY_PICK_HEAD"), "deadbeef\n")
  const first = await c.land([cover], { door: "PUT …/cover", by: "Noor", subject: "ep900: a cover" })
  assert.equal(first.state, "owed")
  assert.match(first.observed, /CHERRY_PICK_HEAD/)
  const [owed] = await listOwed(c.gitDir)
  assert.equal(owed.door, "PUT …/cover")
  assert.equal(owed.by, "Noor")
  assert.deepEqual(owed.paths, [at("images/drum.webp")])
  assert.equal(owed.tries, 1)
  assert.match(owed.last.observed, /CHERRY_PICK_HEAD/)

  await (await import("node:fs/promises")).rm(join(c.gitDir, "CHERRY_PICK_HEAD"))
  const other = await c.put("attention.json", "[]\n")
  const second = await c.land([other], { subject: "ep900: an answer" })
  assert.equal(second.state, "landed", JSON.stringify(second))
  assert.deepEqual(c.subjects(2), ["ep900: an answer", "ep900: a cover"], "each keeps its own commit")
  assert.ok(c.onOrigin("images/drum.webp"))
  assert.deepEqual(await listOwed(c.gitDir), [])
})

test("what a door that lands already could not push is owed too, and any later landing finishes it", async (t) => {
  const c = await chronicle(t)
  const origin = git(c.gitRoot, "remote", "get-url", "origin")
  git(c.gitRoot, "remote", "set-url", "origin", `${origin}-away`)
  await c.put("episode.yaml", "episode: 900\ntitle: What a door leaves\ncover: images/a.webp\n")
  const first = await landPaths({ gitRoot: c.gitRoot, paths: [at("episode.yaml")], subject: "ep900: lineage", body: "x" })
  assert.equal(first.commit.state, "committed")
  assert.equal(first.push.state, "rejected")
  assert.equal((await listOwed(c.gitDir)).length, 1, "committed and not pushed is still owed")
  git(c.gitRoot, "remote", "set-url", "origin", origin)
  const file = await c.put("threads.yaml", "threads: []\n")
  const next = await landPaths({ gitRoot: c.gitRoot, paths: [at("threads.yaml")], subject: "ep900: threads", body: "x" })
  assert.equal(next.push.state, "pushed", next.push.observed)
  assert.deepEqual(next.finished?.map((f) => f.paths), [[at("episode.yaml")]])
  assert.ok(existsSync(file))
  assert.deepEqual(await listOwed(c.gitDir), [])
  assert.equal(git(c.gitRoot, "rev-list", "--count", "origin/main..main"), "0")
})

test("a merge with origin that conflicts is taken back; the files stay owed, and nobody's work is in its markers", async (t) => {
  const c = await chronicle(t, { withHook: true })
  git(c.otherRoot, "pull", "-q", "--rebase", "origin", "main")
  await writeFile(join(c.otherRoot, at("episode.yaml")), "episode: 900\ntitle: Named by the other host\n")
  git(c.otherRoot, "commit", "-q", "-am", "other host: a title")
  git(c.otherRoot, "push", "-q", "origin", "main")
  const manifest = await c.put("episode.yaml", "episode: 900\ntitle: Named here\n")
  const landing = await c.land([manifest])
  assert.equal(landing.state, "owed")
  assert.equal((await preflightChronicle(c.gitRoot)).ok, true, "no merge is left in flight")
  assert.equal(readFileSync(manifest, "utf8"), "episode: 900\ntitle: Named here\n")
  assert.equal((await listOwed(c.gitDir)).length, 1)
  const again = await integrateOrigin(c.gitRoot)
  assert.equal(again.state, "refused")
  assert.match(again.observed, /taken back/)
})

test("a raw recording and an ignored file are never landed, and they do not stop the others", async (t) => {
  const c = await chronicle(t)
  await writeFile(join(c.gitRoot, ".gitignore"), "*.m4a\nmade/\n")
  git(c.gitRoot, "add", "--", ".gitignore")
  git(c.gitRoot, "commit", "-q", "-m", "ignore")
  const audio = await c.put("captures/261224000001/261224000001.m4a", "sound")
  const webm = await c.put("captures/261224000001/voice.webm", "sound that no ignore rule names")
  const made = await c.put("made/tune.txt", "ignored")
  const words = await c.put("captures/261224000001/transcription_261224000001_EN.txt", "words\n")
  const landing = await c.land([audio, webm, made, words])
  assert.equal(landing.state, "landed", JSON.stringify(landing))
  assert.deepEqual([...landing.keptOut].sort(), [at("captures/261224000001/261224000001.m4a"), at("captures/261224000001/voice.webm"), at("made/tune.txt")])
  const tracked = git(c.gitRoot, "ls-files")
  assert.match(tracked, /transcription_261224000001_EN\.txt/)
  assert.doesNotMatch(tracked, /\.m4a|\.webm|tune/)
  assert.deepEqual(await listOwed(c.gitDir), [], "nothing is owed for what is never landed")
  assert.equal(isRawRecording("a/captures/1/x.mp3"), true)
  assert.equal(isRawRecording("a/chapter-01.mp3"), false)
  assert.equal(isRawRecording("a/captures/keep/x.wav"), false)
})

test("a folder, a path outside the checkout and git's own files are refused, and a name with a star names one file", async (t) => {
  const c = await chronicle(t)
  await c.put("images/a.webp", "a")
  for (const wrong of [join(c.gitRoot, at("images")), join(c.gitRoot, "..", "elsewhere.txt"), join(c.gitDir, "config"), c.gitRoot]) {
    const landing = await c.land([wrong])
    assert.equal(landing.state, "owed", wrong)
    assert.match(landing.observed, /not one file of this checkout/)
  }
  assert.equal(isCheckoutPath("a/../../b"), false)
  assert.deepEqual(await listOwed(c.gitDir), [])
  const star = await c.put("images/[a]*.webp", "star")
  assert.equal((await c.land([star])).state, "landed")
  assert.equal(c.dirty(), `?? ${at("images/a.webp")}`)
})

test("a seat holding git's index for a moment does not fail a landing", async (t) => {
  const c = await chronicle(t)
  const file = await c.put("attention.json", "[]\n")
  const index = join(c.gitDir, "index.lock")
  await writeFile(index, "")
  setTimeout(() => import("node:fs").then((fs) => fs.rmSync(index)), 700)
  const landing = await c.land([file])
  assert.equal(landing.state, "landed", JSON.stringify(landing))
})

test("a door answers in its time, and the landing goes on", async (t) => {
  const c = await chronicle(t)
  const release = await takeLandingLock(c.gitDir)
  const file = await c.put("diagrams/a.marks.json", "{}\n")
  const answer = await c.land([file], { answerWithinMs: 50 })
  assert.equal(answer.state, "landing")
  assert.equal((await listOwed(c.gitDir)).length, 1, "written down before it is landed")
  await release()
  // The next one waits for it in the same queue.
  await withChronicleLock(c.gitRoot, async () => undefined)
  assert.ok(c.onOrigin("diagrams/a.marks.json"))
  assert.deepEqual(await listOwed(c.gitDir), [])
})

test("a lock whose process is gone is taken over; one that is held is waited for, then said", async (t) => {
  const c = await chronicle(t)
  const dir = join(c.gitDir, "miadi-landing")
  await mkdir(dir, { recursive: true })
  const { hostname } = await import("node:os")
  const child = spawn(process.execPath, ["-e", ""])
  await new Promise((resolve) => child.on("exit", resolve))
  await writeFile(join(dir, "lock"), JSON.stringify({ pid: child.pid, host: hostname(), at: "2026-12-24T00:00:00.000Z" }))
  const release = await takeLandingLock(c.gitDir, { waitMs: 3000 })
  await assert.rejects(takeLandingLock(c.gitDir, { waitMs: 300 }), (error) => error.code === "landing_busy" && error.message.includes(String(process.pid)))
  await release()
  assert.equal(existsSync(join(dir, "lock")), false)
  // Damaged by a crash while it was written: its age decides.
  await writeFile(join(dir, "lock"), "")
  utimesSync(join(dir, "lock"), new Date(Date.now() - 60_000), new Date(Date.now() - 60_000))
  await (await takeLandingLock(c.gitDir, { waitMs: 3000 }))()
  assert.deepEqual((await readdir(dir)).filter((name) => name !== "owed"), [])
})

test("the landing's folders are the group's to write in, whatever the umask", async (t) => {
  const c = await chronicle(t)
  const before = process.umask(0o077)
  t.after(() => process.umask(before))
  await (await takeLandingLock(c.gitDir))()
  await keepOwed(c.gitDir, { door: "d", paths: [at("x.json")], subject: "s", body: "b" })
  const { statSync } = await import("node:fs")
  for (const dir of ["miadi-landing", "miadi-landing/owed"]) assert.equal(statSync(join(c.gitDir, dir)).mode & 0o7777, 0o2775, dir)
})

test("an owed record that names a path outside the checkout is never read", async (t) => {
  const c = await chronicle(t)
  const good = await keepOwed(c.gitDir, { door: "d", paths: [at("x.json")], subject: "s", body: "b" })
  const file = join(c.gitDir, "miadi-landing", "owed", `${good.id}.json`)
  await writeFile(file, JSON.stringify({ ...good, paths: ["../../etc/passwd"] }))
  assert.deepEqual(await listOwed(c.gitDir), [])
})

test("eight processes land at once: one at a time, every file on origin, no conflict with each other", async (t) => {
  const c = await chronicle(t, { withHook: true })
  const module = fileURLToPath(new URL("../dist/git-landing.js", import.meta.url))
  const names = Array.from({ length: 8 }, (_, i) => `captures/26122400000${i}/capture.json`)
  for (const name of names) await c.put(name, `{"n":"${name}"}\n`)
  const answers = await Promise.all(names.map((name) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--input-type=module", "-e", `
      import { landWritten } from ${JSON.stringify(module)}
      const answer = await landWritten({ chronicleRoot: process.argv[1], files: [process.argv[2]], door: "process", subject: "ep900: " + process.argv[3], body: "b" })
      console.log(JSON.stringify(answer))
    `, c.chronicleRoot, join(c.gitRoot, at(name)), name], { stdio: ["ignore", "pipe", "inherit"] })
    let out = ""
    child.stdout.on("data", (chunk) => { out += chunk })
    child.on("error", reject)
    child.on("exit", () => { try { resolve(JSON.parse(out)) } catch (error) { reject(error) } })
  })))
  assert.deepEqual(answers.map((a) => a.state), names.map(() => "landed"), JSON.stringify(answers))
  for (const name of names) assert.ok(c.onOrigin(name), name)
  assert.equal(c.dirty(), "")
  assert.deepEqual(await listOwed(c.gitDir), [])
})
