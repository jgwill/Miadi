import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import {
  byEpisode,
  definingSentence,
  episodeFolder,
  isRequestStage,
  REQUEST_STATE_LABEL,
  findTeaching,
  keepTeachingRequest,
  listOf,
  listTeachings,
  markTerms,
  parseTeaching,
  promptProblem,
  promptVariables,
  readTeachingRequests,
  renderPrompt,
  relatedTeachings,
  requestStates,
  resolveTeachingRef,
  splitTeaching,
  sentencesOf,
  TEACHING_CRITERIA,
  TEACHING_PROMPT_DEFAULTS,
  TEACHING_STEPS,
  teachingPromptName,
  teachingRequest,
  teachingsOf,
  termPage,
  termKey,
  termSlug,
  termsIndex,
  listStagedTeachings,
  teachingDate,
  translationsOf,
  languageName,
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

test("held lines and notes fold into their request, and a stage line's note is kept with its stage", () => {
  const dir = mkdtempSync(join(tmpdir(), "teaching-held-"))
  try {
    const made = teachingRequest({ question: "What is a draft?" }, { id: "p", name: "P" }, new Date("2026-11-18T10:00:00Z"))
    keepTeachingRequest(dir, made.request)
    const steward = { id: "s", name: "S" }
    keepTeachingRequest(dir, { request: made.request.at, at: "2026-11-18T10:01:00Z", held: { circle: "circle:1", ceremony: "c-1" }, by: steward })
    keepTeachingRequest(dir, { request: made.request.at, at: "2026-11-18T10:02:00Z", stage: "in-review", by: steward, note: "Read it against the criteria." })
    keepTeachingRequest(dir, { request: made.request.at, at: "2026-11-18T10:03:00Z", note: "The second paragraph names two ideas.", by: steward })
    keepTeachingRequest(dir, { request: "no-such-request", at: "2026-11-18T10:04:00Z", note: "orphan", by: steward })
    const [r] = readTeachingRequests(dir)
    assert.deepEqual(r.held, { circle: "circle:1", ceremony: "c-1" })
    assert.equal(r.stage, "in-review")
    assert.deepEqual(r.notes.map((n) => [n.note, n.stage ?? null]), [["Read it against the criteria.", "in-review"], ["The second paragraph names two ideas.", null]])
    assert.equal(r.notes[0].by.name, "S")
    assert.equal(requestStates([r], [])[0].state, "in-review")
    assert.ok(REQUEST_STATE_LABEL["in-review"] && REQUEST_STATE_LABEL.drafting && REQUEST_STATE_LABEL.revising)
    assert.ok(isRequestStage("revising") && !isRequestStage("approved"))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const GLOSSED = parseTeaching(
  `---
teaching: g
title: A teaching with definitions
explains: [a talking circle, a turn, the witness seat]
---

A talking circle is a place online where people and agents speak in turns. Each thing someone says there is called a turn.

Some sessions build. One watches the others, and it is the witness seat of the day.
`,
  { episode: "2026-11-07-episode-573-x", slug: "g", file: "x/teachings/g.md" },
)

test("sentencesOf cuts a paragraph at its closing marks", () => {
  assert.deepEqual(sentencesOf("One is here. Two is there! Is three? Yes"), ["One is here.", "Two is there!", "Is three?", "Yes"])
})

test("definingSentence takes the teaching's own sentence that says the term is something, else the first that says it", () => {
  assert.equal(definingSentence(GLOSSED, "a talking circle").text, "A talking circle is a place online where people and agents speak in turns.")
  assert.equal(definingSentence(GLOSSED, "a turn").text, "Each thing someone says there is called a turn.")
  const seat = definingSentence(GLOSSED, "the witness seat")
  assert.equal(seat.paragraph, 1)
  assert.equal(seat.defines, false)
  assert.equal(definingSentence(GLOSSED, "a decision code"), null)
})

test("termPage: the definition, where it is said, and the terms explained beside it", () => {
  const page = termPage([GLOSSED], "turn")
  assert.equal(page.term, "turn")
  assert.equal(page.definition.text, "Each thing someone says there is called a turn.")
  assert.equal(page.definition.teaching.slug, "g")
  assert.deepEqual(page.said.map((s) => s.paragraph), [0])
  assert.deepEqual(page.together.map((t) => t.term), ["talking circle", "witness seat"])
  assert.equal(termPage([GLOSSED], "no-such-term"), null)
})

test("every writing step reads its own prompt in the ceremonial store, and the steps that have a stage name a real one", () => {
  assert.equal(teachingPromptName("critique"), "miadi/teaching/miette-critique")
  assert.deepEqual(TEACHING_STEPS.map((s) => s.step), ["evaluate", "outline", "draft", "critique", "revise", "voice", "glossary", "media"])
  for (const s of TEACHING_STEPS) {
    assert.equal(s.prompt, teachingPromptName(s.step))
    assert.ok(s.variables.question && s.variables.language)
    if (s.stage) assert.ok(isRequestStage(s.stage))
  }
  assert.ok(TEACHING_STEPS.find((s) => s.step === "revise").variables.findings)
})

test("every step starts from a prompt that fills only the variables the step fills, and the review prompts carry the criteria", () => {
  for (const s of TEACHING_STEPS) {
    const text = TEACHING_PROMPT_DEFAULTS[s.step]
    assert.equal(promptProblem(s.step, text), null, `${s.step}: ${promptProblem(s.step, text)}`)
    assert.ok(promptVariables(text).includes("question"), s.step)
  }
  for (const step of ["draft", "critique"]) assert.ok(TEACHING_PROMPT_DEFAULTS[step].includes("C3 No metaphor"), step)
  assert.equal(TEACHING_CRITERIA.split("\n").length, 11)
  assert.match(TEACHING_CRITERIA, /C10 Whose words\./)
  assert.match(TEACHING_CRITERIA, /C11 Decided or proposed\./)
  for (const step of ["draft", "critique"]) assert.ok(TEACHING_PROMPT_DEFAULTS[step].includes("C11 Decided or proposed"), step)
  assert.ok(TEACHING_PROMPT_DEFAULTS.revise.includes("revised_on"))
  assert.match(promptProblem("critique", "Read {{draft}} and {{mood}}."), /\{\{mood\}\}/)
  assert.equal(promptProblem("critique", "  "), "The prompt is empty.")
  assert.equal(promptProblem("nope", "x"), "There is no step nope.")
})

test("renderPrompt fills each variable and says [not given] for one with no value", () => {
  assert.equal(renderPrompt("Q: {{question}} / {{about}} / {{ host }}", { question: "What is a draft?", about: " ", host: "573" }), "Q: What is a draft? / [not given] / 573")
  assert.deepEqual(promptVariables("{{a}} {{b}} {{a}}"), ["a", "b"])
})

// jgwill/Miadi#1152: a request that revises a teaching, and a teaching that names its translation.
const REVISED = TEXT.replace("voice: 09530f74-9182-4521-bed1-e0c9e85ef3d7", "language: en\nrevised_on: 2026-12-01\nrevised_for: jgwill/Miadi#1152\nrevised_from: 0a1b2c3d")
const FRENCH = `---
teaching: clore-un-cycle
title: Comment une journee de travail se termine
teacher: miette
language: FR
translates: closing-a-cycle
---

Je suis Miette.
`

test("a teaching carries when it was revised, why, and where the earlier text is", () => {
  const t = parseTeaching(REVISED, { episode: EP573, slug: "closing-a-cycle", file: "f" })
  assert.equal(t.revised_on, "2026-12-01")
  assert.equal(t.revised_for, "jgwill/Miadi#1152")
  assert.equal(t.revised_from, "0a1b2c3d")
  assert.equal(t.language, "en")
  const plain = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "f" })
  assert.equal(plain.revised_on, undefined)
  assert.equal(plain.language, undefined)
})

test("a teaching and its translation name each other from one key, and the one revised later marks the other as behind", () => {
  const en = parseTeaching(REVISED, { episode: EP573, slug: "closing-a-cycle", file: `${EP573}/teachings/closing-a-cycle.md` })
  const fr = parseTeaching(FRENCH, { episode: EP573, slug: "clore-un-cycle", file: `${EP573}/teachings/clore-un-cycle.md` })
  const other = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: `${EP44}/teachings/what-decomposition-is.md` })
  const all = [en, fr, other]
  assert.equal(fr.language, "fr")
  assert.equal(languageName("fr"), "French")
  assert.equal(languageName("oj"), "oj")
  assert.deepEqual(translationsOf(all, fr).map((x) => [x.teaching.slug, x.behind]), [["closing-a-cycle", "this"]])
  assert.deepEqual(translationsOf(all, en).map((x) => [x.teaching.slug, x.behind]), [["clore-un-cycle", "other"]])
  assert.deepEqual(translationsOf(all, other), [])
  const caughtUp = { ...fr, revised_on: "2026-12-01" }
  assert.equal(translationsOf([en, caughtUp], en)[0].behind, null)
  const neither = { ...en, revised_on: undefined }
  assert.equal(translationsOf([neither, fr], neither)[0].behind, null)
})

test("resolveTeachingRef finds a teaching by folder, by number or by its slug in the same episode", () => {
  const en = parseTeaching(TEXT, { episode: EP573, slug: "closing-a-cycle", file: "a" })
  const d = parseTeaching(FIXTURE_44, { episode: EP44, slug: "what-decomposition-is", file: "b" })
  const all = [en, d]
  assert.equal(resolveTeachingRef(all, `${EP573}/closing-a-cycle`), en)
  assert.equal(resolveTeachingRef(all, "573/closing-a-cycle"), en)
  assert.equal(resolveTeachingRef(all, "044/what-decomposition-is"), d)
  assert.equal(resolveTeachingRef(all, "closing-a-cycle"), null)
  assert.equal(resolveTeachingRef(all, "closing-a-cycle", { episode: EP573 }), en)
  assert.equal(resolveTeachingRef(all, "573/no-such"), null)
  assert.equal(resolveTeachingRef(all, "../etc/passwd"), null)
})

test("a request may revise a teaching that exists: it names it, shows it, and is answered once a stage line names the revised file", () => {
  const root = chronicle()
  try {
    const dir = join(root, EP573)
    const all = listTeachings(root)
    assert.match(teachingRequest({ question: "Q", revises: "not a ref" }, { id: "p", name: "P" }).refused, /Name the teaching to revise/)
    const made = teachingRequest({ question: "Who decides that a session ends?", revises: `${EP573}/closing-a-cycle` }, { id: "p", name: "P" }, new Date("2026-12-01T10:00:00Z"))
    assert.equal(made.request.revises, `${EP573}/closing-a-cycle`)
    assert.equal(teachingRequest({ question: "Q" }, { id: "p", name: "P" }).request.revises, undefined)
    keepTeachingRequest(dir, made.request)
    let [state] = requestStates(readTeachingRequests(dir), all)
    assert.equal(state.revising.slug, "closing-a-cycle")
    assert.equal(state.state, "owed")
    assert.equal(state.teaching, undefined)
    keepTeachingRequest(dir, { request: made.request.at, at: "2026-12-01T11:00:00Z", stage: "written", teaching: `${EP573}/closing-a-cycle` })
    ;[state] = requestStates(readTeachingRequests(dir), all)
    assert.equal(state.state, "answered")
    assert.equal(state.teaching.slug, "closing-a-cycle")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("a relayed request is kept for the person who asked elsewhere, with who kept it and where they asked", () => {
  const steward = { id: "node:agent:factory", name: "Miadi Factory" }
  const asker = { id: "node:human:g", name: "Guillaume" }
  const made = teachingRequest({ question: "new ones that might be required", relayed: { by: steward, from: "session c06e9b53, 2026-11-30T16:46:24Z" } }, asker, new Date("2026-12-01T10:00:00Z"))
  assert.equal(made.request.how, "relayed")
  assert.deepEqual(made.request.person, asker)
  assert.deepEqual(made.request.relayed, { by: steward, from: "session c06e9b53, 2026-11-30T16:46:24Z" })
  assert.match(teachingRequest({ question: "Q", relayed: { by: steward, from: "  " } }, asker).refused, /where they asked/)
  assert.match(teachingRequest({ question: "Q", relayed: { by: steward, from: "x".repeat(301) } }, asker).refused, /300/)
  assert.equal(teachingRequest({ question: "Q" }, asker).request.how, undefined)
  const root = chronicle()
  try {
    keepTeachingRequest(join(root, EP573), made.request)
    const [read] = readTeachingRequests(join(root, EP573))
    assert.equal(read.how, "relayed")
    assert.equal(read.relayed.by.name, "Miadi Factory")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test("listStagedTeachings reads the staged folders, which listTeachings leaves out, and the evaluate step names them", () => {
  const root = chronicle()
  try {
    mkdirSync(join(root, "_staging_for_new_episodes", "mail-presence", "teachings"), { recursive: true })
    writeFileSync(join(root, "_staging_for_new_episodes", "mail-presence", "teachings", "closing-a-cycle.md"), TEXT)
    writeFileSync(join(root, "_staging_for_new_episodes", "a-file.md"), TEXT)
    const staged = listStagedTeachings(root)
    assert.deepEqual(staged.map((t) => t.file), ["_staging_for_new_episodes/mail-presence/teachings/closing-a-cycle.md"])
    assert.equal(staged[0].episode, "_staging_for_new_episodes/mail-presence")
    assert.equal(staged[0].episodeNumber, undefined)
    assert.equal(listTeachings(root).some((t) => t.file.startsWith("_staging")), false)
    assert.deepEqual(listStagedTeachings(join(root, "nowhere")), [])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
  const evaluate = TEACHING_STEPS.find((s) => s.step === "evaluate")
  assert.match(evaluate.variables.candidates, /staged folders/)
  for (const name of ["evaluate", "outline", "draft"]) {
    assert.ok(TEACHING_STEPS.find((s) => s.step === name).variables.corrections, name)
    assert.ok(promptVariables(TEACHING_PROMPT_DEFAULTS[name]).includes("corrections"), name)
  }
  assert.equal(TEACHING_STEPS.find((s) => s.step === "critique").variables.corrections, undefined)
})

test("termPage dates each teaching's sentence and puts the most recent words first, whichever file changed last", () => {
  const older = parseTeaching("---\ntitle: Older\nexplains: [a session]\nasked_on: 2026-11-07\n---\n\nA session is one agent working on one task.\n", { episode: EP573, slug: "older", file: "older", modified: 900 })
  const newer = parseTeaching("---\ntitle: Newer\nexplains: [a session]\nasked_on: 2026-11-30\n---\n\nA session is one agent working in one terminal.\n", { episode: EP44, slug: "newer", file: "newer", modified: 100 })
  const revised = { ...older, revised_on: "2026-12-01" }
  assert.equal(teachingDate(older), "2026-11-07")
  assert.equal(teachingDate(revised), "2026-12-01")
  assert.equal(teachingDate({}), "")
  let page = termPage([older, newer], "session")
  assert.deepEqual(page.definitions.map((d) => [d.teaching.slug, d.date, d.defines]), [["newer", "2026-11-30", true], ["older", "2026-11-07", true]])
  assert.equal(page.definition.teaching.slug, "newer")
  assert.deepEqual(page.said.map((s) => [s.teaching.slug, s.date]), [["newer", "2026-11-30"], ["older", "2026-11-07"]])
  page = termPage([revised, newer], "session")
  assert.equal(page.definition.teaching.slug, "older")
  assert.equal(page.definition.date, "2026-12-01")
})
