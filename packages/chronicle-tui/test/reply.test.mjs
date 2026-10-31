import { test } from "node:test"
import assert from "node:assert/strict"
import { pageReply, replyLayout, revealPart, shownScroll } from "../dist/index.js"

const long = "I split the proposal into 18 cards and gave Jev, for each one, the card, your words from tonight and the review, and a file of verified facts. It scored each card on the three lists."
const blocks = [
  { index: 0, kind: "Paragraph", text: "A short first block." },
  { index: 1, kind: "Paragraph", text: long },
  { index: 2, kind: "Table", text: "| a | b |\n|---|---|\n| 1 | 2 |" },
  { index: 3, kind: "Paragraph", text: "The last block." },
]
const marks = [
  { id: "m0", block: 1, author: "Guillaume", basis: "signed", text: "Which three lists?", quote: "" },
  { id: "m1", block: 1, author: "Mia", basis: "signed", text: "Would do now, after your go, needs you.", quote: "three lists" },
  { id: "m2", block: 9, author: "Mia", text: "On a block the reply no longer has.", quote: "" },
]
const words = (layout, part) => layout.rows.filter((row) => row.part === part).map((row) => row.text).filter(Boolean).join(" ")

test("every block is whole: its words wrap to the width and none are cut", () => {
  const layout = replyLayout(blocks, [], 96)
  assert.equal(words(layout, 1), long)
  assert.ok(layout.rows.filter((row) => row.part === 1).length > 1)
  for (const row of layout.rows) assert.ok(row.text.length <= layout.textWidth, row.text)
  // A table keeps its own lines.
  assert.deepEqual(layout.rows.filter((row) => row.part === 2).map((row) => row.text), ["| a | b |", "|---|---|", "| 1 | 2 |"])
})

test("at desktop widths the marks are beside their block: kind and count, then author, quoted words and note", () => {
  const layout = replyLayout(blocks, marks, 96)
  assert.equal(layout.beside, true)
  assert.equal(layout.sideWidth, 31)
  const side = layout.rows.filter((row) => row.part === 1).map((row) => row.side.map((part) => part.text).join(""))
  assert.deepEqual(side.filter(Boolean), ["paragraph · ✎ 2", "✎ Guillaume · signed", "Which three lists?", "✎ Mia · signed", "“three lists”", "Would do now, after your go,", "needs you."])
  // A block without marks shows its kind alone; a mark on a block the reply lacks is listed apart.
  assert.deepEqual(layout.rows[layout.starts[0]].side.map((part) => part.text), ["paragraph"])
  assert.deepEqual(layout.unplaced.map((mark) => mark.id), ["m2"])
})

test("on a narrow screen the marks go under their block, and a block without marks takes no extra row", () => {
  const layout = replyLayout(blocks, marks, 56)
  assert.equal(layout.beside, false)
  assert.equal(layout.ends[0] - layout.starts[0], 1)
  const under = layout.rows.filter((row) => row.part === 1 && row.side.length)
  assert.equal(under[0].side.map((part) => part.text).join(""), "paragraph · ✎ 2")
  assert.ok(under.every((row) => row.text === ""))
  assert.equal(words(layout, 1), long)
})

test("moving to a block shows it whole when it fits, from its top when it does not, scrolling as little as it can", () => {
  const layout = replyLayout(blocks, marks, 56)
  const tall = layout.ends[1] - layout.starts[1]
  // Fits: the window moves just enough for its last row.
  assert.equal(revealPart(layout, 1, 0, tall + 1), 0)
  assert.equal(revealPart(layout, 3, 0, 4), layout.ends[3] - 4)
  // Taller than the window: from its first row.
  assert.equal(revealPart(layout, 1, 0, 3), layout.starts[1])
  // Moving back up brings its top into view.
  assert.equal(revealPart(layout, 0, layout.starts[2], 4), 0)
  // As drawn, a scroll is kept while any row of the selected block is on screen.
  assert.equal(shownScroll(layout, 1, layout.starts[1] + 1, 3), layout.starts[1] + 1)
  assert.equal(shownScroll(layout, 0, layout.starts[3], 2), 0)
})

test("a page moves the window a page less one row, and the selection onto the screen when its block left it", () => {
  const layout = replyLayout(blocks, marks, 56)
  const room = 4
  const down = pageReply(layout, 0, 0, room, 1)
  assert.equal(down.scroll, room - 1)
  assert.equal(down.selected, layout.rows[room - 1].part)
  const up = pageReply(layout, down.selected, layout.rows.length, room, -1)
  assert.ok(up.scroll < layout.rows.length - room)
  assert.ok(layout.ends[up.selected] > up.scroll && layout.starts[up.selected] < up.scroll + room)
})
