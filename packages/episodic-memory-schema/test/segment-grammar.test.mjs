import assert from "node:assert/strict"
import test from "node:test"

import {
  classifyEpisodeFile,
  observeEpisodeSegments,
  segmentKeyFromStem,
} from "../dist/index.js"

test("classifies mains, ordered segments, docs, and audio", () => {
  const model = observeEpisodeSegments([
    "script.md",
    "narration.txt",
    "revision-notes.md",
    "chapter-01-script.md",
    "chapter-01-narration.md",
    "chapter-01.mp3",
    "interlude-02-script.md",
    "part-03-the-turn-script.md",
    "episode.mp3",
    "source-ledger.md",
    "README.md",
    "cover.png", // ignored (not text/audio)
  ])

  assert.equal(model.mains.script, "script.md")
  assert.equal(model.mains.narration, "narration.txt")
  assert.equal(model.mains.narrationIsMarkdown, false)
  assert.equal(model.mains.revision, "revision-notes.md")

  assert.deepEqual(
    model.segments.map((s) => s.id),
    ["chapter-01", "interlude-02", "part-03-the-turn"],
  )
  const chapter = model.segments[0]
  assert.equal(chapter.kind, "chapter")
  assert.equal(chapter.label, "Chapter 1")
  assert.equal(chapter.roles.script, "chapter-01-script.md")
  assert.equal(chapter.roles.narration, "chapter-01-narration.md")
  assert.equal(chapter.narrationIsMarkdown, true)
  assert.deepEqual(chapter.audio.map((a) => a.file), ["chapter-01.mp3"])

  // part label carries a titleized tail
  assert.equal(model.segments[2].label, "Part 3 · The Turn")

  // full-episode audio sorts first and is marked primary
  assert.equal(model.audio[0].file, "episode.mp3")
  assert.equal(model.audio[0].primary, true)
  assert.equal(model.audio[0].label, "Full episode")

  // docs use the DOC_LABELS map and sort by label
  assert.deepEqual(model.docs.map((d) => d.label), ["README", "Source Ledger"])
})

test("classifyEpisodeFile and segmentKeyFromStem are exported building blocks", () => {
  assert.deepEqual(classifyEpisodeFile("chapter-01-script.md"), {
    role: "script",
    stem: "chapter-01",
    file: "chapter-01-script.md",
    ext: ".md",
  })
  assert.equal(classifyEpisodeFile("cover.png"), null)
  assert.deepEqual(segmentKeyFromStem("interlude-2"), {
    kind: "interlude",
    order: 2,
    label: "Interlude 2",
  })
  assert.equal(segmentKeyFromStem("nope"), null)
})

test("accepts snapshot entries carrying relativePath and keys by basename", () => {
  const model = observeEpisodeSegments([
    { relativePath: "2026-06-10-episode-044/script.md" },
    { relativePath: "2026-06-10-episode-044/chapter-01-script.md" },
    { relativePath: "2026-06-10-episode-044/chapter-01.ogg" },
  ])
  assert.equal(model.mains.script, "script.md")
  assert.equal(model.segments[0].id, "chapter-01")
  assert.deepEqual(model.segments[0].audio.map((a) => a.file), ["chapter-01.ogg"])
})

test("is deterministic regardless of input order", () => {
  const files = ["part-02-b.mp3", "chapter-01-script.md", "episode.ogg", "interlude-01-narration.txt"]
  const forward = observeEpisodeSegments(files)
  const reversed = observeEpisodeSegments([...files].reverse())
  assert.deepEqual(forward, reversed)
})
