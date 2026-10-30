// Write first, file later (Episode 560, B1): a card written before its surface
// is chosen, moved by the author or by a move the author accepted, keeps its
// text and revisions, and every move stays in its history.
import { test } from "node:test"
import assert from "node:assert/strict"
import { addCard, createDesk, decideSuggestion, DeskError, moveCard, proposeSuggestion, reviseCard, UNSORTED, validateDesk, validateDeskChange } from "../dist/index.js"

const VEILLEUR = "Un veilleur philosophique et technologique qui protège les transitions."

function unsortedDesk() {
  let desk = createDesk({ author: "Guillaume", episode: "miadi-chronicle:560" })
  desk = addCard(desk, { id: "c1", surface: UNSORTED, at: "2026-10-30T18:00:00Z", text: VEILLEUR })
  return reviseCard(desk, "c1", { text: `${VEILLEUR}\nIl observe.`, at: "2026-10-30T18:05:00Z" })
}

test("a card written without a surface is a valid desk", () => {
  const desk = unsortedDesk()
  assert.equal(desk.cards[0].surface, UNSORTED)
  assert.equal(validateDesk(desk).valid, true)
})

test("moving a card keeps its revisions and records where it came from", () => {
  const before = unsortedDesk()
  const after = moveCard(before, "c1", { to: "character", at: "2026-10-30T18:10:00Z" })
  assert.equal(after.cards[0].surface, "character")
  assert.deepEqual(after.cards[0].revisions, before.cards[0].revisions)
  assert.deepEqual(after.cards[0].moves, [{ from: UNSORTED, to: "character", at: "2026-10-30T18:10:00Z" }])
  assert.equal(validateDeskChange(before, after).valid, true)
  // A second move is appended after the first.
  const again = moveCard(after, "c1", { to: "scene", at: "2026-10-30T18:20:00Z" })
  assert.equal(again.cards[0].moves.length, 2)
  assert.equal(validateDeskChange(after, again).valid, true)
})

test("a card is never moved back to unsorted, nor onto the surface it is on", () => {
  const desk = moveCard(unsortedDesk(), "c1", { to: "character", at: "2026-10-30T18:10:00Z" })
  assert.throws(() => moveCard(desk, "c1", { to: UNSORTED, at: "2026-10-30T18:11:00Z" }), DeskError)
  assert.throws(() => moveCard(desk, "c1", { to: "character", at: "2026-10-30T18:11:00Z" }), DeskError)
})

test("a surface changed without a move, or a move rewritten, is refused between saves", () => {
  const before = moveCard(unsortedDesk(), "c1", { to: "character", at: "2026-10-30T18:10:00Z" })
  const silent = structuredClone(before)
  silent.cards[0].surface = "scene"
  assert.ok(validateDeskChange(before, silent).errors.some((e) => e.code === "move_mismatch" || e.code === "moved_without_record"))
  const rewritten = structuredClone(before)
  rewritten.cards[0].moves = []
  rewritten.cards[0].surface = UNSORTED
  assert.ok(validateDeskChange(before, rewritten).errors.some((e) => e.code === "move_rewritten"))
})

test("an agent proposes a move; accepting it moves the card and nothing else", () => {
  let desk = addCard(createDesk({ author: "Guillaume" }), { id: "take", surface: "my-take", at: "2026-10-23T00:58:00Z", text: VEILLEUR })
  desk = proposeSuggestion(desk, {
    id: "move-take",
    surface: "question",
    text: "This card describes a character. Would it sit under A Character?",
    by: "the Episode 560 seat",
    at: "2026-10-30T18:30:00Z",
    sources: [{ address: "miadi-chronicle:560/desk/guillaume.desk.json#take", claimStatus: "interpreted" }],
    move: { cardId: "take", to: "character" },
  })
  assert.equal(validateDesk(desk).valid, true)
  assert.equal(desk.cards[0].surface, "my-take", "a proposal moves nothing")
  const accepted = decideSuggestion(desk, "move-take", { kind: "accepted", at: "2026-10-30T18:31:00Z" })
  assert.equal(accepted.cards[0].surface, "character")
  assert.equal(accepted.cards.length, 1, "accepting a move makes no new card")
  assert.deepEqual(accepted.cards[0].revisions, desk.cards[0].revisions)
  assert.equal(accepted.suggestions[0].decisions[0].cardId, "take")
  assert.equal(validateDeskChange(desk, accepted).valid, true)
})

test("a move proposed for a card that does not exist, or onto its own surface, is refused", () => {
  const desk = addCard(createDesk({ author: "Guillaume" }), { id: "take", surface: "my-take", at: "2026-10-23T00:58:00Z", text: VEILLEUR })
  const base = { surface: "question", text: "Move?", by: "agent", at: "2026-10-30T18:30:00Z", sources: [{ address: "miadi-chronicle:560" }] }
  assert.throws(() => proposeSuggestion(desk, { ...base, id: "a", move: { cardId: "nope", to: "character" } }), DeskError)
  assert.throws(() => proposeSuggestion(desk, { ...base, id: "b", move: { cardId: "take", to: "my-take" } }), DeskError)
})

test("a card said in a ceremony keeps where and which revision; entries are appended", async () => {
  const { recordSaid } = await import("../dist/index.js")
  const before = unsortedDesk()
  const said = recordSaid(before, "c1", { ceremony: "miadi-ceremony:2391ad4f-6dbb-4823-bcda-a784c3dae857", entry: "diary-1", revision: 2, at: "2026-10-30T20:00:00Z" })
  assert.equal(said.cards[0].said.length, 1)
  assert.equal(validateDesk(said).valid, true)
  assert.equal(validateDeskChange(before, said).valid, true)
  assert.throws(() => recordSaid(before, "c1", { ceremony: "miadi-ceremony:x", entry: "e", revision: 9, at: "2026-10-30T20:00:00Z" }), DeskError)
  const erased = structuredClone(said)
  erased.cards[0].said = []
  assert.ok(validateDeskChange(said, erased).errors.some((e) => e.code === "said_rewritten"))
  const notAnAddress = structuredClone(said)
  notAnAddress.cards[0].said[0].ceremony = "2391ad4f"
  assert.equal(validateDesk(notAnAddress).valid, false)
})
