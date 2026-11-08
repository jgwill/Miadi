import { test } from "node:test"
import assert from "node:assert/strict"
import { chipText, fileView, filterRows, screenLineOf, sortRows, toRow, windowOf, wrapSegments } from "../dist/index.js"

const entry = (number, title, extra = {}) => ({
  name: `2026-09-${String(number % 28 + 1).padStart(2, "0")}-episode-${number}-${title.toLowerCase().replace(/\W+/g, "-")}`,
  number,
  title,
  structured: true,
  relations: [],
  ...extra,
})

const rows = sortRows([
  toRow(entry(349, "Miadi conducts a ceremony its circle can enter", { status: "vessel" })),
  toRow(entry(352, "The annotator leaves the cockpit")),
  toRow(entry(345, "A Review Enters the Medicine Wheel")),
  toRow({ name: "2026-05-01-episode-007-no-manifest", number: 7, slug: "no-manifest", relations: [] }),
])

test("rows are newest first, and a folder without a manifest is listed", () => {
  assert.deepEqual(rows.map((row) => row.number), [352, 349, 345, 7])
  assert.equal(rows[3].structured, false)
  assert.equal(rows[3].title, "no-manifest")
})

test("every word of a filter must match number, title, status or a reading", () => {
  assert.deepEqual(filterRows(rows, "349").map((r) => r.number), [349])
  assert.deepEqual(filterRows(rows, "ceremony vessel").map((r) => r.number), [349])
  assert.deepEqual(filterRows(rows, "WEST").map((r) => r.number), [345])
  assert.deepEqual(filterRows(rows, "").length, 4)
  assert.deepEqual(filterRows(rows, "nothing-like-this"), [])
})

test("a window keeps the selection in view", () => {
  const items = Array.from({ length: 50 }, (_, i) => i)
  assert.deepEqual(windowOf(items, 0, 10), { start: 0, items: items.slice(0, 10) })
  assert.equal(windowOf(items, 25, 10).start, 20)
  assert.equal(windowOf(items, 49, 10).start, 40)
})

test("wrapping breaks at spaces, never splits a chip, and cuts a word longer than the line", () => {
  const lines = wrapSegments(
    [
      { text: "one two three four ", style: "text" },
      { text: "↗ ep 349", style: "ref", ref: 0 },
      { text: " x".repeat(3), style: "text" },
    ],
    12,
  )
  const text = lines.map((line) => line.map((s) => s.text).join(""))
  assert.ok(text.every((line) => line.length <= 12), JSON.stringify(text))
  assert.ok(text.some((line) => line.includes("↗ ep 349")), JSON.stringify(text))
  const long = wrapSegments([{ text: "a".repeat(30), style: "text" }], 12).map((l) => l.map((s) => s.text).join(""))
  assert.deepEqual(long, ["a".repeat(12), "a".repeat(12), "a".repeat(6)])
})

test("a file becomes screen lines with its references as chips, and code stays literal", () => {
  const content = [
    "# Ceremony 603bfaa1 — opening, east",
    "**Episode:** miadi-chronicle://349",
    "Held in {{ circle:1790153219791:zv10r2 | label=\"the circle\" }} today.",
    "```",
    "miadi-chronicle:350",
    "```",
  ].join("\n")
  const view = fileView(content, 80)
  assert.equal(view.refs.length, 2)
  assert.equal(view.lines[0].segments[0].style, "heading")
  const chips = view.lines.flatMap((line) => line.segments.filter((s) => s.style === "ref").map((s) => s.text))
  assert.deepEqual(chips, ["↗ ep 349", "○ the circle"])
  assert.equal(view.lines[4].segments[0].style, "code")
  assert.equal(screenLineOf(view, 3), 2)
})

test("a chip names what it points to", () => {
  assert.equal(chipText({ kind: "ceremony", uri: "miadi-ceremony:cede9d8f-8161-4a12-b7f3-d3a1c78b7c2b" }), "◆ ceremony cede9d8f-8161-4a12-b…")
  assert.equal(chipText({ kind: "chronicle", uri: "miadi-chronicle:126", label: "Mila" }), "↗ Mila")
})

test("an age fits in four columns and a date reads without locale data", async () => {
  const { ageOf, formatDate } = await import("../dist/index.js")
  const now = new Date(2026, 8, 30)
  assert.equal(ageOf("2026-09-30", now), "0d")
  assert.equal(ageOf("2026-09-17", now), "13d")
  assert.equal(ageOf("2026-08-19", now), "6w")
  assert.equal(ageOf("2026-05-04", now), "4mo")
  assert.equal(ageOf("2024-01-01", now), "2y")
  assert.equal(ageOf(undefined, now), "")
  assert.equal(formatDate("2026-09-27"), "Sep 27, 2026")
})

test("a foundation reference is a chip naming its packet, and its file when one is named (jgwill/Miadi#713)", () => {
  assert.equal(chipText({ kind: "foundation", uri: "miadi-foundation://lattice" }), "◇ lattice")
  assert.equal(chipText({ kind: "foundation", uri: "miadi-foundation:lattice/synthesis.md?mc.show=card#x" }), "◇ lattice/synthesis.md")
  assert.equal(chipText({ kind: "foundation", uri: "miadi-foundation:lattice", label: "Lattice" }), "◇ Lattice")
  const view = fileView("Grounded in miadi-foundation:lattice and {{ foundation:hAWK }}.", 80)
  assert.deepEqual(view.refs.map((r) => r.kind), ["foundation", "foundation"])
  assert.match(view.lines[0].segments.map((s) => s.text).join(""), /◇ lattice[\s\S]*◇ hAWK/)
})
