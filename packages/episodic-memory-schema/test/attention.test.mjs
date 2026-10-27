import assert from "node:assert/strict"
import test from "node:test"

import {
  KNOWLEDGE_FOCUS_CRITERIA,
  KNOWLEDGE_FOCUS_CRITERION_IDS,
  isKnowledgeFocusCriterion,
  knowledgeFocusVerdict,
  parseAttentionStore,
  serializeAttentionStore,
  toAttentionItem,
  toKnowledgeFocusAnswers,
} from "../dist/index.js"

const OLDER = {
  id: "d1-consent-render",
  question: "Should the consent line render on the room page?",
  unlocks: "the room's first public turn",
  asked: "2026-08-15",
  state: "open",
  depth: ["jgwill/Miadi#615"],
}

const ALL_HOLD = {
  "relational-responsibility": { holds: true, reason: "only he can say what the room shows" },
  "epistemic-worth": { holds: true },
  "intentional-attention": { holds: true },
  "output-optimisation-excluded": { holds: true },
}

test("an item written before 0.17.0 reads back with no for and no focus key", () => {
  const item = toAttentionItem(OLDER)
  assert.equal("for" in item, false)
  assert.equal("focus" in item, false)
  assert.equal(item.question, OLDER.question)
  assert.deepEqual(parseAttentionStore(serializeAttentionStore([item])).items, [item])
})

test("an item names whom it is for, trimmed; a blank or non-string for is dropped", () => {
  assert.equal(toAttentionItem({ ...OLDER, for: "  William " }).for, "William")
  assert.equal(toAttentionItem({ ...OLDER, for: "`mino-261019-inventory`" }).for, "`mino-261019-inventory`")
  assert.equal("for" in toAttentionItem({ ...OLDER, for: "   " }), false)
  assert.equal("for" in toAttentionItem({ ...OLDER, for: 7 }), false)
})

test("for and focus survive a serialize and parse round trip", () => {
  const item = toAttentionItem({ ...OLDER, for: "William", focus: ALL_HOLD })
  const back = parseAttentionStore(serializeAttentionStore([item])).items[0]
  assert.equal(back.for, "William")
  assert.deepEqual(back.focus, ALL_HOLD)
})

test("the four Knowledge Focus Ethics criteria, each with a question an agent answers", () => {
  assert.deepEqual([...KNOWLEDGE_FOCUS_CRITERION_IDS], [
    "relational-responsibility",
    "epistemic-worth",
    "intentional-attention",
    "output-optimisation-excluded",
  ])
  for (const c of KNOWLEDGE_FOCUS_CRITERIA) {
    assert.ok(c.label && c.question.endsWith("?"), c.id)
  }
  assert.ok(isKnowledgeFocusCriterion("epistemic-worth"))
  assert.ok(!isKnowledgeFocusCriterion("output-optimisation"))
})

test("the verdict admits an item only when all four are answered and hold", () => {
  assert.deepEqual(knowledgeFocusVerdict(ALL_HOLD), { admit: true, unanswered: [], failing: [] })

  const invented = { ...ALL_HOLD, "relational-responsibility": { holds: false, reason: "the chart already answers it" } }
  assert.deepEqual(knowledgeFocusVerdict(invented), { admit: false, unanswered: [], failing: ["relational-responsibility"] })

  const partial = { "epistemic-worth": { holds: true }, "output-optimisation-excluded": { holds: false } }
  assert.deepEqual(knowledgeFocusVerdict(partial), {
    admit: false,
    unanswered: ["relational-responsibility", "intentional-attention"],
    failing: ["output-optimisation-excluded"],
  })

  assert.deepEqual(knowledgeFocusVerdict(undefined).unanswered, [...KNOWLEDGE_FOCUS_CRITERION_IDS])
  assert.equal(knowledgeFocusVerdict(null).admit, false)
})

test("the focus reader keeps known criteria with a boolean holds and drops the rest", () => {
  const raw = {
    "epistemic-worth": { holds: true, reason: "  " },
    "intentional-attention": { holds: "yes" },
    "raw-output": { holds: true },
    "relational-responsibility": null,
  }
  assert.deepEqual(toKnowledgeFocusAnswers(raw), { "epistemic-worth": { holds: true } })
  assert.equal(toKnowledgeFocusAnswers({ unknown: { holds: true } }), undefined)
  assert.equal(toKnowledgeFocusAnswers([]), undefined)
  assert.equal(toKnowledgeFocusAnswers("all hold"), undefined)
  assert.equal("focus" in toAttentionItem({ ...OLDER, focus: { bogus: { holds: true } } }), false)
})
