// An agent's suggestion is a separate record, and the author decides on it.
import { test } from "node:test"
import assert from "node:assert/strict"
import { DeskError, decideSuggestion, proposeSuggestion, validateDesk, validateDeskChange } from "../dist/index.js"
import { AUTHOR, SUGGESTED, TRACE_120, sampleDesk } from "./fixtures.mjs"

const proposal = (over = {}) => ({
  id: "sugg-2",
  surface: "spark",
  text: "An abandoned room holds an unresolved agent dialogue.",
  by: "agent:backstage",
  at: "2026-10-15T11:00:00-04:00",
  sources: [{ address: TRACE_120, claimStatus: "interpreted" }],
  ...over,
})

test("accepting makes the suggestion a prompt beside a new card; no revision carries its text", () => {
  const desk = sampleDesk()
  const card = desk.cards.find((c) => c.id === "question-1")
  assert.deepEqual(card.promptedBy, ["sugg-obs-17"])
  assert.equal(card.surface, "question")
  assert.ok(desk.cards.every((c) => c.revisions.every((r) => r.text !== SUGGESTED)))
  const s = desk.suggestions[0]
  assert.equal(s.text, SUGGESTED)
  assert.deepEqual(s.decisions.map((d) => [d.kind, d.by, d.cardId]), [["accepted", AUTHOR, "question-1"]])
})

test("declining and leaving unresolved append decisions and touch no card", () => {
  const before = proposeSuggestion(sampleDesk(), proposal())
  for (const kind of ["declined", "unresolved"]) {
    const after = decideSuggestion(before, "sugg-2", { kind, at: "2026-10-15T11:05:00-04:00" })
    assert.deepEqual(after.cards, before.cards)
    assert.equal(after.suggestions[1].decisions.at(-1).kind, kind)
    assert.deepEqual(validateDeskChange(before, after).errors, [])
  }
})

test("a later decision is appended; the earlier one stays", () => {
  let desk = proposeSuggestion(sampleDesk(), proposal())
  desk = decideSuggestion(desk, "sugg-2", { kind: "unresolved", at: "2026-10-15T11:05:00-04:00" })
  const before = desk
  const after = decideSuggestion(desk, "sugg-2", { kind: "accepted", cardId: "take-1", at: "2026-10-15T11:10:00-04:00" })
  assert.deepEqual(after.suggestions[1].decisions.map((d) => d.kind), ["unresolved", "accepted"])
  assert.deepEqual(validateDeskChange(before, after).errors, [])

  const rewritten = structuredClone(after)
  rewritten.suggestions[1].decisions[0].kind = "declined"
  assert.ok(validateDeskChange(after, rewritten).errors.some((e) => e.code === "decision_overwritten"))
})

test("Pto2's accept path, the agent's text written as the author's, is refused", () => {
  const desk = sampleDesk()
  desk.cards.find((c) => c.id === "question-1").revisions.push({ n: 2, text: SUGGESTED, at: "2026-10-15T09:13:00-04:00" })
  const r = validateDesk(desk)
  assert.deepEqual(r.errors.map((e) => e.code), ["agent_text_as_author_text"])
})

test("an agent repeating the author's earlier words is not flagged", () => {
  const desk = proposeSuggestion(sampleDesk(), proposal({ id: "echo-1", surface: "spark", text: "Who decides when research becomes fiction? I do, at this desk." }))
  assert.deepEqual(validateDesk(desk).errors, [])
})

test("only the author decides", () => {
  const desk = sampleDesk()
  desk.suggestions[0].decisions[0].by = "agent:ep120-outside-perspective"
  assert.ok(validateDesk(desk).errors.some((e) => e.code === "decision_not_by_author"))
})

test("what the agent proposed stays as proposed", () => {
  const before = sampleDesk()
  const after = structuredClone(before)
  after.suggestions[0].text = "A softer question."
  assert.ok(validateDeskChange(before, after).errors.some((e) => e.code === "suggestion_overwritten"))
})

test("an agent proposes a question or a spark, with a source, undecided", () => {
  const desk = sampleDesk()
  assert.throws(() => proposeSuggestion(desk, proposal({ surface: "scene" })), (e) => e instanceof DeskError && e.code === "invalid_suggestion")
  assert.throws(() => proposeSuggestion(desk, proposal({ sources: [] })), (e) => e instanceof DeskError && e.code === "invalid_suggestion")
  assert.throws(() => proposeSuggestion(desk, { ...proposal(), decisions: [] }), (e) => e instanceof DeskError && e.code === "invalid_suggestion")
  assert.throws(
    () => proposeSuggestion(desk, proposal({ sources: [{ address: "https://github.com/jgwill/Miadi/issues/754" }] })),
    (e) => e instanceof DeskError && e.code === "invalid_address",
  )

  const raw = sampleDesk()
  raw.suggestions.push({ ...proposal({ surface: "scene", sources: [] }) })
  const codes = validateDesk(raw).errors.map((e) => e.code)
  assert.ok(codes.includes("invalid_value"))
  assert.ok(codes.includes("suggestion_without_source"))
})

test("a suggestion's sources, rationale and uncertainty stay as proposed (review F6)", () => {
  const before = sampleDesk()
  for (const change of [
    (s) => { s.sources = [{ address: "miadi-chronicle:120" }] },
    (s) => { s.rationale = "A different reason." },
    (s) => { delete s.uncertainty },
  ]) {
    const after = structuredClone(before)
    change(after.suggestions[0])
    assert.ok(validateDeskChange(before, after).errors.some((e) => e.code === "suggestion_overwritten"))
  }
})

test("an acceptance can make a Creative prompt version instead of a card, and be taken back", async () => {
  const { standingDecision } = await import("../dist/index.js")
  let desk = proposeSuggestion(sampleDesk(), proposal({ id: "group-check" }))
  const before = desk
  desk = decideSuggestion(desk, "group-check", { kind: "accepted", at: "2026-10-21T10:00:00-04:00", promptName: "miadiDesk-ep120-261021-check" })
  assert.equal(desk.cards.length, before.cards.length, "no card is made")
  assert.deepEqual(standingDecision(desk.suggestions[1]), { kind: "accepted", by: AUTHOR, at: "2026-10-21T10:00:00-04:00", promptName: "miadiDesk-ep120-261021-check" })
  assert.deepEqual(validateDeskChange(before, desk).errors, [])

  // the version arrives: a later acceptance names it
  const made = decideSuggestion(desk, "group-check", { kind: "accepted", at: "2026-10-21T10:01:00-04:00", promptName: "miadiDesk-ep120-261021-check", prompt: "miadi-tracing:creative/prompt/miadiDesk-ep120-261021-check@1" })
  assert.deepEqual(validateDeskChange(desk, made).errors, [])

  const back = decideSuggestion(made, "group-check", { kind: "withdrawn", at: "2026-10-21T11:00:00-04:00" })
  const last = standingDecision(back.suggestions[1])
  assert.deepEqual([last.kind, last.promptName, last.prompt], ["withdrawn", "miadiDesk-ep120-261021-check", "miadi-tracing:creative/prompt/miadiDesk-ep120-261021-check@1"])
  assert.equal(back.suggestions[1].decisions.length, 3, "the acceptance stays in the record")
  assert.deepEqual(validateDeskChange(made, back).errors, [])

  // which version an acceptance made is not rewritten by a later save
  const moved = structuredClone(made)
  moved.suggestions[1].decisions[1].prompt = "miadi-tracing:creative/prompt/miadiDesk-ep120-261021-check@7"
  assert.deepEqual(validateDeskChange(made, moved).errors.map((e) => e.code), ["decision_overwritten"])
})

test("only an acceptance is taken back, and a decision's prompt is a Creative version", () => {
  const desk = proposeSuggestion(sampleDesk(), proposal({ id: "group-x" }))
  assert.throws(() => decideSuggestion(desk, "group-x", { kind: "withdrawn", at: "2026-10-21T11:00:00-04:00" }), (e) => e instanceof DeskError)
  const raw = structuredClone(desk)
  raw.suggestions[1].decisions = [{ kind: "withdrawn", by: AUTHOR, at: "2026-10-21T11:00:00-04:00" }]
  assert.ok(validateDesk(raw).errors.some((e) => e.code === "withdrawn_without_acceptance"))
  raw.suggestions[1].decisions = [{ kind: "accepted", by: AUTHOR, at: "2026-10-21T11:00:00-04:00", promptName: "p", prompt: "miadi-tracing:ceremony/prompt/p@1" }]
  assert.ok(validateDesk(raw).errors.some((e) => e.code === "invalid_address"), "a Ceremonial prompt is not what an acceptance makes")
  raw.suggestions[1].decisions = [{ kind: "accepted", by: AUTHOR, at: "2026-10-21T11:00:00-04:00" }]
  assert.ok(validateDesk(raw).errors.some((e) => e.code === "missing_field"), "an acceptance names a card or a prompt")
})
