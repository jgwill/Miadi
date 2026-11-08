// The stylesheet's text colours, measured against the surfaces they sit on, in both tones (WCAG 2.x).
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const css = readFileSync(new URL("../src/belt.css", import.meta.url), "utf8")

function tokens(block) {
  return Object.fromEntries([...block.matchAll(/--mw-([a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
}
const light = tokens(css.slice(css.indexOf(".mw-belt {"), css.indexOf("}", css.indexOf(".mw-belt {"))))
const dark = tokens(css.slice(css.indexOf('.mw-belt[data-tone="dark"]'), css.indexOf("}", css.indexOf('.mw-belt[data-tone="dark"]'))))

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

for (const [tone, t] of [["light", light], ["dark", dark]]) {
  test(`${tone}: text and muted text are readable on every surface they sit on`, () => {
    for (const [fg, bgs, floor] of [
      ["text", ["bg", "surface", "lit-bg", "place"], 7],
      ["muted", ["bg", "surface"], 4.5],
      ["link", ["bg", "surface"], 4.5],
      ["text", ["lit-bg"], 4.5],
    ]) {
      for (const bg of bgs) {
        const r = ratio(t[fg], t[bg])
        assert.ok(r >= floor, `${tone} ${fg} ${t[fg]} on ${bg} ${t[bg]} is ${r.toFixed(2)}:1, under ${floor}:1`)
      }
    }
  })
}
