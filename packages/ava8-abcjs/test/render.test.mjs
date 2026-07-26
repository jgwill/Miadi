import assert from "node:assert/strict"
import test from "node:test"

import { getGlyph, glyphIds } from "@miadi/ava8-core"
import { JSDOM } from "jsdom"

import { abcjsRenderParams, renderScore, renderScoreToSvgString } from "../dist/index.js"
import { createFakeAbcjs } from "./helpers/fake-abcjs.mjs"

const spiral = getGlyph("spiral").abcNotation

/**
 * These tests run with NO DOM globals installed. `renderScoreToSvgString` has to
 * build its own JSDOM, and `renderScore` has to find the element's own view —
 * which is exactly the bare-node path `ava8 render` walks.
 */
test("the module under test never leaked DOM globals into this process", () => {
  assert.equal(globalThis.document, undefined)
  assert.equal(globalThis.window, undefined)
})

test("renderScoreToSvgString emits real engraved markup for a real glyph tune", async () => {
  const svg = await renderScoreToSvgString(spiral)

  assert.ok(svg.startsWith("<svg"), `expected an <svg> root, got ${svg.slice(0, 40)}`)
  assert.ok(svg.endsWith("</svg>"))
  assert.match(svg, /aria-label="Sheet Music for &quot;The Spiral Awakens&quot;"/)

  // Staff, clef, key signature, time signature — the engraving, not just a box.
  assert.match(svg, /class="abcjs-staff abcjs-l0 abcjs-v0"/)
  assert.match(svg, /class="abcjs-top-line"/)
  assert.match(svg, /abcjs-clef/)
  assert.match(svg, /abcjs-key-signature/)
  assert.match(svg, /abcjs-time-signature/)

  // The tune is `C2E2G2c2|G2E2C4|` — seven notes across two bars.
  const noteheads = svg.match(/class="abcjs-notehead"/g) ?? []
  assert.equal(noteheads.length, 7, `expected 7 noteheads, found ${noteheads.length}`)
  const stems = svg.match(/class="abcjs-stem"/g) ?? []
  assert.equal(stems.length, 7)
  const bars = svg.match(/class="abcjs-bar[ "]/g) ?? []
  assert.equal(bars.length, 2)

  // Every glyph abcjs draws is a <path>; a blank canvas would have none.
  const paths = svg.match(/<path/g) ?? []
  assert.ok(paths.length >= 20, `expected a drawn score, found only ${paths.length} <path> elements`)
  assert.match(svg, /<path [^>]*d="[Mm]/, "paths must carry real drawing commands")

  // Still no globals afterwards: withDomGlobals restored what it borrowed.
  assert.equal(globalThis.document, undefined)
  assert.equal(globalThis.window, undefined)
})

test("every glyph in the shipped cosmology engraves", async () => {
  for (const id of glyphIds()) {
    const svg = await renderScoreToSvgString(getGlyph(id).abcNotation)
    assert.ok(svg.startsWith("<svg"), `${id} produced no svg`)
    assert.ok((svg.match(/class="abcjs-notehead"/g) ?? []).length > 0, `${id} engraved no notes`)
  }
})

test("responsive is the default and staffWidth only applies without it", async () => {
  const responsive = await renderScoreToSvgString(spiral)
  assert.match(responsive, /viewBox="0 0 740 /)
  assert.doesNotMatch(responsive.slice(0, 300), /\swidth="/)

  const fixed = await renderScoreToSvgString(spiral, { responsive: false })
  assert.match(fixed, /\swidth="740"/, "variant A's 740 is the default staff width, not variant B's 500")

  const narrow = await renderScoreToSvgString(spiral, { responsive: false, staffWidth: 300 })
  assert.match(narrow, /\swidth="300"/)
})

test("scale reaches abcjs — a scaled score is a bigger score", async () => {
  const plain = await renderScoreToSvgString(spiral, { responsive: false })
  const doubled = await renderScoreToSvgString(spiral, { responsive: false, scale: 2 })

  const heightOf = (svg) => Number(/\sheight="([\d.]+)"/.exec(svg)?.[1])
  assert.ok(heightOf(doubled) > heightOf(plain) * 1.9, `${heightOf(doubled)} should be ~2x ${heightOf(plain)}`)
})

test("addClasses:false strips the highlighting classes back out", async () => {
  const withClasses = await renderScoreToSvgString(spiral)
  assert.match(withClasses, /class="abcjs-note /)

  const without = await renderScoreToSvgString(spiral, { addClasses: false })
  assert.ok(without.startsWith("<svg"))
  assert.doesNotMatch(without, /class="abcjs-note /)
})

test("renderScore paints into a detached jsdom element and clears it first", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const el = dom.window.document.createElement("div")
  el.innerHTML = "<p>stale content from a previous tune</p>"

  const result = await renderScore(el, spiral)

  assert.doesNotMatch(el.innerHTML, /stale content/, "renderScore clears the container first")
  assert.ok(result.svg, "the result carries the svg element")
  assert.equal(result.svg.tagName.toLowerCase(), "svg")
  assert.equal(result.svg, el.querySelector("svg"))
  assert.ok(result.visualObj, "the result carries the parsed tune")
  assert.equal(typeof result.visualObj.getTotalTime, "function")
  assert.deepEqual(result.warnings, [], "a clean glyph tune warns about nothing")
})

test("a clickListener always reaches abcjs — the caller's, or an empty one", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const fake = createFakeAbcjs()
  const source = { strategy: "inject", abcjs: fake }

  const mine = () => {}
  await renderScore(dom.window.document.createElement("div"), spiral, { source, clickListener: mine })
  assert.equal(fake.find("renderAbc")[0].params.clickListener, mine, "the caller's listener is passed through untouched")

  await renderScore(dom.window.document.createElement("div"), spiral, { source })
  const supplied = fake.find("renderAbc")[1].params.clickListener
  assert.equal(typeof supplied, "function", "variant B omitted the listener; the reconciled default restores variant A's empty one")
  assert.equal(supplied(), undefined, "and it really is a noop")
})

test("warnings merge abcjs parse warnings with core's structural verdict", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")

  const garbled = dom.window.document.createElement("div")
  const parseWarned = await renderScore(garbled, "X:1\nT:Garbled\nM:4/4\nL:1/8\nK:C\nC2 z@@@ |")
  assert.ok(parseWarned.warnings.length >= 3)
  assert.ok(
    parseWarned.warnings.some((w) => w.includes("Unknown character ignored")),
    `expected abcjs parse warnings, got ${JSON.stringify(parseWarned.warnings)}`,
  )

  const keyless = dom.window.document.createElement("div")
  const structural = await renderScore(keyless, "X:1\nT:Keyless\nM:4/4\nCDEF|")
  assert.deepEqual(structural.warnings, [
    "Missing K: key header",
    "Tune body appears before the K: header — K: must close the header block",
  ])
})

test("abcjsRenderParams fixes the reconciled defaults — variant A wins every conflict", () => {
  const params = abcjsRenderParams()
  assert.equal(typeof params.clickListener, "function", "an empty clickListener is always supplied")
  delete params.clickListener

  assert.deepEqual(params, {
    responsive: "resize",
    add_classes: true,
    paddingtop: 0,
    paddingright: 0,
    paddingbottom: 0,
    paddingleft: 0,
    scale: 1,
    staffwidth: undefined,
  })

  const fixed = abcjsRenderParams({ responsive: false })
  assert.equal(fixed.staffwidth, 740, "not variant B's 500")
  assert.equal(fixed.scale, 1, "not variant B's 0.8")
  assert.equal(fixed.responsive, undefined)

  const padded = abcjsRenderParams({ padding: { top: 12, left: 4 } })
  assert.equal(padded.paddingtop, 12)
  assert.equal(padded.paddingleft, 4)
  assert.equal(padded.paddingright, 0)
  assert.equal(padded.paddingbottom, 0)
})

test("renderScoreToSvgString accepts a document the caller already owns", async () => {
  const dom = new JSDOM("<!doctype html><html><body><p id='keep'>host page</p></body></html>")
  const svg = await renderScoreToSvgString(spiral, { document: dom.window.document })

  assert.ok(svg.startsWith("<svg"))
  assert.equal(dom.window.document.querySelectorAll("svg").length, 0, "the scratch container is removed again")
  assert.ok(dom.window.document.getElementById("keep"), "the host page is untouched")
})
