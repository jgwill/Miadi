import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import chapter from "../lib/mkchapter.js"
import episode from "../lib/mkepisode.js"

const loadInquiryWeave = () => import(new URL("../../../inquiry-weave/dist/index.js", import.meta.url).href)

async function chronicle(t) {
  const root = await mkdtemp(join(tmpdir(), "mkchapter-test-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const name = "2026-12-15-episode-596-one-place-for-each-film"
  await mkdir(join(root, name))
  await writeFile(join(root, name, "episode.yaml"), "episode: 596\ntitle: One place for each film\ngoal: The film workspace holds its launchers\nreferences:\n  - jgwill/Miadi#1290\n")
  await writeFile(join(root, name, "chapter-02-the-files.md"), "# Chapter 2 · The files\n")
  return { root, dir: join(root, name), name }
}

async function run(command, argv, root, env = {}) {
  let stdout = ""
  let stderr = ""
  const code = await command([...argv, "--chronicle-root", root], {
    stdout: { write: (chunk) => (stdout += chunk) },
    stderr: { write: (chunk) => (stderr += chunk) },
    env,
    now: () => new Date("2026-12-22T22:00:00.000Z"),
    loadInquiryWeave,
  })
  return { code, stdout, stderr }
}

test("mkchapter opens the next chapter, records what opened it, and says how to land it", async (t) => {
  const { root, dir, name } = await chronicle(t)
  const { code, stdout, stderr } = await run(chapter.runMkchapter, [
    "-e", "596", "-t", "ASGO, from code to package", "-a", "how the launchers became one package",
    "--relates-to", "miadi-chronicle://257", "--relation", "held there",
    "--opened-from", "miadi-screenwalk:2612211301", "--opened-by", "Mia",
  ], root)
  assert.equal(stderr, "")
  assert.equal(code, 0)
  assert.match(stdout, /^opened: chapter 3 of episode 596, ASGO, from code to package\n {2}address: miadi-chronicle:\/\/596\/chapter-03\n/)
  const file = "chapter-03-asgo-from-code-to-package-script.md"
  assert.ok(stdout.includes(`git add '${name}/${file}' '${name}/episode.yaml' && git commit -m "ep596 chapter 3: ASGO, from code to package" -- '${name}/${file}' '${name}/episode.yaml'`))
  assert.ok((await readdir(dir)).includes(file))
  assert.match(
    await readFile(join(dir, "episode.yaml"), "utf8"),
    /opened_by: Mia\n {4}opened_at: 2026-12-22T22:00:00\.000Z\n {4}answers: how the launchers became one package\n {4}relates_to:\n {6}- ref: miadi-screenwalk:2612211301\n {8}relation: opened from\n {6}- ref: miadi-chronicle:\/\/257\n {8}relation: held there\n/,
  )
})

test("mkchapter records a chapter written by hand; a dry run writes nothing; a missing answer is a usage error", async (t) => {
  const { root, dir } = await chronicle(t)
  const before = await readFile(join(dir, "episode.yaml"), "utf8")
  const dry = await run(chapter.runMkchapter, ["-e", "ep596", "--existing", "chapter-2", "--dry-run"], root)
  assert.match(dry.stdout, /^would record: chapter 2 of episode 596, The files\n/)
  assert.equal(await readFile(join(dir, "episode.yaml"), "utf8"), before)
  const recorded = await run(chapter.runMkchapter, ["-e", "596", "--existing", "chapter-2"], root)
  assert.match(recorded.stdout, /^recorded: chapter 2/)
  assert.match(await readFile(join(dir, "episode.yaml"), "utf8"), /chapters:\n {2}- id: chapter-02-the-files\n {4}title: The files\n {4}state: open\n$/)

  const refused = await run(chapter.runMkchapter, ["-e", "596", "-t", "No answer"], root)
  assert.equal(refused.code, 2)
  assert.match(refused.stderr, /what the chapter answers in the episode's goal/)
  assert.equal((await run(chapter.runMkchapter, ["-e", "999", "-t", "x", "-a", "y"], root)).code, 1)
})

test("mkepisode --nearest shows the rule and the episodes near a goal, and creates nothing", async (t) => {
  const { root } = await chronicle(t)
  const args = ["-t", "The packaging film", "-g", "The film of the launchers", "-r", "jgwill/Miadi#1290"]
  const near = await run(episode.runMkepisode, ["--nearest", ...args], root)
  assert.equal(near.code, 0)
  assert.match(near.stdout, /1\. chapter:[\s\S]*miadi-chronicle:\/\/596 {2}One place for each film {2}\(2026-12-15, shares a reference, 1 chapter\)/)
  assert.equal((await readdir(root)).length, 1)
})

test("mkepisode without an answer mints as before and shows the rule; an answer writes the lineage; a chapter is refused", async (t) => {
  const { root } = await chronicle(t)
  const args = (number, title) => ["-n", number, "-t", title, "-g", "The film of the launchers", "-r", "jgwill/Miadi#1290", "--no-register"]
  const refused = await run(episode.runMkepisode, [...args("597", "asgo"), "--opened-as", "chapter", "--of", "596", "--because", "same goal"], root)
  assert.equal(refused.code, 1)
  assert.match(refused.stderr, /mkchapter --episode 596/)
  assert.equal((await run(episode.runMkepisode, [...args("597", "asgo"), "--because", "x"], root)).code, 2)
  assert.equal((await readdir(root)).length, 1, "nothing was created by a refusal")

  const plain = await run(episode.runMkepisode, args("597", "asgo"), root)
  assert.equal(plain.code, 0)
  assert.match(plain.stdout, /^created: /)
  assert.match(plain.stderr, /A chapter or an episode\?[\s\S]*No branch was given for episode 597/)

  const answered = await run(episode.runMkepisode, [...args("598", "asgo-again"), "--opened-as", "made-again", "--of", "597", "--because", "sung instead of told"], root)
  assert.equal(answered.code, 0)
  assert.equal(answered.stderr, "")
  assert.match(answered.stdout, / {2}branch_of: \d{4}-\d{2}-\d{2}-episode-597-asgo\n/)
  const made = (await readdir(root)).find((entry) => entry.includes("-episode-598-"))
  const manifest = await readFile(join(root, made, "episode.yaml"), "utf8")
  assert.match(manifest, /opened_as:\n {2}branch: made_again\n {2}of: 597\n {2}reason: sung instead of told\nlineage:\n {2}branch_of:\n {4}- episode: 597\n/)
})
