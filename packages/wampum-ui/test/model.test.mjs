import { test } from "node:test"
import assert from "node:assert/strict"
import { createRegistry } from "@miadi/wampum-narrative-engine"
import { asDrawn, beltDataFrom, byMoment, isAuthored, momentOf, momentViewLabel, readingColumns, touchedBy } from "../dist/index.js"

// A small belt the way the bridge draws one: three anchors row-major on an unwoven 2 x 3 field.
const belt = {
  id: "ep120-plot-threads-belt",
  title: "Episode 120 plot threads",
  notation: { rows: 2, columns: 3, cells: ["W", "W", "W", "W", "W", "W"] },
  anchors: [
    { id: "PT1-1", row: 0, col: 0, title: "PT1 · brief", annotations: { sequence: 1 } },
    { id: "PT1-2", row: 0, col: 1, title: "PT1 · definition", annotations: { sequence: 2 } },
    { id: "PT3-1", row: 0, col: 2, title: "PT3 · the Wilson caution", annotations: { sequence: 3 }, readings: { HOST: "a host's reading", SOMEONE: "from a position nobody registered" } },
  ],
}
const moments = [
  { id: "PT1", summary: "what a thread is", storybeats: [{ sequence: 2, storybeat_id: "PT1-2" }, { sequence: 1, storybeat_id: "PT1-1" }] },
  { id: "PT3", summary: "Jev in Mia's turn", storybeats: [{ sequence: 3, storybeat_id: "PT3-1" }] },
]

test("as drawn: anchors where the bridge placed them, and no material on a field nobody wove", () => {
  assert.equal(isAuthored(belt), false)
  const rows = asDrawn(belt)
  assert.deepEqual(rows.map((r) => r.length), [3, 3])
  assert.deepEqual(rows[0].map((c) => c.anchor?.id ?? null), ["PT1-1", "PT1-2", "PT3-1"])
  assert.ok(rows.flat().every((c) => c.material === null), "an unwoven field shows places, not white shell")
  const woven = { ...belt, notation: { ...belt.notation, cells: ["P", "W", "W", "W", "W", "P"], authored_by: "Guillaume" } }
  assert.deepEqual(asDrawn(woven).flat().map((c) => c.material), ["P", "W", "W", "W", "W", "P"])
})

test("the moments become groups in sequence order, with the address of their record", () => {
  const data = beltDataFrom({ key: "k", belt, moments, momentKind: "thread", momentAddress: (id) => `miadi-chronicle:120/threads.yaml#${id}` })
  assert.deepEqual(data.moments, [
    { id: "PT1", label: "PT1 · what a thread is", beatIds: ["PT1-1", "PT1-2"], address: "miadi-chronicle:120/threads.yaml#PT1" },
    { id: "PT3", label: "PT3 · Jev in Mia's turn", beatIds: ["PT3-1"], address: "miadi-chronicle:120/threads.yaml#PT3" },
  ])
  assert.equal(momentViewLabel("thread"), "By thread")
  assert.equal(momentViewLabel("act"), "By act")
})

test("the reading view keeps every bead: one row per moment, and the rest apart", () => {
  const data = beltDataFrom({ key: "k", belt, moments: [moments[1]], momentKind: "act" })
  const { rows, unplaced } = byMoment(belt, data.moments)
  assert.deepEqual(rows.map((r) => [r.moment.id, r.anchors.map((a) => a.id)]), [["PT3", ["PT3-1"]]])
  assert.deepEqual(unplaced.map((a) => a.id), ["PT1-1", "PT1-2"])
})

test("lighting a moment names the beads it touches", () => {
  const data = beltDataFrom({ key: "k", belt, moments, momentKind: "thread" })
  assert.deepEqual([...touchedBy(data.moments, "PT1")], ["PT1-1", "PT1-2"])
  assert.equal(touchedBy(data.moments, null).size, 0)
  assert.equal(momentOf(data.moments, "PT3-1").id, "PT3")
})

test("readings: one column per position, empty until written, the sacred one closed to a machine, nothing written hidden", () => {
  const { columns, unregistered } = readingColumns(belt.anchors[2], createRegistry())
  assert.deepEqual(columns.map((c) => [c.position.id, c.reading, c.machineMayWrite]), [
    ["ELDER", null, false],
    ["HOST", "a host's reading", true],
    ["GUEST", null, true],
    ["OBSERVER", null, true],
  ])
  assert.deepEqual(unregistered, [["SOMEONE", "from a position nobody registered"]])
  assert.deepEqual(readingColumns(belt.anchors[0], createRegistry([])).columns, [], "a story that registers nobody shows no position")
})
