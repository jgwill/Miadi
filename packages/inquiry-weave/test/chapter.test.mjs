/**
 * The birth of a chapter in an episode that exists, and the rule a door shows
 * before a new episode is minted (jgwill/Miadi#1347).
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import {
  CHAPTER_OR_EPISODE_RULE,
  ChapterError,
  chapterOrEpisodeLines,
  lineageFieldOf,
  mintEpisode,
  nearestEpisodes,
  openEpisodeChapter,
  parseBranchAnswer,
  parseEpisodeBranch,
} from "../dist/index.js"
import { makeEpisode, makeRoots } from "./fixtures.mjs"
import { git, makeChronicleRepos, makeWheel } from "./door-fixtures.mjs"

const MANIFEST = `episode: 596
title: Contributing through a fork
# A comment the author left.
goal: A contribution reaches the upstream
references:
  - jgwill/Miadi#1290
`
const NOW = new Date("2026-12-22T22:05:48.000Z")

async function episode(t, manifest = MANIFEST) {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  return makeEpisode(roots.chronicleRoot, "2026-12-15-episode-596-contributing-through-a-fork", { episodeYaml: manifest })
}

test("a chapter is born with its text, its record and its address", async (t) => {
  const dir = await episode(t)
  await writeFile(join(dir, "chapter-02-the-files-of-a-film.md"), "# Chapter 2 · The files of a film\n")
  const opened = await openEpisodeChapter({
    episodeDir: dir,
    title: "ASGO, from code to package",
    answers: "how the launchers became one package",
    openedBy: "miadi-tmux://mia@gaia:episode-587-mia-companion",
    relatesTo: [{ ref: "miadi-screenwalk:2612211301", relation: "opened from" }],
    now: NOW,
  })
  assert.equal(opened.number, 3)
  assert.equal(opened.address, "miadi-chronicle://596/chapter-03")
  assert.deepEqual(opened.files, ["chapter-03-asgo-from-code-to-package-script.md"])
  assert.equal(
    await readFile(join(dir, opened.files[0]), "utf8"),
    "# Chapter 3 · ASGO, from code to package\n\nhow the launchers became one package\n",
  )
  const manifest = await readFile(join(dir, "episode.yaml"), "utf8")
  assert.ok(manifest.startsWith(MANIFEST), "every line of the manifest survives, comments included")
  assert.equal(
    manifest.slice(MANIFEST.length),
    `chapters:
  - id: chapter-03-asgo-from-code-to-package
    title: ASGO, from code to package
    state: open
    opened_by: miadi-tmux://mia@gaia:episode-587-mia-companion
    opened_at: 2026-12-22T22:05:48.000Z
    answers: how the launchers became one package
    relates_to:
      - ref: miadi-screenwalk:2612211301
        relation: opened from
`,
  )
  const next = await openEpisodeChapter({ episodeDir: dir, title: "Une journée de Miette", answers: "the day", now: NOW })
  assert.equal(next.entry.id, "chapter-04-une-journee-de-miette")
  assert.equal((await readdir(dir)).filter((name) => name.includes("episode.yaml")).length, 1, "no temporary file stays")
})

test("a chapter written by hand gets its record, and its files stay as they are", async (t) => {
  const dir = await episode(t)
  const written = "# Chapter 8 · The companion decides on every wake\n\nWords.\n"
  await writeFile(join(dir, "chapter-08-simple-take-iris.md"), "# Chapter 8 · Simple take\n")
  await writeFile(join(dir, "chapter-08-the-companion-decides.md"), written)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: dir, existing: "chapter-08" }), /names 2 chapters; pass the whole stem/)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: dir, existing: "chapter-07" }), /no chapter chapter-07/)

  const recorded = await openEpisodeChapter({ episodeDir: dir, existing: "chapter-08-the-companion-decides" })
  assert.equal(recorded.created, false)
  assert.equal(recorded.entry.title, "The companion decides on every wake")
  assert.equal(recorded.entry.opened_at, undefined, "nobody knows when it was opened, so nothing is written")
  assert.equal(recorded.address, "miadi-chronicle://596/chapter-08-the-companion-decides")
  assert.equal(await readFile(join(dir, "chapter-08-the-companion-decides.md"), "utf8"), written)

  // A second pass fills what the record lacks and replaces nothing.
  const again = await openEpisodeChapter({ episodeDir: dir, existing: "chapter-08-the-companion-decides", title: "Another title", answers: "who decides" })
  assert.deepEqual(again.filled, ["answers"])
  const manifest = await readFile(join(dir, "episode.yaml"), "utf8")
  assert.match(manifest, /title: The companion decides on every wake\n/)
  assert.equal(manifest.match(/- id:/g).length, 1)
})

test("a dry run writes nothing; a chapter without an answer, a title or a manifest is refused", async (t) => {
  const dir = await episode(t)
  const dry = await openEpisodeChapter({ episodeDir: dir, title: "One", answers: "something", dryRun: true })
  assert.equal(dry.number, 1)
  assert.deepEqual(await readdir(dir), ["episode.yaml"])
  assert.equal(await readFile(join(dir, "episode.yaml"), "utf8"), MANIFEST)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: dir, title: "One" }), /what it answers/)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: dir, answers: "x" }), /needs a title/)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: dir, title: "—", answers: "x" }), ChapterError)
  const bare = join(dir, "..", "2026-12-16-episode-601-bare")
  await mkdir(bare)
  await assert.rejects(() => openEpisodeChapter({ episodeDir: bare, title: "One", answers: "x" }), /mkepisode --adopt/)
  const scalar = await episode(t, "episode: 596\nchapters: three\n")
  await assert.rejects(() => openEpisodeChapter({ episodeDir: scalar, title: "One", answers: "x" }), /not a list/)
})

// ── The rule ────────────────────────────────────────────────────────────────

test("the rule asks four branches in order, and each one that relates names its lineage field", () => {
  assert.deepEqual(CHAPTER_OR_EPISODE_RULE.map((rule) => [rule.branch, rule.lineage]), [
    ["chapter", undefined],
    ["made_again", "branch_of"],
    ["starts_from", "continues_from"],
    ["separate", undefined],
  ])
  assert.equal(parseEpisodeBranch("Made-Again"), "made_again")
  assert.equal(parseEpisodeBranch("continues_from"), "starts_from")
  assert.equal(parseEpisodeBranch("maybe"), undefined)
  assert.equal(lineageFieldOf("branch-of"), "branch_of")
  assert.equal(lineageFieldOf("related-to"), "relates_to")
  assert.equal(lineageFieldOf("kin"), undefined)
})

test("the nearest episodes: one named first, then a shared reference and close words, then the recent ones", async (t) => {
  const roots = await makeRoots()
  t.after(roots.cleanup)
  const make = (name, goal, references = []) =>
    makeEpisode(roots.chronicleRoot, name, { episodeYaml: `title: ${name.replace(/^.*episode-\d+-/, "").replace(/-/g, " ")}\ngoal: ${JSON.stringify(goal)}\nreferences: ${JSON.stringify(references)}\n` })
  await make("2026-06-01-episode-100-the-parrot-song", "A song about a parrot is recorded")
  const film = await make("2026-12-15-episode-596-one-place-for-each-film", "The film workspace holds its launchers and its packaging", ["jgwill/Miadi#1290"])
  await writeFile(join(film, "chapter-02-the-files.md"), "# Two\n")
  for (let number = 610; number < 616; number += 1) await make(`2026-12-20-episode-${number}-unrelated-${number}`, `Garden notes number ${number}`)
  await makeEpisode(roots.chronicleRoot, "2026-12-01-episode-580-no-manifest")

  const near = await nearestEpisodes(roots.chronicleRoot, { title: "The packaging film", goal: "The film of the launchers continues episode 100", references: ["jgwill/Miadi#1290"], nearest: 2, recent: 2 })
  assert.deepEqual(near.map((item) => [item.number, item.because]), [[100, "named"], [596, "shared-reference"], [615, "recent"], [614, "recent"]])
  assert.equal(near[1].chapters, 1)
  const lines = chapterOrEpisodeLines(near).join("\n")
  assert.match(lines, /1\. chapter: Its result serves the goal/)
  assert.match(lines, /miadi-chronicle:\/\/596 {2}one place for each film {2}\(2026-12-15, shares a reference, 1 chapter\)/)
  assert.deepEqual(await nearestEpisodes(roots.chronicleRoot, { title: "x", goal: "y", exclude: "2026-12-20-episode-615-unrelated-615", nearest: 0, recent: 1 }).then((list) => list.map((item) => item.number)), [614])
})

test("a title of everyday words is found by its pairs, and a closed episode says so", async (t) => {
  const roots = await makeRoots()
  t.after(() => roots.cleanup())
  const make = async (name, title, goal, status) => {
    const dir = await makeEpisode(roots.chronicleRoot, name)
    await writeFile(join(dir, "episode.yaml"), `episode: ${Number(name.split("-")[4])}\ntitle: ${title}\nstatus: ${status}\ngoal: ${goal}\nreferences: []\n`)
  }
  await make("2026-06-01-episode-552-what-an-episode-holds", "What an episode holds", "The typed lists exist", "vessel")
  await make("2026-06-02-episode-553-ceremonies-of-a-film", "Ceremonies of a film", "The typed lists exist", "closed")
  for (let number = 560; number < 566; number += 1) await make(`2026-12-20-episode-${number}-notes-${number}`, `Garden notes number ${number}`, "The garden is described", "vessel")
  const near = await nearestEpisodes(roots.chronicleRoot, { title: "What an episode is made of", goal: "A person can say what its parts are", nearest: 1, recent: 0 })
  assert.deepEqual(near.map((item) => item.number), [552])
  const closed = await nearestEpisodes(roots.chronicleRoot, { title: "A film and its ceremonies", goal: "x", nearest: 1, recent: 0 })
  assert.match(chapterOrEpisodeLines(closed).join("\n"), /553 {2}Ceremonies of a film {2}\(2026-06-02, close in words, closed\)/)
  assert.doesNotMatch(chapterOrEpisodeLines(near).join("\n"), /vessel/)
})

test("a mint without an answer goes on and shows the rule; with one it writes the edge and keeps the reason; a chapter is refused", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = { chronicleRoot: repos.chronicleRoot, inquiryRoot: join(repos.base, "inquiry-root"), wheelUrl: wheel.url, now: () => new Date("2026-12-22T12:00:00Z") }
  const first = await mintEpisode(ctx, { title: "the threshold", goal: "a threshold is specified", references: ["jgwill/Miadi#1"], number: 583, register: false })
  assert.equal(first.chapterOrEpisode.answer, null)
  assert.equal(first.chapterOrEpisode.rule.length, 4)
  assert.doesNotMatch(first.manifest, /opened_as/)

  const input = { title: "the threshold in practice", goal: "the threshold is lived", references: ["jgwill/Miadi#2"], number: 587 }
  await assert.rejects(
    () => mintEpisode(ctx, { ...input, openedAs: { branch: "chapter", of: "583", reason: "same goal" } }),
    (error) => error.code === "chapter_not_episode" && /mkchapter --episode 583/.test(error.message),
  )
  assert.throws(() => parseBranchAnswer({ branch: "starts_from", reason: "x" }), /needs the other episode/)
  assert.throws(() => parseBranchAnswer({ branch: "separate", reason: " " }), /needs a reason/)
  assert.throws(() => parseBranchAnswer({ branch: "perhaps", reason: "x" }), (error) => error.code === "invalid_branch")

  const second = await mintEpisode(ctx, { ...input, openedAs: { branch: "starts-from", of: 583, reason: "it lives what 583 specified" } })
  assert.equal(second.chapterOrEpisode.nearest[0].number, 583)
  assert.deepEqual(second.chapterOrEpisode.answer, { branch: "starts_from", of: "583", reason: "it lives what 583 specified" })
  const manifest = await readFile(join(second.identity.dir, "episode.yaml"), "utf8")
  assert.match(manifest, /opened_as:\n {2}branch: starts_from\n {2}of: 583\nlineage:/)
  assert.match(manifest, /lineage:\n {2}continues_from:\n {4}- episode: 583\n/)
  assert.equal(manifest.split("it lives what 583 specified").length, 2, "the reason is written once, on the edge")
  assert.equal(second.lineage[0].wheel.state, "created")
  assert.equal(git(repos.gitRoot, "status", "--short"), "")

  const again = await mintEpisode(ctx, { title: "the threshold made again", goal: "a threshold is specified another way", references: ["jgwill/Miadi#3"], number: 588, openedAs: { branch: "made_again", of: "583", reason: "drawn instead of written" } })
  assert.equal(again.lineage[0].field, "branch_of")
  assert.match(await readFile(join(again.identity.dir, "episode.yaml"), "utf8"), /branch_of:\n {4}- episode: 583\n/)
})
