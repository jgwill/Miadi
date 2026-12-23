import assert from "node:assert/strict"
import test from "node:test"

import {
  chapterId,
  chapterScriptFile,
  chapterSlug,
  chapterTitleFromText,
  nextChapterNumber,
  observeEpisodeSegments,
  readEpisodeChapters,
  segmentsNamed,
  toEpisodeChapterEntry,
} from "../dist/index.js"

// The names as they stood in the chronicle on 2026-12-22.
const EP587 = [
  "chapter-01-ava-interviews-mia-script.md",
  "chapter-02-the-interpretation-layer-script.md",
  "chapter-03-strands-and-cutouts-a-review.mp3",
  "chapter-03-strands-and-cutouts-a-review-script.md",
  "chapter-04-orpheus-and-the-film-a-review.mp3",
  "chapter-04-orpheus-and-the-film-a-review-script.md",
  "chapter-05-kherix-takes-the-admin-role.mp3",
  "chapter-05-kherix-takes-the-admin-role-script.md",
  "chapter-06-miette-explains-who-speaks-for-whom.mp3",
  "chapter-06-miette-explains-who-speaks-for-whom-script.md",
  "chapter-07-when-a-seat-compacts-a-proposal.md",
  "chapter-08-simple-take-iris.md",
  "chapter-08-the-companion-decides-on-every-wake.md",
  "chapter-09-an-agent-that-holds-the-structure.md",
  "interlude-07-08-what-the-screenwalk-holds.md",
  "script.md",
  "episode.yaml",
]
const EP596 = [
  { relativePath: "chapter-02-the-r2-adapter-through-jerrys-fork", directory: true },
  "chapter-02-the-r2-adapter-through-jerrys-fork-script.md",
  "chapter-03-asgo-from-code-to-package-script.md",
  { relativePath: "briefs", directory: true },
]

test("Episode 587 shows its nine chapters, both chapter 8s and the interlude between 7 and 8", () => {
  const { segments, docs } = observeEpisodeSegments(EP587)
  assert.deepEqual(segments.map((s) => s.label), [
    "Chapter 1", "Chapter 2", "Chapter 3", "Chapter 4", "Chapter 5", "Chapter 6", "Chapter 7",
    "Interlude 7–8", "Chapter 8", "Chapter 8", "Chapter 9",
  ])
  assert.equal(segments.find((s) => s.id === "chapter-07-when-a-seat-compacts-a-proposal").roles.script, "chapter-07-when-a-seat-compacts-a-proposal.md")
  assert.deepEqual(docs, [])
  assert.deepEqual(observeEpisodeSegments([...EP587].reverse()), observeEpisodeSegments(EP587))
})

test("a chapter's folder gives it its files, and a folder alone opens one", () => {
  const { segments } = observeEpisodeSegments(EP596)
  assert.deepEqual(segments.map((s) => [s.id, s.folder]), [
    ["chapter-02-the-r2-adapter-through-jerrys-fork", "chapter-02-the-r2-adapter-through-jerrys-fork"],
    ["chapter-03-asgo-from-code-to-package", undefined],
  ])
  const alone = observeEpisodeSegments([EP596[0]]).segments
  assert.deepEqual(alone.map((s) => [s.label, s.title, s.roles]), [["Chapter 2", "The R2 Adapter Through Jerrys Fork", {}]])
  // The same name given as a plain string is a file without an extension, which says nothing.
  assert.deepEqual(observeEpisodeSegments(["chapter-02-the-r2-adapter-through-jerrys-fork"]).segments, [])
})

test("companions of a part stay documents and are named beside it", () => {
  const ep016 = [
    "part-1-hawk-a2a-council-table-issue-map.md",
    "part-1-hawk-a2a-council-table-narration.txt",
    "part-1-hawk-a2a-council-table.ogg",
    "part-1-hawk-a2a-council-table-revision-notes.md",
    "part-1-hawk-a2a-council-table-script.md",
    "part-1-hawk-a2a-council-table-source-ledger.md",
  ]
  const { segments, docs } = observeEpisodeSegments(ep016)
  assert.equal(segments.length, 1)
  assert.deepEqual(segments[0].companions, ["part-1-hawk-a2a-council-table-issue-map.md", "part-1-hawk-a2a-council-table-source-ledger.md"])
  assert.equal(docs.length, 2)
  // 048 and 028: a bare part file with no part of its stem opens nothing.
  assert.deepEqual(observeEpisodeSegments(["part-2-delivery-notes.md", "part-2-subdivision-map.md", "part-1.mp3"]).segments, [])
})

test("a chapter file without a number stays a document, and audio alone opens no chapter", () => {
  const { segments, docs } = observeEpisodeSegments([
    "chapter-02-ilex-eury-private-studio-route-script.md", "chapter-choosing-what-to-read.md", "chapter-transitions.md", "chapter-05.mp3",
  ])
  assert.deepEqual(segments.map((s) => s.id), ["chapter-02-ilex-eury-private-studio-route"])
  assert.equal(docs.length, 2)
})

test("a bare file beside a scripted chapter is kept beside it, not made a second chapter", () => {
  const { segments } = observeEpisodeSegments(["chapter-01-the-door-script.md", "chapter-01-the-door-sources.md", "chapter-01-the-door.md", "chapter-01-the-other.md"])
  assert.deepEqual(segments.map((s) => s.id), ["chapter-01-the-door", "chapter-01-the-other"])
  assert.equal(segments[0].roles.script, "chapter-01-the-door-script.md")
  assert.deepEqual(segments[0].companions, ["chapter-01-the-door-sources.md", "chapter-01-the-door.md"])
})

test("readEpisodeChapters joins the files with the manifest's records", () => {
  const manifest = {
    chapters: [
      {
        id: "chapter-03-asgo-from-code-to-package",
        title: "ASGO, from code to package",
        state: "open",
        opened_by: "miadi-tmux://mia@gaia:episode-587-mia-companion",
        opened_at: new Date("2026-12-23T03:05:48.000Z"),
        answers: "how the Assembly's launchers became one package",
        relates_to: [{ ref: "miadi-screenwalk:2612211301", relation: "opened from this screenwalk" }],
      },
      { id: "chapter-04-gone", state: "undecided" },
      { id: "not-a-chapter" },
      "chapter-05",
    ],
  }
  const chapters = readEpisodeChapters(manifest, EP596)
  assert.deepEqual(chapters.map((c) => [c.number, c.slug, c.title, c.recorded]), [
    [2, "the-r2-adapter-through-jerrys-fork", "The R2 Adapter Through Jerrys Fork", false],
    [3, "asgo-from-code-to-package", "ASGO, from code to package", true],
    [4, "gone", "Gone", true],
  ])
  assert.equal(chapters[1].opened_at, "2026-12-23T03:05:48.000Z")
  assert.deepEqual(chapters[1].files, ["chapter-03-asgo-from-code-to-package-script.md"])
  assert.deepEqual(chapters[2].files, [])
  assert.equal(chapters[2].state, undefined)
  assert.equal(readEpisodeChapters(null, EP587).length, 10)
})

test("the next number is one past the highest a file, a folder, a recording or a record carries", () => {
  assert.equal(nextChapterNumber(null, []), 1)
  assert.equal(nextChapterNumber(null, EP587), 10)
  assert.equal(nextChapterNumber({ chapters: [{ id: "chapter-04-gone" }] }, EP596), 5)
  assert.equal(nextChapterNumber(null, ["chapter-02-x-script.md"]), 3)
  assert.equal(nextChapterNumber(null, ["chapter-06.mp3", "interlude-09-x.md"]), 7)
})

test("names, slugs and titles", () => {
  assert.equal(chapterId(3, "asgo"), "chapter-03-asgo")
  assert.equal(chapterId(12), "chapter-12")
  assert.throws(() => chapterId(0))
  assert.equal(chapterScriptFile("chapter-03-asgo"), "chapter-03-asgo-script.md")
  assert.equal(chapterSlug("L’adaptateur R2, à travers le fork d'Jerry !"), "ladaptateur-r2-a-travers-le-fork-djerry")
  assert.ok(chapterSlug("a word ".repeat(40)).length <= 64)
  assert.equal(chapterTitleFromText("# Chapter 3. ASGO, from code to package\n"), "ASGO, from code to package")
  assert.equal(chapterTitleFromText("# Chapter 8 — a simple take from Iris"), "a simple take from Iris")
  assert.equal(chapterTitleFromText("# Chapter 7 · When a seat compacts: a proposal"), "When a seat compacts: a proposal")
  assert.equal(chapterTitleFromText("# Interlude 7–8 · What the screenwalk holds"), "What the screenwalk holds")
  assert.equal(chapterTitleFromText("# Interlude between chapters 7 and 8 · What the screenwalk holds"), "What the screenwalk holds")
  assert.equal(chapterTitleFromText("# Interlude"), undefined)
  assert.equal(chapterTitleFromText("## Academics"), undefined)
  assert.equal(chapterTitleFromText("# Chapter 4"), undefined)
  assert.equal(toEpisodeChapterEntry({ id: "chapter-1/../x" }), null)
})

test("segmentsNamed finds a chapter by number, padded or not, and says when two carry it", () => {
  const ids = observeEpisodeSegments(EP587).segments.map((s) => s.id)
  assert.deepEqual(segmentsNamed("chapter-9", ids), ["chapter-09-an-agent-that-holds-the-structure"])
  assert.deepEqual(segmentsNamed("chapter-08", ids), ["chapter-08-simple-take-iris", "chapter-08-the-companion-decides-on-every-wake"])
  assert.deepEqual(segmentsNamed("chapter-08-simple-take-iris", ids), ["chapter-08-simple-take-iris"])
  assert.deepEqual(segmentsNamed("chapter-10", ids), [])
  assert.deepEqual(segmentsNamed("interlude-7", ids), ["interlude-07-08-what-the-screenwalk-holds"])
})
