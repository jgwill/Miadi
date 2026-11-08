import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { BOARD_LABELS, ROOM_LABELS, answeredMessage, checkAnswer, filterBoard, loadBoard, loadEpisodePanel, panelView } from "../dist/attention.js"

const EP_A = "2026-08-17-episode-336-three-doors-into-one-film"
const EP_B = "2026-09-17-episode-349-miadi-conducts-a-ceremony-its-circle-can-enter"

function write(root, rel, content) {
  const file = path.join(root, rel)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-attention-"))
  write(root, `${EP_A}/episode.yaml`, "episode: 336\ntitle: three doors into one film\n")
  write(root, `${EP_A}/review-notes.md`, "# Notes\nThe second door is the score.\n")
  write(
    root,
    `${EP_A}/attention.json`,
    JSON.stringify({
      items: [
        { id: "which-door", question: "Which door reaches Nicolas?", unlocks: "The reply is composed.", asked: "2026-08-17", state: "open", depth: ["review-notes.md"] },
        { id: "film-form", question: "Which film form?", asked: "2026-08-18", state: "answered", answer: "The short.", answered_at: "2026-08-20" },
      ],
    }),
  )
  write(root, `${EP_B}/episode.yaml`, "episode: 349\ntitle: Miadi conducts a ceremony\n")
  write(root, `${EP_B}/attention.json`, JSON.stringify({ items: [{ id: "seat", question: "Who holds the seat?", asked: "2026-09-18", state: "open" }] }))
  return root
}

test("the board lists every open item across the chronicle, newest asked first", async () => {
  const board = await loadBoard(makeRoot())
  assert.deepEqual(board.map((item) => [item.episode, item.id]), [[EP_B, "seat"], [EP_A, "which-door"]])
})

test("the board answers the same search box: question, episode, unlocks", async () => {
  const board = await loadBoard(makeRoot())
  assert.deepEqual(filterBoard(board, "nicolas").map((item) => item.id), ["which-door"])
  assert.deepEqual(filterBoard(board, "episode-349").map((item) => item.id), ["seat"])
  assert.deepEqual(filterBoard(board, "reply composed").map((item) => item.id), ["which-door"])
  assert.equal(filterBoard(board, "").length, 2)
})

test("an episode panel shows Open, then History, decided by attention-core, with cited context", async () => {
  const panel = await loadEpisodePanel(makeRoot(), EP_A)
  const open = panelView(panel.items, "open", ROOM_LABELS)
  assert.equal(open.view, "open")
  assert.deepEqual(open.shown.map((item) => item.id), ["which-door"])
  assert.equal(open.heading, "Needs attention")
  assert.match(open.meta, /^1 open · /)
  const history = panelView(panel.items, "history", ROOM_LABELS)
  assert.deepEqual(history.shown.map((item) => item.id), ["film-form"])
  const cited = panel.items.find((item) => item.id === "which-door").context
  assert.ok(Array.isArray(cited) && cited.length === 1, JSON.stringify(cited))
  assert.match(cited[0].excerpt ?? "", /second door/)
})

test("with nothing open, the board says nothing waits, in the room's words", () => {
  const view = panelView([], "open", BOARD_LABELS)
  assert.equal(view.view, "summary")
  assert.equal(view.heading, "Nothing waits on you")
})

test("answers are checked as every host checks them, and the wheel is reported, not assumed", () => {
  assert.deepEqual(checkAnswer("   "), { ok: false, message: ROOM_LABELS.emptyAnswer })
  assert.deepEqual(checkAnswer(" O2, the score "), { ok: true, answer: "O2, the score" })
  assert.equal(checkAnswer("x".repeat(10_001)).ok, false)
  assert.equal(answeredMessage({ synchronized: true }).tone, "ok")
  assert.match(answeredMessage(undefined).message, /pending/)
})
