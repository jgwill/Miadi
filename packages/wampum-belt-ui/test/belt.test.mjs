import { test } from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { blankNotation, createRegistry, setCell } from "@miadi/wampum-narrative-engine"
import { NO_READING, REFUSED_TO_MACHINES, UNWOVEN_CAPTION, beltSummary, keepAnchor, loomOf, nextAnchor, readingColumns } from "../dist/index.js"
import { AnchorReadings, BeltLoom, BeltPanel, BeltSelector } from "../dist/react.js"

// Test belts. An unwoven 2 x 6 field, as a crossing leaves it, and a woven copy.
const unwoven = {
  id: "crossing",
  title: "As the bridge draws today",
  notation: blankNotation(2, 6),
  anchors: [
    { id: "a1", row: 0, col: 1, title: "First anchor", readings: { HOST: "What the host keeps.", MIA: "A machine reading." } },
    { id: "a2", row: 1, col: 4, title: "Second anchor" },
  ],
}
const woven = { ...unwoven, id: "own", title: "My weave", category: "memory", notation: { ...setCell(unwoven.notation, 0, 0, "P"), authored_by: "William" }, anchors: [unwoven.anchors[1]] }
const registry = createRegistry()
registry.register({ id: "MIA", display: "Mia", stance: "Reads as a companion seat.", register: "analytic", consent_required: false })
const html = (el) => renderToStaticMarkup(el)

test("the loom places anchors where the belt puts them and says when nothing is woven", () => {
  const loom = loomOf(unwoven)
  assert.equal(loom.rows.length, 2)
  assert.equal(loom.rows[0].length, 6)
  assert.equal(loom.rows[0][1].anchor.id, "a1")
  assert.equal(loom.woven, false)
  assert.equal(beltSummary(unwoven), "2 × 6 · unwoven · no category chosen · 2 anchors")
  assert.equal(beltSummary(woven), "2 × 6 · woven · memory · 1 anchor")
})

test("walking anchors stops at the ends; moving belts keeps an anchor only when the new belt has it", () => {
  const loom = loomOf(unwoven)
  assert.equal(nextAnchor(loom, "a1", 1).id, "a2")
  assert.equal(nextAnchor(loom, "a2", 1).id, "a2")
  assert.equal(nextAnchor(loom, undefined, -1).id, "a2")
  assert.equal(keepAnchor(woven, "a2"), "a2")
  assert.equal(keepAnchor(woven, "a1"), undefined)
})

test("readings stand one column per registered position, machine ones after, a stranger's kept", () => {
  const anchor = { ...unwoven.anchors[0], readings: { ...unwoven.anchors[0].readings, RIVER: "From an unregistered position." } }
  const cols = readingColumns(anchor, registry, { machine: ["MIA"] })
  assert.deepEqual(cols.map((c) => c.perspective.id), ["ELDER", "HOST", "GUEST", "OBSERVER", "RIVER", "MIA"])
  assert.equal(cols[0].reading, null)
  assert.equal(cols[0].mayGenerate, false)
  assert.equal(cols.at(-1).machine, true)
})

test("only anchor beads are buttons; an unwoven field carries its caption", () => {
  const out = html(createElement(BeltLoom, { belt: unwoven, selected: "a2", onSelect() {} }))
  assert.equal((out.match(/<button/g) ?? []).length, 2)
  assert.equal((out.match(/class="wbu-bead/g) ?? []).length, 12)
  assert.match(out, /data-anchor="a2"[^>]*aria-pressed="true"/)
  assert.ok(out.includes(UNWOVEN_CAPTION))
  assert.match(html(createElement(BeltLoom, { belt: woven })), /Woven by William/)
})

test("the readings show empty positions, the refusal to machines and the machine notice", () => {
  const out = html(createElement(AnchorReadings, { belt: unwoven, anchorId: "a1", registry, machine: ["MIA"] }))
  assert.ok(out.includes(NO_READING))
  assert.ok(out.includes(REFUSED_TO_MACHINES))
  assert.match(out, /not community testimony/)
  assert.match(out, /not a ranking/)
  assert.match(out, /What the host keeps/)
})

test("the selector lists only the belts given; the panel opens the first", () => {
  const sel = html(createElement(BeltSelector, { belts: [unwoven, woven], selected: "own", onSelect() {}, note: (b) => (b.id === "crossing" ? "from the crossing" : undefined) }))
  assert.equal((sel.match(/<button/g) ?? []).length, 2)
  assert.match(sel, /from the crossing/)
  const panel = html(createElement(BeltPanel, { belts: [unwoven, woven], registry, theme: "wbu-theme-chronicle" }))
  assert.match(panel, /class="wbu wbu-theme-chronicle"/)
  assert.match(panel, /Select an anchor on the loom/)
})
