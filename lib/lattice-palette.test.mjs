// Contrast floors for the lattice node palette (jgwill/Miadi#679).
// Run: node --test lib/lattice-palette.test.mjs
import { test } from "node:test"
import assert from "node:assert/strict"
import {
  LATTICE_DIRECTION_PALETTE,
  LATTICE_NODE_TEXT,
  LATTICE_SURFACES,
  contrastRatio,
} from "./lattice-palette.ts"

const directions = Object.entries(LATTICE_DIRECTION_PALETTE)

test("node text reads on every direction fill (WCAG AA, 4.5:1)", () => {
  for (const [direction, { fill }] of directions) {
    const ratio = contrastRatio(LATTICE_NODE_TEXT, fill)
    assert.ok(ratio >= 4.5, `${direction}: text on ${fill} is ${ratio.toFixed(2)}:1`)
  }
})

test("a node edge is visible on the light card (non-text, 3:1)", () => {
  for (const [direction, { stroke }] of directions) {
    const ratio = contrastRatio(stroke, LATTICE_SURFACES.light)
    assert.ok(ratio >= 3, `${direction}: stroke ${stroke} on white is ${ratio.toFixed(2)}:1`)
  }
})

test("a node stands out from the dark card (non-text, 3:1)", () => {
  for (const [direction, { fill }] of directions) {
    const ratio = contrastRatio(fill, LATTICE_SURFACES.dark)
    assert.ok(ratio >= 3, `${direction}: fill ${fill} on gray-800 is ${ratio.toFixed(2)}:1`)
  }
})

test("contrastRatio matches the WCAG reference pair", () => {
  assert.equal(contrastRatio("#000000", "#FFFFFF").toFixed(1), "21.0")
})
