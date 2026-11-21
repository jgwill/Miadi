import test from "node:test"
import assert from "node:assert/strict"
import {
  SCREENWALK_QUESTIONS,
  SCREENWALK_QUESTION_VARIABLES,
  currentScreenwalkQuestions,
  renderScreenwalkQuestion,
  screenwalkQuestionAddress,
  screenwalkQuestionName,
  screenwalkQuestionProblem,
  screenwalkQuestionTemplate,
  screenwalkQuestionVariables,
} from "../dist/screenwalk-questions.js"
import { parseAddress } from "../dist/address.js"

test("thirteen questions, each named under miadi/screenwalk/question in the ceremony domain", () => {
  assert.deepEqual(
    SCREENWALK_QUESTIONS.map((q) => q.type),
    ["segments", "indigenous-values", "sources", "questions", "self-evolution", "follow-ups", "unfinished", "circle-topics", "review-references", "edit-cuts", "contributors", "concepts", "factory-sessions"],
  )
  assert.equal(screenwalkQuestionName("sources"), "miadi/screenwalk/question/sources")
  assert.equal(screenwalkQuestionAddress("sources", 1), "miadi-prompt:ceremony/miadi/screenwalk/question/sources@1")
  const parsed = parseAddress(screenwalkQuestionAddress("sources", 1))
  assert.equal(parsed.domain, "ceremony")
  assert.equal(parsed.id, "miadi/screenwalk/question/sources")
  assert.equal(parsed.version, 1)
})

test("every built-in text asks for timeframes and names only known variables", () => {
  for (const q of SCREENWALK_QUESTIONS) {
    const text = screenwalkQuestionTemplate(q)
    assert.equal(screenwalkQuestionProblem(text), null, q.type)
    for (const v of screenwalkQuestionVariables(text)) assert.ok(v in SCREENWALK_QUESTION_VARIABLES, v)
    assert.match(text, /unverified until a person checks it/)
  }
})

test("a template is refused when empty, with an unknown variable, or without timeframes", () => {
  assert.match(screenwalkQuestionProblem(" "), /empty/)
  assert.match(screenwalkQuestionProblem("{{video}} {{colour}} m:ss"), /Unknown variable: \{\{colour\}\}/)
  assert.match(screenwalkQuestionProblem("{{video}} list the sources"), /timeframes/)
})

test("rendering fills every variable and leaves no braces", () => {
  const out = renderScreenwalkQuestion(screenwalkQuestionTemplate(SCREENWALK_QUESTIONS[0]), {
    video: "https://youtube.com/watch?v=EZci9dPEMLw",
    title: "screenwalk-2611200743-001",
    duration: "20:27",
    person: "Guillaume",
  })
  assert.doesNotMatch(out, /\{\{/)
  assert.match(out, /"screenwalk-2611200743-001" \(https:\/\/youtube.com\/watch\?v=EZci9dPEMLw, 20:27\)/)
})

test("with no keys, every question answers with its built-in text", async () => {
  const all = await currentScreenwalkQuestions({ env: {} })
  assert.equal(all.length, 13)
  assert.ok(all.every((q) => q.source === "built-in" && q.version === null))
})

test("each purpose question fills a purpose list tagged with its purpose", () => {
  const purposes = SCREENWALK_QUESTIONS.filter((q) => q.registry === "purposes").map((q) => [q.type, q.purpose])
  assert.deepEqual(purposes, [["follow-ups", "follow-up"], ["unfinished", "unfinished"], ["circle-topics", "talking-circle"], ["review-references", "review-reference"], ["edit-cuts", "edit-cut"]])
})
