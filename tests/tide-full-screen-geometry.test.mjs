/**
 * The full-screen inspector's geometry (jgwill/Miadi#1121), read from its stylesheet and its
 * markup in components/tide/pane-inspector.tsx. Node has no layout engine: this asserts the rules
 * that size the panel and the order of its parts, not pixels. The device pass on the iPad is the
 * read-back the issue names.
 *
 *   node --test tests/tide-full-screen-geometry.test.mjs
 */

import { readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import assert from "node:assert/strict"
import { test } from "node:test"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const source = readFileSync(join(repoRoot, "components/tide/pane-inspector.tsx"), "utf8")
const css = source.slice(source.indexOf("export const PANE_INSPECTOR_CSS = `"), source.indexOf("`", source.indexOf("export const PANE_INSPECTOR_CSS = `") + 40))
const page = readFileSync(join(repoRoot, "app/tide/page.tsx"), "utf8")

test("in full screen the scrollback is uncapped in every view, by a rule that does not need the conversation wrapper", () => {
  assert.match(css, /\n\.tide-inspector\.is-full \.tide-scrollback \{ flex: 1 1 auto; min-height: 0; max-height: none; \}/)
  // The caps it lifts are still there for the panel beside the list and the sheet.
  assert.match(css, /max-height: 280px;/)
  assert.match(css, /\.tide-scrollback--dialogue \{ max-height: 62vh; max-height: 62dvh; \}/)
})

test("on a tablet or a desktop, full screen covers the layout viewport top to bottom unless the keyboard is up", () => {
  assert.match(css, /@media \(min-width: 761px\) \{ html:not\(\[data-tide-keyboard\]\) \.tide-inspector\.is-full \{ top: 0; bottom: 0; height: auto; \} \}/)
  // The visible-viewport sizing stays for the keyboard and for the phone (≤760px).
  assert.match(css, /\.tide-inspector\.is-full \{ position: fixed; left: 0; right: 0; bottom: auto; z-index: 60; top: var\(--tide-vvtop, 0px\); height: 100vh; height: var\(--tide-vvh, 100dvh\);/)
  // The shell fills the panel: the body flexes and its views stretch.
  assert.match(css, /\.tide-inspector \{[^}]*display: flex; flex-direction: column;/)
  assert.match(css, /\.tide-inspector__body \{ padding: 12px 16px; flex: 1 1 auto; min-height: 0;/)
  assert.match(css, /\.tide-composer \{[^}]*flex: 0 0 auto;/)
})

test("in full screen the strip and the composer line up with the reading column", () => {
  assert.match(css, /@media \(min-width: 761px\) \{ \.tide-inspector\.is-full \.tide-frame, \.tide-inspector\.is-full \.tide-composer \{ padding-left: max\(14px, calc\(\(100% - 1100px\) \/ 2 \+ 13px\)\); padding-right: max\(14px, calc\(\(100% - 1100px\) \/ 2 \+ 13px\)\); \} \}/)
  assert.match(css, /\.tide-inspector\.is-full \.tide-conv:not\(\[hidden\]\), \.tide-inspector\.is-full \.tide-annotate-wrap:not\(\[hidden\]\) \{ width: 100%; max-width: 1100px; margin: 0 auto; \}/)
})

test("the state strip and the composer come last in the panel, under the body", () => {
  const markup = source.slice(source.indexOf('<div className={full ? "tide-inspector is-full" : "tide-inspector"}'))
  const body = markup.indexOf('<div className="tide-inspector__body">')
  const strip = markup.indexOf("<SessionFrameStrip")
  const composer = markup.indexOf('<div className="tide-composer"')
  assert.ok(body > 0 && strip > body && composer > strip, "body, then the state strip, then the composer")
})

test("the visible viewport is read again on rotation, on a window resize and when full screen changes", () => {
  for (const event of ['"resize", apply', '"orientationchange", apply', "TIDE_VIEWPORT_EVENT, apply"]) {
    assert.ok(page.includes(`window.addEventListener(${event})`), event)
    assert.ok(page.includes(`window.removeEventListener(${event})`), event)
  }
  assert.match(source, /window\.dispatchEvent\(new Event\(TIDE_VIEWPORT_EVENT\)\)\n  \}, \[full\]\)/)
})
