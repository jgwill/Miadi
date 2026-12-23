import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import test from "node:test"
import { episodeAudience, runCli } from "../dist/index.js"
import { git, makeChronicleRepos } from "./door-fixtures.mjs"

const ONE = "2026-12-01-episode-040-the-first-room"
const TWO = "2026-12-02-episode-041-the-second-room"

async function shelf(t) {
  const repos = await makeChronicleRepos()
  t.after(repos.cleanup)
  for (const [name, number, line] of [[ONE, 40, ""], [TWO, 41, "audience: community\n"]]) {
    const dir = join(repos.chronicleRoot, name)
    await mkdir(join(dir, "captures", "261201"), { recursive: true })
    await mkdir(join(dir, "a", "b", "c", "d"), { recursive: true })
    await writeFile(join(dir, "episode.yaml"), `episode: ${number}\ntitle: room ${number} # kept\n${line}`)
    await writeFile(join(dir, "script.md"), "# script\n")
    await writeFile(join(dir, "cover.png"), "png")
    await writeFile(join(dir, "captures", "261201", "take.md"), "said in private\n")
    await writeFile(join(dir, "a", "b", "c", "d", "deep.md"), "deep\n")
    await writeFile(join(dir, ".secret"), "never served\n")
  }
  git(repos.gitRoot, "add", "--", "miadi-chronicle")
  git(repos.gitRoot, "commit", "-q", "-m", "fixture: two rooms")
  git(repos.gitRoot, "push", "-q")
  return { repos, context: { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry"), wheelUrl: "http://127.0.0.1:1" } }
}
const manifest = (repos, name) => readFile(join(repos.chronicleRoot, name, "episode.yaml"), "utf8")
const head = (repos) => git(repos.gitRoot, "rev-parse", "HEAD")

test("reading says who can read each episode, and what a visitor sees, and writes nothing", async (t) => {
  const { repos, context } = await shelf(t)
  const before = head(repos)
  const result = await episodeAudience(context, ["40", "ep041", "40"])
  assert.deepEqual(result.episodes.map((one) => [one.number, one.audience, one.readBy]), [
    [40, "public", "everyone, without signing in"],
    [41, "community", "people signed in to Miadi"],
  ])
  assert.deepEqual(result.episodes[0].visitorFiles, { count: 2, kinds: { text: 1, image: 1 }, unlisted: 2 })
  assert.equal(result.opening, undefined)
  assert.equal(head(repos), before)
  assert.equal(git(repos.gitRoot, "status", "--porcelain"), "")
})

test("closing several episodes is one pushed commit that holds the reason and only their manifests", async (t) => {
  const { repos, context } = await shelf(t)
  await writeFile(join(repos.chronicleRoot, ONE, "notes.md"), "someone else's, not committed\n")
  const dry = await episodeAudience(context, ["40", "41"], { set: "community", because: "asked in a take", dryRun: true })
  assert.deepEqual(dry.episodes.map((one) => one.state), ["would-set", "unchanged"])
  assert.doesNotMatch(await manifest(repos, ONE), /audience/)

  const result = await episodeAudience(context, ["40", "41"], { set: "community", because: "asked in a take" })
  assert.deepEqual(result.episodes.map((one) => [one.state, one.before, one.audience]), [
    ["set", "public", "community"],
    ["unchanged", "community", "community"],
  ])
  assert.equal(await manifest(repos, ONE), "episode: 40\ntitle: room 40 # kept\naudience: community\n")
  assert.equal(result.landing.push.state, "pushed")
  assert.equal(git(repos.gitRoot, "log", "-1", "--format=%s|%b").trim(), "Episode 40: read by people signed in to Miadi (audience: community)|asked in a take")
  assert.deepEqual(git(repos.gitRoot, "show", "--name-only", "--format=", "HEAD").split("\n"), [`miadi-chronicle/${ONE}/episode.yaml`])
})

test("opening an episode first shows what a visitor would see, and writes only with the code for that list", async (t) => {
  const { repos, context } = await shelf(t)
  const before = head(repos)
  const ask = (more) => episodeAudience(context, ["41"], { set: "public", because: "the page invites everyone", ...more })

  const first = await ask()
  assert.equal(first.episodes[0].state, "confirm")
  assert.equal(first.episodes[0].audience, "community")
  assert.deepEqual(first.opening.files, ["cover.png", "script.md"])
  assert.deepEqual(first.opening.unlisted, ["a/b/c/d/deep.md", "episode.yaml"])
  assert.equal((await ask({ confirm: "guessed" })).episodes[0].state, "confirm")

  // A file that arrives in between was not shown, so the code no longer holds.
  await writeFile(join(repos.chronicleRoot, TWO, "mail.txt"), "a private answer\n")
  const again = await ask({ confirm: first.opening.confirm })
  assert.equal(again.episodes[0].state, "confirm")
  assert.ok(again.opening.files.includes("mail.txt"))
  assert.equal((await ask({ confirm: again.opening.confirm, dryRun: true })).episodes[0].state, "confirm")
  assert.equal(head(repos), before)
  assert.match(await manifest(repos, TWO), /^audience: community$/m)

  const opened = await ask({ confirm: again.opening.confirm })
  assert.equal(opened.episodes[0].state, "set")
  assert.match(await manifest(repos, TWO), /^audience: public$/m)
  assert.notEqual(head(repos), before)
})

test("nothing changes when a reason, an episode or an audience is wrong, or two are opened at once", async (t) => {
  const { repos, context } = await shelf(t)
  const code = (expected) => (error) => error.code === expected
  await assert.rejects(episodeAudience(context, ["40"], { set: "community" }), code("identity_required"))
  await assert.rejects(episodeAudience(context, ["40"], { set: "private", because: "x" }), code("invalid_audience"))
  await assert.rejects(episodeAudience(context, ["40"], { set: null, because: "x" }), code("invalid_audience"))
  await assert.rejects(episodeAudience(context, ["40", "41"], { set: "public", because: "x" }), code("invalid_audience"))
  await assert.rejects(episodeAudience(context, ["40", "999"], { set: "community", because: "x" }), /999/)
  await assert.rejects(episodeAudience(context, []), code("invalid_ref"))
  assert.equal(git(repos.gitRoot, "status", "--porcelain"), "")
})

test("the command reads, shows the files before opening, and closes", async (t) => {
  const { repos } = await shelf(t)
  const run = async (...argv) => {
    let out = ""
    let err = ""
    const code = await runCli(["audience", "--chronicle-root", repos.chronicleRoot, ...argv], {
      stdout: { write: (chunk) => (out += chunk) },
      stderr: { write: (chunk) => (err += chunk) },
      env: { ...process.env, MIADI_CHRONICLE_ROOT: repos.chronicleRoot, MIADI_INQUIRY_DIR: repos.base },
    })
    return { code, out, err }
  }
  const read = await run("--episode", "40,41")
  assert.equal(read.code, 0, read.err)
  assert.match(read.out, /public, read by everyone, without signing in; a visitor sees 2 files \(1 text, 1 image\), and 2 more by address/)
  const show = await run("--episode", "41", "--set", "public", "--because", "invited")
  assert.match(show.out, /nothing is written\. A visitor would see:\n  cover\.png/)
  const code = /--confirm (\w+)/.exec(show.out)[1]
  const open = await run("--episode", "41", "--set", "public", "--because", "invited", "--confirm", code)
  assert.match(open.out, /^set: /)
  assert.equal((await run("--episode", "41", "--because", "x")).code, 2)
  assert.ok(existsSync(join(repos.chronicleRoot, TWO, ".secret")))
})
