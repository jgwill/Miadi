/**
 * Where a drawing stands when it opens on the board (app/chronicle/lib/opening-view.ts). On a phone the board's
 * buttons lay over two of a scenario's four participants (the whole walk of jgwill/Miadi#1197).
 *
 *   node --experimental-transform-types --test tests/chronicle-opening-view.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { sequenceElementBoxes, sequenceLayout, unionBox } from "@miadi/stateloom-protocol"
import { CONTROLS_PX, openingView } from "../app/chronicle/lib/opening-view.ts"

const scenario = {
  version: "1.0.0",
  name: "RainReachesThePond",
  participants: ["Roof", "Barrel", "Pond", "Lilies"].map((name) => ({ name, kind: "actor" })),
  messages: [
    { from: "Roof", to: "Barrel", label: "sends the rain down" },
    { from: "Barrel", to: "Pond", label: "gives what overflows" },
    { from: "Pond", to: "Lilies", label: "waters the roots" },
  ],
}
const targets = sequenceElementBoxes(scenario, sequenceLayout(scenario)).map((one) => one.box)
const shown = (view) => {
  const all = unionBox(targets)
  return { left: all.x * view.scale + view.x, right: (all.x + all.width) * view.scale + view.x, top: all.y * view.scale + view.y }
}

test("on a phone a drawing opens below the board's buttons, whole when it can be read whole", () => {
  const board = { width: 326, height: 424 }
  const at = shown(openingView({ targets, board }))
  assert.ok(at.top >= CONTROLS_PX, `its top is at ${at.top}, under the buttons`)
  // Too wide to be read whole: centred, so what is cut is cut the same on both sides.
  assert.ok(Math.abs(at.left + at.right - board.width) < 1, `${at.left} to ${at.right}`)
})

test("a small drawing on a phone stands whole between the buttons and the foot of the board", () => {
  const view = openingView({ targets: [{ x: 0, y: 0, width: 200, height: 300 }], board: { width: 326, height: 424 } })
  assert.ok(view.y >= CONTROLS_PX && view.x >= 0 && 300 * view.scale + view.y <= 424, JSON.stringify(view))
})

test("on a wide board a drawing opens fitted in the middle, as before", () => {
  assert.deepEqual(openingView({ targets: [{ x: 0, y: 0, width: 400, height: 200 }], board: { width: 1000, height: 600 } }), { x: 300, y: 200, scale: 1 })
})
