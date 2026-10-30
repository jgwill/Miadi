// The frame of the work (Episode 560, B3): the author's words on the genre,
// the world and the transformation, revised like a card and cited by address.
import { test } from "node:test"
import assert from "node:assert/strict"
import { createDesk, currentFrame, proposeSuggestion, reviseFrame, validateDesk, validateDeskChange } from "../dist/index.js"

const FRAME = "Un drame transformateur de science-fiction cérémonielle. Le monde : le sanctuaire agentique."
const FRAME_ADDRESS = "miadi-chronicle:560/desk/guillaume.desk.json#frame"

test("the frame is revised, every revision kept", () => {
  const empty = createDesk({ author: "Guillaume", episode: "miadi-chronicle:560" })
  assert.equal(currentFrame(empty), undefined)
  const one = reviseFrame(empty, { text: FRAME, at: "2026-10-30T19:00:00Z" })
  const two = reviseFrame(one, { text: `${FRAME}\nLe veilleur.`, at: "2026-10-30T19:05:00Z", title: "Le cadre" })
  assert.equal(currentFrame(two).n, 2)
  assert.equal(two.frame.revisions[0].text, FRAME)
  assert.equal(validateDesk(two).valid, true)
  assert.equal(validateDeskChange(one, two).valid, true)
})

test("a frame revision rewritten or removed is refused between saves", () => {
  const one = reviseFrame(createDesk({ author: "Guillaume" }), { text: FRAME, at: "2026-10-30T19:00:00Z" })
  const rewritten = structuredClone(one)
  rewritten.frame.revisions[0].text = "autre chose"
  assert.ok(validateDeskChange(one, rewritten).errors.some((e) => e.code === "revision_overwritten"))
  const removed = structuredClone(one)
  removed.frame.revisions = []
  assert.ok(validateDeskChange(one, removed).errors.some((e) => e.code === "revision_removed"))
})

test("a suggestion cites the frame by address", () => {
  const desk = reviseFrame(createDesk({ author: "Guillaume" }), { text: FRAME, at: "2026-10-30T19:00:00Z" })
  const next = proposeSuggestion(desk, {
    id: "s1",
    surface: "question",
    text: "What does the sanctuary ask of the one who keeps it?",
    by: "the desk's turn",
    at: "2026-10-30T19:10:00Z",
    sources: [{ address: FRAME_ADDRESS, claimStatus: "verified" }],
  })
  assert.equal(next.suggestions[0].sources[0].address, FRAME_ADDRESS)
  assert.equal(validateDesk(next).valid, true)
})

test("a frame revision that is an agent's earlier proposal word for word is refused", () => {
  // An agent repeating the author's earlier words is the desk working; the reverse would put the agent's words in the author's frame.
  const PROPOSED = "Le sanctuaire est un espace préservé où les agents apprennent à servir."
  let desk = createDesk({ author: "Guillaume" })
  desk = proposeSuggestion(desk, { id: "s2", surface: "spark", text: PROPOSED, by: "agent", at: "2026-10-30T19:10:00Z", sources: [{ address: FRAME_ADDRESS }] })
  const copied = reviseFrame(desk, { text: PROPOSED, at: "2026-10-30T19:20:00Z" })
  assert.ok(validateDesk(copied).errors.some((i) => i.code === "agent_text_as_author_text" && i.path.startsWith("$.frame")))
})

test("the agents' turn is off until the author switches it on", async () => {
  const { setTurn } = await import("../dist/index.js")
  const desk = createDesk({ author: "Guillaume" })
  assert.equal(desk.turn, undefined)
  const on = setTurn(desk, { on: true, at: "2026-10-30T19:30:00Z" })
  assert.deepEqual(on.turn, { on: true, at: "2026-10-30T19:30:00Z" })
  assert.equal(validateDesk(on).valid, true)
  const bad = structuredClone(on)
  bad.turn.on = "yes"
  assert.equal(validateDesk(bad).valid, false)
})
