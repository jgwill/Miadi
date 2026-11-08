import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import {
  byEpisode,
  episodeFolder,
  isRequestStage,
  REQUEST_STATE_LABEL,
  findTeaching,
  keepTeachingRequest,
  listOf,
  listTeachings,
  markTerms,
  parseTeaching,
  readTeachingRequests,
  relatedTeachings,
  requestStates,
  splitTeaching,
  teachingRequest,
  teachingsOf,
  termKey,
  termSlug,
  termsIndex,
} from "../dist/index.js"

const TEXT = `---
teaching: closing-a-cycle
title: How a day of work ends in the factory
teacher: miette
answers: How am I asked to give feedback?
explains: [an episode, a talking circle, a ceremony]
voice: 09530f74-9182-4521-bed1-e0c9e85ef3d7
---

I am Miette. I will explain
how a day of work ends.

An episode is a folder with a number.
`

// A fixture only: the teaching on decomposition is the seat's to write, in Episode 44, after this work merges.
const EP44 = "2026-06-10-episode-044-teaching-academic-foundations-of-miaco"
const FIXTURE_44 = `---
teaching: what-decomposition-is
title: Fixture: a teaching on decomposition
teacher: miette
explains: [decomposition, an episode, the circle of reading]
request: 2026-11-07T10:00:00.000Z
---

Fixture body. Decomposition is named here, and the episode too.
`

const EP573 = "2026-11-07-episode-573-closing-a-cycle"

function chronicle() {
  const root = mkdtempSync(join(tmpdir(), "teachings-"))
  mkdirSync(join(root, EP573, "teachings"), { recursive: true })
  writeFileSync(join(root, EP573, "teachings", "closing-a-cycle.md"), TEXT)
  mkdirSync(join(root, EP44, "teachings"), { recursive: true })
  writeFileSync(join(root, EP44, "teachings", "what-decomposition-is.md"), FIXTURE_44)
  return root
}

test("splitTeaching reads key: value lines and joins each paragraph's lines", () => {
  const { fields, paragraphs } = splitTeaching(TEXT)
  assert.equal(fields.teacher, "miette")
  assert.deepEqual(paragraphs, ["I am Miette. I will explain how a day of work ends.", "An episode is a folder with a number."])
})

test("listOf accepts brackets or a bare list", () => {
  assert.deepEqual(listOf("[a, b , c]"), ["a", "b", "c"])
  assert.deepEqual(listOf("a,b"), ["a", "b"])
  assert.deepEqual(listOf(undefined), [])
})

test("parseTeaching refuses a file with no title, and a slug that does not match its key", () => {
  assert.equal(parseTeaching("no front matter\n", { episode: "e", slug: "x", file: "f" }), null)
  assert.equal(parseTeaching(TEXT, { episode: "e", slug: "other", file: "f" }), null)
  const t = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "f" })
  assert.equal(t.episodeNumber, 573)
  assert.deepEqual(t.explains, ["an episode", "a talking circle", "a ceremony"])
  assert.equal(t.voice, "09530f74-9182-4521-bed1-e0c9e85ef3d7")
  assert.equal(t.request, undefined)
  assert.equal(parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "f" }).request, "2026-11-07T10:00:00.000Z")
})

test("listTeachings reads only <episode>/teachings/*.md, and findTeaching finds by number or folder", () => {
  const root = chronicle()
  try {
    writeFileSync(join(root, EP573, "teachings", "Not A Slug.md"), TEXT)
    writeFileSync(join(root, EP573, "teachings", "requests.jsonl"), "")
    mkdirSync(join(root, "_staging_for_new_episodes", "teachings"), { recursive: true })
    writeFileSync(join(root, "_staging_for_new_episodes", "teachings", "closing-a-cycle.md"), TEXT)
    symlinkSync(join(root, EP573, "teachings", "closing-a-cycle.md"), join(root, EP573, "teachings", "linked.md"))
    const all = listTeachings(root)
    assert.deepEqual(all.map((t) => t.file).sort(), [`${EP44}/teachings/what-decomposition-is.md`, `${EP573}/teachings/closing-a-cycle.md`])
    assert.equal(findTeaching(root, 573, "closing-a-cycle")?.slug, "closing-a-cycle")
    assert.equal(findTeaching(root, EP573, "closing-a-cycle")?.slug, "closing-a-cycle")
    assert.equal(findTeaching(root, "044", "what-decomposition-is")?.episodeNumber, 44)
    assert.equal(findTeaching(root, 572, "closing-a-cycle"), null)
    assert.equal(findTeaching(root, 573, "../x"), null)
    assert.deepEqual(listTeachings(join(root, "missing")), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("episodeFolder and teachingsOf read one folder, never the chronicle", () => {
  const root = chronicle()
  try {
    assert.equal(episodeFolder(root, 44), EP44)
    assert.equal(episodeFolder(root, "0573"), EP573)
    assert.equal(episodeFolder(root, EP573), EP573)
    assert.equal(episodeFolder(root, `${EP573}/../${EP44}`), null)
    assert.equal(episodeFolder(root, "not-an-episode"), null)
    assert.equal(episodeFolder(root, 9999), null)
    assert.deepEqual(
      teachingsOf(root, 573).map((t) => t.slug),
      ["closing-a-cycle"],
    )
    assert.deepEqual(teachingsOf(root, 9999), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("termKey drops the article, termSlug makes an anchor, termsIndex groups teachings under one term", () => {
  assert.equal(termKey("An Episode"), "episode")
  assert.equal(termKey("the  witness   seat"), "witness seat")
  assert.equal(termKey("makes sense"), "makes sense")
  assert.equal(termSlug("a talking circle"), "talking-circle")
  assert.equal(termSlug("does not make sense"), "does-not-make-sense")
  const a = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "a", modified: 2 })
  const b = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "b", modified: 1 })
  const index = termsIndex([b, a])
  assert.deepEqual(
    index.map((e) => e.term),
    ["ceremony", "circle of reading", "decomposition", "episode", "talking circle"],
  )
  const episode = index.find((e) => e.term === "episode")
  assert.deepEqual(episode.teachings.map((t) => t.slug), ["closing-a-cycle", "what-decomposition-is"])
  assert.equal(episode.slug, "episode")
  assert.deepEqual(termsIndex([]), [])
})

test("markTerms marks the first occurrence of each term, longest first, on word boundaries, once per page", () => {
  const terms = ["an episode", "a talking circle", "a circle", "a turn"]
  const parts = markTerms("Each thing lives in an episode. A talking circle keeps turns; the episodes return.", terms)
  assert.deepEqual(parts, [
    { text: "Each thing lives in an " },
    { text: "episode", term: "episode" },
    { text: ". A " },
    { text: "talking circle", term: "talking circle" },
    { text: " keeps " },
    { text: "turns", term: "turn" },
    { text: "; the episodes return." },
  ])
  // `return` holds `turn` and is not a turn; `circle` inside `talking circle` is not a second mark.
  assert.equal(parts.filter((p) => p.term === "circle").length, 0)
  // A page passes the same set through the paragraphs, so a term marked once is plain afterwards.
  const marked = new Set()
  markTerms("An episode first.", ["an episode"], marked)
  assert.deepEqual(markTerms("An episode again.", ["an episode"], marked), [{ text: "An episode again." }])
  assert.deepEqual(markTerms("Nothing here.", terms), [{ text: "Nothing here." }])
  assert.deepEqual(markTerms("", terms), [])
})

test("byEpisode groups teachings under the episode that produced them, the episode with the newest teaching first", () => {
  const a = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "a", modified: 3 })
  const b = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "b", modified: 5 })
  const c = parseTeaching(TEXT.replace("teaching: closing-a-cycle", "teaching: a-sibling"), { episode: EP573, slug: "a-sibling", file: "c", modified: 1 })
  const groups = byEpisode([a, c, b])
  assert.deepEqual(
    groups.map((g) => [g.episodeNumber, g.teachings.map((t) => t.slug)]),
    [
      [44, ["what-decomposition-is"]],
      [573, ["closing-a-cycle", "a-sibling"]],
    ],
  )
  assert.deepEqual(byEpisode([]), [])
})

test("relatedTeachings puts the same episode first, then shared terms, and never the teaching itself", () => {
  const a = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "a", modified: 3 })
  const b = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "b", modified: 2 })
  const c = parseTeaching(TEXT.replace("teaching: closing-a-cycle", "teaching: a-sibling").replace("explains: [an episode, a talking circle, a ceremony]", "explains: [a release]"), { episode: EP573, slug: "a-sibling", file: "c", modified: 1 })
  const d = parseTeaching(TEXT.replace("teaching: closing-a-cycle", "teaching: far").replace("explains: [an episode, a talking circle, a ceremony]", "explains: [a mission]"), { episode: "2026-01-01-episode-001-far", slug: "far", file: "d", modified: 0 })
  assert.deepEqual(relatedTeachings([a, b, c, d], a).map((t) => t.slug), ["a-sibling", "what-decomposition-is"])
  assert.deepEqual(relatedTeachings([a, b, c, d], d), [])
  assert.deepEqual(relatedTeachings([a, b, c], b, 1).map((t) => t.slug), ["closing-a-cycle"])
})

test("teachingRequest keeps the question exact and refuses what is empty or too long", () => {
  const person = { id: "node:human:1", name: "Guillaume" }
  assert.ok("refused" in teachingRequest({ question: "  " }, person))
  assert.ok("refused" in teachingRequest({ question: "x".repeat(4001) }, person))
  const r = teachingRequest({ question: "  What is a plot thread?  ", about: "miadi-chronicle://572, miadi-review://abc" }, person, new Date("2026-11-07T00:00:00Z"))
  assert.equal(r.request.question, "  What is a plot thread?  ")
  assert.deepEqual(r.request.about, ["miadi-chronicle://572", "miadi-review://abc"])
  assert.equal(r.request.at, "2026-11-07T00:00:00.000Z")
})

test("keepTeachingRequest appends one line, and readTeachingRequests folds said lines into their request", () => {
  const dir = mkdtempSync(join(tmpdir(), "teachings-ep-"))
  try {
    const { request } = teachingRequest({ question: "What is a wampum belt?" }, { id: "p", name: "P" }, new Date("2026-11-07T10:00:00Z"))
    const file = keepTeachingRequest(dir, request)
    keepTeachingRequest(dir, { ...request, at: "2026-11-07T11:00:00.000Z", question: "second" })
    keepTeachingRequest(dir, { said: request.at, at: "2026-11-07T10:00:05.000Z", circle: { state: "spoken", ceremony: "miadi-ceremony:c", entry: "e1" } })
    keepTeachingRequest(dir, { said: "2026-11-07T11:00:00.000Z", at: "2026-11-07T11:00:03.000Z", circle: { state: "owed", reason: "The wheel did not answer in time." } })
    writeFileSync(file, `${readFileSync(file, "utf8")}not json\n{"said":"nobody","at":"x","circle":{"state":"spoken"}}\n{"other":1}\n`)
    const read = readTeachingRequests(dir)
    assert.equal(readFileSync(file, "utf8").split("\n").filter(Boolean).length, 7)
    assert.deepEqual(read.map((r) => r.question), ["What is a wampum belt?", "second"])
    assert.deepEqual(read[0].circle, { state: "spoken", ceremony: "miadi-ceremony:c", entry: "e1" })
    assert.equal(read[1].circle.state, "owed")
    assert.equal(read[0].stage, undefined)
    assert.deepEqual(readTeachingRequests(join(dir, "missing")), [])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("stage lines fold into their request: stage, host and the teaching written (S7)", () => {
  const dir = mkdtempSync(join(tmpdir(), "teachings-ep-"))
  try {
    const { request } = teachingRequest({ question: "What is decomposition?" }, { id: "p", name: "P" }, new Date("2026-11-07T10:00:00Z"))
    keepTeachingRequest(dir, request)
    keepTeachingRequest(dir, { request: request.at, at: "2026-11-07T10:05:00.000Z", stage: "evaluating", by: { id: "agent:mino", name: "Mino" } })
    assert.equal(readTeachingRequests(dir)[0].stage, "evaluating")
    keepTeachingRequest(dir, { request: request.at, at: "2026-11-07T10:06:00.000Z", stage: "host-found", host: EP44, note: "Episode 44 teaches decomposition." })
    keepTeachingRequest(dir, { request: request.at, at: "2026-11-07T10:07:00.000Z", stage: "not-a-stage" })
    keepTeachingRequest(dir, { request: "nobody", at: "2026-11-07T10:08:00.000Z", stage: "written" })
    let [r] = readTeachingRequests(dir)
    assert.equal(r.stage, "host-found")
    assert.equal(r.host, EP44)
    assert.equal(r.written, undefined)
    keepTeachingRequest(dir, { request: request.at, at: "2026-11-07T10:09:00.000Z", stage: "written", teaching: `${EP44}/what-decomposition-is` })
    ;[r] = readTeachingRequests(dir)
    assert.equal(r.stage, "written")
    assert.equal(r.host, EP44)
    assert.equal(r.written, `${EP44}/what-decomposition-is`)
    assert.ok(isRequestStage("spoken"))
    assert.ok(!isRequestStage("asked"))
    for (const state of ["owed", "heard", "evaluating", "host-found", "episode-proposed", "written", "spoken", "answered"]) assert.ok(REQUEST_STATE_LABEL[state])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("requestStates: answered by a teaching's request key, heard by the circle, or owed; newest first", () => {
  const person = { id: "p", name: "P" }
  const answered = { ...teachingRequest({ question: "What is decomposition?" }, person, new Date("2026-11-07T10:00:00Z")).request, circle: { state: "spoken", ceremony: "c", entry: "e" } }
  const heard = { ...teachingRequest({ question: "What is a release?" }, person, new Date("2026-11-07T12:00:00Z")).request, circle: { state: "spoken", ceremony: "c", entry: "e2" } }
  const owed = { ...teachingRequest({ question: "What is a mission?" }, person, new Date("2026-11-07T11:00:00Z")).request, circle: { state: "owed", reason: "r" } }
  const unsaid = teachingRequest({ question: "What is a plot thread?" }, person, new Date("2026-11-07T13:00:00Z")).request
  const evaluating = { ...teachingRequest({ question: "What is a belt?" }, person, new Date("2026-11-07T09:00:00Z")).request, circle: { state: "spoken", ceremony: "c", entry: "e3" }, stage: "evaluating" }
  const hosted = { ...teachingRequest({ question: "What is a wall?" }, person, new Date("2026-11-07T08:00:00Z")).request, stage: "host-found", host: "2026-11-01-episode-568-x" }
  const writtenByRef = { ...teachingRequest({ question: "What is decomposition, again?" }, person, new Date("2026-11-07T07:00:00Z")).request, stage: "written", written: `${EP44}/what-decomposition-is` }
  const writtenElsewhere = { ...teachingRequest({ question: "What is a seat?" }, person, new Date("2026-11-07T06:00:00Z")).request, stage: "written", written: "2026-11-08-episode-574-x/what-a-seat-is" }
  const t44 = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "f" })
  const states = requestStates([answered, owed, heard, unsaid, evaluating, hosted, writtenByRef, writtenElsewhere], [t44])
  assert.deepEqual(
    states.map((s) => [s.question, s.state, s.teaching?.slug]),
    [
      ["What is a plot thread?", "owed", undefined],
      ["What is a release?", "heard", undefined],
      ["What is a mission?", "owed", undefined],
      ["What is decomposition?", "answered", "what-decomposition-is"],
      ["What is a belt?", "evaluating", undefined],
      ["What is a wall?", "host-found", undefined],
      ["What is decomposition, again?", "answered", "what-decomposition-is"],
      ["What is a seat?", "written", undefined],
    ],
  )
  assert.equal(states[5].host, "2026-11-01-episode-568-x")
  assert.deepEqual(requestStates([], []), [])
})

// ── answers to a teaching, paragraph by paragraph ──
import { answersFile as _answersFile, keepParagraphAnswer, paragraphAnswer, readParagraphAnswers, tallyAnswers } from "../dist/index.js"

test("paragraphAnswer refuses a paragraph outside the teaching, an unknown stance and a long note, and keeps the note exact", () => {
  const t = { slug: "closing-a-cycle", paragraphs: ["First paragraph.", "Second paragraph."] }
  const p = { id: "p1", name: "Guillaume" }
  assert.ok("refused" in paragraphAnswer({ paragraph: 2, stance: "makes-sense" }, t, p))
  assert.ok("refused" in paragraphAnswer({ paragraph: 1.5, stance: "makes-sense" }, t, p))
  assert.ok("refused" in paragraphAnswer({ paragraph: 0, stance: "maybe" }, t, p))
  assert.ok("refused" in paragraphAnswer({ paragraph: 0, stance: "makes-sense", note: "x".repeat(2001) }, t, p))
  const made = paragraphAnswer({ paragraph: 1, stance: "does-not-make-sense", note: "  what is a turn?  ", how: "dictated" }, t, p, new Date("2026-11-07T00:00:00Z"))
  assert.equal(made.answer.note, "  what is a turn?  ")
  assert.equal(made.answer.quote, "Second paragraph.")
  assert.equal(made.answer.how, "dictated")
})

test("answers are kept beside the teaching, folded with what the circle said, and tallied by the latest answer per person", () => {
  const dir = mkdtempSync(join(tmpdir(), "teaching-answers-"))
  try {
    const t = { slug: "closing-a-cycle", paragraphs: ["First paragraph.", "Second paragraph."] }
    const a = { id: "a", name: "A" }
    const b = { id: "b", name: "B" }
    const one = paragraphAnswer({ paragraph: 0, stance: "does-not-make-sense", note: "unclear" }, t, a, new Date("2026-11-07T01:00:00Z")).answer
    keepParagraphAnswer(dir, t.slug, one)
    keepParagraphAnswer(dir, t.slug, { said: one.at, at: "2026-11-07T01:00:01Z", circle: { state: "spoken", ceremony: "miadi-ceremony:c", entry: "e" } })
    keepParagraphAnswer(dir, t.slug, paragraphAnswer({ paragraph: 0, stance: "makes-sense" }, t, a, new Date("2026-11-07T02:00:00Z")).answer)
    keepParagraphAnswer(dir, t.slug, paragraphAnswer({ paragraph: 0, stance: "does-not-make-sense", note: "why?" }, t, b, new Date("2026-11-07T03:00:00Z")).answer)
    writeFileSync(_answersFile(dir, t.slug), readFileSync(_answersFile(dir, t.slug), "utf8") + "not json\n")
    const answers = readParagraphAnswers(dir, t.slug)
    assert.equal(answers.length, 3)
    assert.equal(answers[0].circle.state, "spoken")
    const [first, second] = tallyAnswers(answers, t.paragraphs, "a")
    assert.equal(first.makesSense, 1)
    assert.equal(first.doesNotMakeSense, 1)
    assert.equal(first.mine, "makes-sense")
    assert.deepEqual(first.notes.map((n) => n.note), ["why?"])
    assert.equal(second.makesSense + second.doesNotMakeSense, 0)
    const revised = tallyAnswers(answers, ["First paragraph, revised.", "Second paragraph."], "a")
    assert.equal(revised[0].makesSense + revised[0].doesNotMakeSense, 0)
    assert.equal(revised[0].earlier, 2)
    assert.equal(revised[0].mine, undefined)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
