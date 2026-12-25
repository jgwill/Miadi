import assert from "node:assert/strict"
import test from "node:test"

import { getGlyph, glyphIds } from "@miadi/orpheus-core"
import { JSDOM } from "jsdom"

import {
  abcjsRenderParams,
  releaseScoreContainer,
  renderScore,
  renderScoreToSvgString,
  renderTunebook,
  renderTunebookToSvgStrings,
} from "../dist/index.js"
import { textBox } from "../dist/text-size.js"
import { captureConsoleWarn, captureConsoleWarnAsync, createFakeAbcjs } from "./helpers/fake-abcjs.mjs"

const spiral = getGlyph("spiral").abcNotation

/** Two real tunes in one string — exactly what core's `symphonyToAbc` emits. */
const tunebook = [
  "X:1",
  "T:Tune One",
  "M:4/4",
  "L:1/8",
  "K:C",
  "C2E2G2c2|",
  "",
  "X:2",
  "T:Tune Two",
  "M:3/4",
  "L:1/8",
  "K:G",
  "G2A2B2|",
  "",
].join("\n")

const openingTag = (svg) => svg.slice(0, svg.indexOf(">") + 1)
const attr = (svg, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(openingTag(svg))?.[1]

/**
 * These tests run with NO DOM globals installed. `renderScoreToSvgString` has to
 * build its own JSDOM, and `renderScore` has to find the element's own view —
 * which is exactly the bare-node path `orpheus render` walks.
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

test("the exported string is a valid SVG *document* — it declares the SVG namespace", async () => {
  const svg = await renderScoreToSvgString(spiral)

  // `svg.outerHTML` — what this used to return — emits xmlns:xlink and no xmlns
  // at all, and `<img src>`, Inkscape and every XML parser reject that.
  assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.match(svg, /xmlns:xlink="http:\/\/www\.w3\.org\/1999\/xlink"/)

  const { DOMParser, XMLSerializer } = new JSDOM("").window
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml")
  assert.equal(parsed.querySelector("parsererror"), null, "the document must parse as XML")
  assert.equal(parsed.documentElement.namespaceURI, "http://www.w3.org/2000/svg")
  assert.ok(new XMLSerializer().serializeToString(parsed).includes("abcjs-notehead"))
})

/**
 * Replaces `assert.doesNotMatch(responsive.slice(0, 300), /\swidth="/)`.
 *
 * That assertion pinned the defect in place: a responsive `<svg>` carries
 * `position:absolute` and no dimensions because abcjs sizes it from the
 * `padding-bottom` aspect ratio it writes on the container — and serialising to a
 * string throws that container away. Measured in a browser, the host div
 * collapsed to 4px and the score jumped to the corner of the viewport. What the
 * string form owes its caller is layout that survives being a string.
 */
test("a string score never carries position:absolute without dimensions to go with it", async () => {
  const selfContained = (svg, label) => {
    const style = attr(svg, "style") ?? ""
    if (/position\s*:\s*absolute/i.test(style)) {
      assert.fail(`${label}: a standalone string must not position itself absolutely (style="${style}")`)
    }
    assert.ok(attr(svg, "width"), `${label}: no width`)
    assert.ok(attr(svg, "height"), `${label}: no height`)
  }

  selfContained(await renderScoreToSvgString(spiral), "default")
  selfContained(await renderScoreToSvgString(spiral, { responsive: true }), "responsive:true")
  selfContained(await renderScoreToSvgString(spiral, { standalone: true, responsive: true }), "standalone:true")

  // `responsive: true` keeps its viewBox — the dimensions are added, not swapped in.
  const responsive = await renderScoreToSvgString(spiral, { responsive: true })
  assert.equal(attr(responsive, "viewBox"), "0 0 770 134.368")
  assert.equal(attr(responsive, "width"), "770")
  assert.equal(attr(responsive, "height"), "134.368")

  // Opting out returns abcjs's raw fragment, absolute positioning and all.
  const raw = await renderScoreToSvgString(spiral, { responsive: true, standalone: false })
  assert.match(attr(raw, "style"), /position:\s*absolute/)
  assert.equal(attr(raw, "width"), undefined)
})

/**
 * The highest-priority display fix.
 *
 * `abcjsRenderParams` used to force all four paddings to `0`. Measured ink
 * bounds: `R:air` shaved to `air` at the left edge, the composer line touching
 * the right edge, the last staff cut off at the bottom. Unless the caller asks
 * for padding, none of the four keys is sent and abcjs's own margins apply.
 */
test("padding defaults to abcjs's own margins, and each side falls back independently", async () => {
  const defaults = abcjsRenderParams()
  for (const key of ["paddingtop", "paddingright", "paddingbottom", "paddingleft"]) {
    assert.equal(key in defaults, false, `${key} must not be sent when the caller asked for no padding`)
  }

  // 740 of staff + abcjs's own 15 left and 15 right.
  assert.equal(attr(await renderScoreToSvgString(spiral), "width"), "770")
  // Asking for zero still gets zero: the option works, it is just no longer the default.
  assert.equal(attr(await renderScoreToSvgString(spiral, { padding: 0 }), "width"), "740")
  // One side named leaves the other three on abcjs's defaults — 740 + 40 + 15.
  assert.equal(attr(await renderScoreToSvgString(spiral, { padding: { left: 40 } }), "width"), "795")

  const oneSide = abcjsRenderParams({ padding: { top: 15 } })
  assert.equal(oneSide["paddingtop"], 15)
  assert.equal("paddingright" in oneSide, false, "`padding: {top}` used to force the other three to 0")
  assert.equal("paddingbottom" in oneSide, false)
  assert.equal("paddingleft" in oneSide, false)

  assert.deepEqual(
    Object.fromEntries(Object.entries(abcjsRenderParams({ padding: 12 })).filter(([k]) => k.startsWith("padding"))),
    { paddingtop: 12, paddingright: 12, paddingbottom: 12, paddingleft: 12 },
    "a bare number is the same margin on all four sides",
  )
})

/**
 * Changed: the string form now defaults `responsive` to **false**, so the
 * assertion moved from a viewBox to real dimensions. A live element has a
 * container to be responsive to; a string does not.
 */
test("staffWidth sizes the staff, and the string form is not responsive by default", async () => {
  const fixed = await renderScoreToSvgString(spiral)
  assert.equal(attr(fixed, "width"), "770", "variant A's 740 staff plus abcjs's 15+15 margins")
  assert.equal(attr(fixed, "viewBox"), undefined, "not variant B's 500, and not a responsive fragment")

  const narrow = await renderScoreToSvgString(spiral, { staffWidth: 300, padding: 0 })
  assert.equal(attr(narrow, "width"), "300")

  // Honoured under `responsive` too — `wrap` needs it there to reflow for a phone.
  const responsive = await renderScoreToSvgString(spiral, { responsive: true, staffWidth: 300, padding: 0 })
  assert.equal(attr(responsive, "viewBox"), "0 0 300 104.36800000000001")

  const live = await renderScore(new JSDOM("<!doctype html><body>").window.document.createElement("div"), spiral)
  assert.match(live.svg.getAttribute("viewBox"), /^0 0 770 /, "renderScore stays responsive by default")
})

/**
 * Changed: `padding: 0` is passed explicitly now that it is no longer the
 * default. abcjs does not scale the margins, so leaving them in makes the
 * doubled score 1.78x rather than 2x and says nothing about `scale`.
 */
test("scale reaches abcjs — a scaled score is a bigger score", async () => {
  const plain = await renderScoreToSvgString(spiral, { responsive: false, padding: 0 })
  const doubled = await renderScoreToSvgString(spiral, { responsive: false, padding: 0, scale: 2 })

  const heightOf = (svg) => Number(attr(svg, "height"))
  assert.ok(heightOf(doubled) > heightOf(plain) * 1.9, `${heightOf(doubled)} should be ~2x ${heightOf(plain)}`)
})

test("scale asked for alongside responsive says so instead of vanishing", async () => {
  // abcjs: `if (responsive === "resize") scale = undefined`. `<AbcScore scale={2}/>`
  // has always been inert on the default path; now it is inert and audible.
  const warnings = captureConsoleWarn(() => abcjsRenderParams({ responsive: true, scale: 2 }))
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /scale: 2 is ignored while responsive is on/)

  assert.deepEqual(captureConsoleWarn(() => abcjsRenderParams({ responsive: false, scale: 2 })), [])
  assert.deepEqual(captureConsoleWarn(() => abcjsRenderParams({ responsive: true, scale: 1 })), [])
  assert.deepEqual(captureConsoleWarn(() => abcjsRenderParams()), [])

  const responsive = await renderScoreToSvgString(spiral, { responsive: true, padding: 0, standalone: false })
  const scaled = await captureConsoleWarnAsync(() =>
    renderScoreToSvgString(spiral, { responsive: true, padding: 0, scale: 2, standalone: false }),
  )
  assert.equal(attr(responsive, "viewBox"), attr(scaled.value, "viewBox"), "identical geometry — the warning is true")
  assert.equal(scaled.lines.length, 1, "and the caller was told, rather than left guessing")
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
  assert.equal(result.tuneIndex, 0)
  assert.equal(result.tuneCount, 1)
})

/**
 * abcjs does not merely fill the container — it rewrites it. `innerHTML = ''`
 * left `padding-bottom: 17.44%` and an appended `abcjs-container` class behind,
 * so a div that once held a score kept a phantom aspect ratio forever.
 */
test("cleanup() puts back the class and style abcjs overwrote", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const doc = dom.window.document
  const el = doc.createElement("div")
  el.setAttribute("class", "score-host")
  el.setAttribute("style", "color: red")
  doc.body.appendChild(el)

  const result = await renderScore(el, spiral)
  assert.match(el.getAttribute("class"), /\babcjs-container\b/, "abcjs appends its own class")
  assert.match(el.getAttribute("style"), /padding-bottom:\s*[\d.]+%/, "and writes an aspect ratio")

  result.cleanup()
  assert.equal(el.getAttribute("class"), "score-host")
  assert.equal(el.getAttribute("style"), "color: red")
  assert.equal(el.innerHTML, "")

  // An element with no class/style of its own gets the attributes removed, not blanked.
  const bare = doc.createElement("div")
  doc.body.appendChild(bare)
  await renderScore(bare, spiral)
  releaseScoreContainer(bare)
  assert.equal(bare.hasAttribute("class"), false)
  assert.equal(bare.hasAttribute("style"), false)
})

/**
 * Changed: the click listener is wrapped now, so it is no longer the same
 * function object abcjs receives. What the caller is owed is not identity but
 * abcjs's five positional arguments arriving under names — and `startChar` /
 * `endChar`, which are what make click-to-edit possible.
 */
test("clickListener receives one named event, not five anonymous arguments", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const fake = createFakeAbcjs()
  const source = { strategy: "inject", abcjs: fake }

  const seen = []
  await renderScore(dom.window.document.createElement("div"), spiral, {
    source,
    clickListener: (event) => seen.push(event),
  })

  const installed = fake.find("renderAbc")[0].params.clickListener
  assert.equal(typeof installed, "function", "a listener always reaches abcjs")

  // abcjs's real call: (abcElem, tuneNumber, classes, analysis, drag)
  installed({ el_type: "note", startChar: 40, endChar: 42 }, 3, "abcjs-note abcjs-v0", { some: "analysis" }, { step: 1 })

  assert.equal(seen.length, 1)
  assert.deepEqual(seen[0], {
    element: { el_type: "note", startChar: 40, endChar: 42 },
    tuneNumber: 3,
    classes: "abcjs-note abcjs-v0",
    analysis: { some: "analysis" },
    drag: { step: 1 },
    startChar: 40,
    endChar: 42,
  })

  // An element with no char offsets simply omits them rather than reporting undefined ones.
  installed({ el_type: "bar" }, 0, "abcjs-bar", null, null)
  assert.equal("startChar" in seen[1], false)

  await renderScore(dom.window.document.createElement("div"), spiral, { source })
  const supplied = fake.find("renderAbc")[1].params.clickListener
  assert.equal(typeof supplied, "function", "variant B omitted the listener; the reconciled default restores variant A's empty one")
  assert.equal(supplied(), undefined, "and it really is a noop")
})

/**
 * Changed: `warnings` and `validation` no longer merge.
 *
 * Flattening core's errors and warnings into one `string[]` destroyed the
 * distinction core carefully makes — a keyless tune came back with `svg` present
 * and nothing that said it was broken.
 */
test("abcjs parse warnings and core's structural verdict are reported apart", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")

  const garbled = dom.window.document.createElement("div")
  const parseWarned = await renderScore(garbled, "X:1\nT:Garbled\nM:4/4\nL:1/8\nK:C\nC2 z@@@ |")
  assert.ok(
    parseWarned.warnings.some((w) => w.includes("Unknown character ignored")),
    `expected abcjs parse warnings, got ${JSON.stringify(parseWarned.warnings)}`,
  )
  assert.equal(parseWarned.validation.valid, true, "the tune is structurally fine; only abcjs objected")
  assert.deepEqual(parseWarned.validation.errors, [])

  const keyless = dom.window.document.createElement("div")
  const structural = await renderScore(keyless, "X:1\nT:Keyless\nM:4/4\nCDEF|")
  assert.deepEqual(structural.warnings, [], "abcjs engraves it happily and says nothing")
  assert.deepEqual(structural.validation, {
    valid: false,
    errors: [
      "Missing K: key header",
      "Tune body appears before the K: header — K: must close the header block",
    ],
    warnings: [],
  })
  assert.ok(structural.svg, "non-strict still paints what it can")

  // A warning that does not block, kept in its own channel rather than flattened
  // in with the errors the way the merged `string[]` used to do.
  const odd = dom.window.document.createElement("div")
  const soft = await renderScore(odd, "X:1\nT:Odd header\nJ:not a field\nM:4/4\nL:1/8\nK:C\nCDEF|")
  assert.equal(soft.validation.valid, true, "an unknown header letter does not make the tune invalid")
  assert.deepEqual(soft.validation.errors, [])
  assert.deepEqual(soft.validation.warnings, ['Unknown header letter "J:" — not an ABC v2.1 field'])
  assert.ok(soft.svg)

  const empty = dom.window.document.createElement("div")
  const nothing = await renderScore(empty, "")
  assert.equal(nothing.validation.valid, false, "empty input is no longer indistinguishable from a clean render")
  assert.ok(nothing.validation.errors.length > 0)
})

test("strict refuses to paint a tune core rejects", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const el = dom.window.document.createElement("div")
  el.innerHTML = "<p>previous score</p>"

  await assert.rejects(
    () => renderScore(el, "X:1\nT:Keyless\nM:4/4\nCDEF|", { strict: true }),
    /does not validate: Missing K: key header/,
  )
  assert.match(el.innerHTML, /previous score/, "a rejected render leaves the container untouched")

  await assert.rejects(() => renderScoreToSvgString("", { strict: true }), /does not validate/)

  // Warnings alone are not errors: strict still paints a tune whose only problem is a warning.
  const warnOnly = dom.window.document.createElement("div")
  const result = await renderScore(warnOnly, spiral, { strict: true })
  assert.ok(result.svg)
})

/**
 * `renderAbc` paints one tune per target element. A two-tune ABC handed to one
 * element came back with **1 svg and `warnings === []`** — tune two gone with
 * zero signal, while core's `symphonyToAbc` emits multi-tune ABC by design.
 */
test("a multi-tune ABC is never truncated in silence", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const el = dom.window.document.createElement("div")

  const first = await renderScore(el, tunebook)
  assert.equal(first.tuneCount, 2)
  assert.equal(first.tuneIndex, 0)
  assert.equal(el.querySelectorAll("svg").length, 1)
  assert.equal(first.visualObj.metaText.title, "Tune One")
  assert.ok(
    first.warnings.some((w) => /holds 2 tunes; only tune 1 was engraved/.test(w)),
    `expected a truncation warning, got ${JSON.stringify(first.warnings)}`,
  )

  const second = await renderScore(el, tunebook, { tuneIndex: 1 })
  assert.equal(second.tuneIndex, 1)
  assert.equal(second.visualObj.metaText.title, "Tune Two", "tuneIndex -> abcjs startingTune")
  assert.match(second.svg.outerHTML, /Tune Two/)
  assert.ok(second.warnings.some((w) => /only tune 2 was engraved/.test(w)))

  assert.equal(abcjsRenderParams({ tuneIndex: 1 })["startingTune"], 1)
  assert.equal("startingTune" in abcjsRenderParams(), false)
})

test("renderTunebook engraves every tune, one owned child div each", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const host = dom.window.document.createElement("div")
  host.setAttribute("class", "book")
  dom.window.document.body.appendChild(host)

  const { tunes } = await renderTunebook(host, tunebook)

  assert.equal(tunes.length, 2)
  assert.equal(host.querySelectorAll("svg").length, 2)
  assert.deepEqual(tunes.map((t) => t.visualObj.metaText.title), ["Tune One", "Tune Two"])
  assert.deepEqual(tunes.map((t) => t.tuneIndex), [0, 1])
  assert.deepEqual(tunes.map((t) => t.warnings), [[], []], "nothing was truncated, so nothing is warned about")

  // Each svg is in its own child; abcjs's container mutations land there, not on `host`.
  const children = [...host.children]
  assert.deepEqual(children.map((c) => c.getAttribute("data-tune-index")), ["0", "1"])
  assert.equal(children[0].querySelector("svg"), tunes[0].svg)
  assert.equal(children[1].querySelector("svg"), tunes[1].svg)
  assert.equal(host.getAttribute("class"), "book", "the element you passed keeps its own class")

  // The two tunes really are different music: 4/4 in C, then 3/4 in G.
  assert.match(tunes[0].svg.outerHTML, /Tune One/)
  assert.match(tunes[1].svg.outerHTML, /Tune Two/)
  assert.equal(tunes[0].visualObj.getMeterFraction().den, 4)
  assert.equal(tunes[0].visualObj.getMeterFraction().num, 4)
  assert.equal(tunes[1].visualObj.getMeterFraction().num, 3)
})

test("renderTunebookToSvgStrings returns one standalone document per tune", async () => {
  const svgs = await renderTunebookToSvgStrings(tunebook)

  assert.equal(svgs.length, 2)
  for (const svg of svgs) {
    assert.match(svg, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
    assert.ok(attr(svg, "width"))
    assert.ok(attr(svg, "height"))
    assert.doesNotMatch(attr(svg, "style") ?? "", /position:\s*absolute/)
  }
  assert.match(svgs[0], /Tune One/)
  assert.match(svgs[1], /Tune Two/)
  assert.doesNotMatch(svgs[0], /Tune Two/)

  const single = await renderTunebookToSvgStrings(spiral)
  assert.equal(single.length, 1)
})

/**
 * `wrap` + `staffWidth` are the two options a phone needs: without them a long
 * line is squeezed onto one microscopic staff instead of reflowed.
 */
test("wrap reflows a long tune onto several staff lines instead of shrinking it", async () => {
  const long = `X:1\nT:Long\nM:4/4\nL:1/8\nK:C\n${"CDEFGABc|".repeat(12)}\n`
  const staves = (svg) => (svg.match(/abcjs-staff abcjs-l\d+/g) ?? []).length

  const oneLine = await renderScoreToSvgString(long, { staffWidth: 400, padding: 0 })
  assert.equal(staves(oneLine), 1)
  assert.ok(Number(attr(oneLine, "width")) > 1000, "one un-wrapped line runs far past the staff width")

  const wrapped = await renderScoreToSvgString(long, {
    staffWidth: 400,
    padding: 0,
    wrap: { minSpacing: 1.8, maxSpacing: 2.7, preferredMeasuresPerLine: 2 },
  })
  assert.ok(staves(wrapped) > 1, `expected several staff lines, found ${staves(wrapped)}`)
  assert.ok(Number(attr(wrapped, "width")) < 500, "and the score now fits the width it was given")

  assert.deepEqual(abcjsRenderParams({ wrap: { preferredMeasuresPerLine: 2 } })["wrap"], {
    preferredMeasuresPerLine: 2,
  })
})

test("format, ariaLabel, visualTranspose and tablature all reach the engraving", async () => {
  const plain = await renderScoreToSvgString(spiral)

  const formatted = await renderScoreToSvgString(spiral, { format: { titlefont: "Comic Sans MS 30" } })
  assert.match(formatted, /Comic Sans MS/, "abcjs's 25 typography attributes are reachable")
  assert.doesNotMatch(plain, /Comic Sans MS/)

  const labelled = await renderScoreToSvgString(spiral, { ariaLabel: "Ava8 glyph: the spiral" })
  assert.equal(attr(labelled, "aria-label"), "Ava8 glyph: the spiral")

  const transposed = await renderScoreToSvgString(spiral, { visualTranspose: 2 })
  assert.notEqual(transposed, plain, "visualTranspose re-engraves the tune in another key")

  const tabbed = await renderScoreToSvgString(spiral, { tablature: [{ instrument: "guitar" }] })
  assert.match(tabbed, /abcjs-tab/, "guitar tablature is drawn")
  assert.ok(tabbed.length > plain.length * 1.3, "and it is a whole extra staff of markup")
})

test("selectionColor, dragColor and print reach abcjs by name", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const fake = createFakeAbcjs()
  const source = { strategy: "inject", abcjs: fake }

  await renderScore(dom.window.document.createElement("div"), spiral, {
    source,
    selectionColor: "#7dd3fc",
    dragColor: "#f0abfc",
    print: true,
  })

  const { params } = fake.find("renderAbc")[0]
  assert.equal(params.selectionColor, "#7dd3fc", "abcjs hard-codes #ff0000 without this")
  assert.equal(params.dragColor, "#f0abfc")
  assert.equal(params.print, true)

  // Absent unless asked for, so abcjs's own defaults still apply.
  const bare = abcjsRenderParams()
  assert.equal("selectionColor" in bare, false)
  assert.equal("dragColor" in bare, false)
  assert.equal("print" in bare, false)
})

test("abcjsParams is the escape hatch, and it is applied last", async () => {
  const dom = new JSDOM("<!doctype html><html><body></body></html>")
  const fake = createFakeAbcjs()
  const source = { strategy: "inject", abcjs: fake }

  await renderScore(dom.window.document.createElement("div"), spiral, {
    source,
    scale: 1,
    abcjsParams: { jazzchords: true, oneSvgPerLine: true, germanAlphabet: true, scale: 3 },
  })

  const { params } = fake.find("renderAbc")[0]
  assert.equal(params.jazzchords, true, "an option this package never named still reaches abcjs")
  assert.equal(params.oneSvgPerLine, true)
  assert.equal(params.germanAlphabet, true)
  assert.equal(params.scale, 3, "and it overrides a named option, because it is applied last")

  const real = await renderScoreToSvgString(spiral, { abcjsParams: { ariaLabel: "through the hatch" } })
  assert.equal(attr(real, "aria-label"), "through the hatch")
})

/**
 * Changed: the four `padding*` keys are gone from the defaults, `staffwidth` is
 * omitted rather than sent as `undefined`, and `responsive` is only present when
 * it is on. Every key that is present now carries a value.
 */
test("abcjsRenderParams fixes the reconciled defaults — variant A wins every conflict but padding", () => {
  const params = abcjsRenderParams()
  assert.equal(typeof params.clickListener, "function", "an empty clickListener is always supplied")
  delete params.clickListener

  assert.deepEqual(params, {
    responsive: "resize",
    add_classes: true,
    scale: 1,
  })

  const fixed = abcjsRenderParams({ responsive: false })
  assert.equal(fixed.staffwidth, 740, "not variant B's 500")
  assert.equal(fixed.scale, 1, "not variant B's 0.8")
  assert.equal("responsive" in fixed, false)
})

/** The left end of the first staff: where its first line starts. */
const staffLeft = (svg) => Number(/class="[^"]*abcjs-top-line[^"]*"[^>]*d="M\s*([\d.]+)|d="M\s*([\d.]+)[^"]*"[^>]*class="[^"]*abcjs-top-line/.exec(svg)?.slice(1).find(Boolean))
const named = (name) => ["X:1", "M:4/4", "L:1/4", `V:1 name="${name}"`, "V:2 name=\"B\"", "K:C", "[V:1]CDEF|", "[V:2]CDEF|", ""].join("\n")

test("without a browser, the name of a part gets the room it takes, and the staff starts after it", async () => {
  const one = await renderScoreToSvgString(named("Cello"))
  const other = await renderScoreToSvgString(named("Violoncello and low strings"))
  const nameAt = Number(/<text[^>]*abcjs-voice-name[^>]*>/.exec(one)[0].match(/\sx="([\d.]+)"/)[1])
  const size = Number(/<text[^>]*abcjs-voice-name[^>]*>/.exec(one)[0].match(/font-size="([\d.]+)"/)[1])
  // "Cello" in Times bold is 2.222 times its font size
  assert.ok(staffLeft(one) >= nameAt + 2.222 * size, `the staff starts at ${staffLeft(one)}, over the name that starts at ${nameAt}`)
  assert.ok(staffLeft(other) > staffLeft(one) + 5 * size, "a longer name pushes the staff farther")
})

test("the box of a text follows its letters, its lines, its font and its anchor", () => {
  const { document } = new JSDOM("<!doctype html><svg></svg>").window
  const text = (attrs, ...lines) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "text")
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
    for (const line of lines) {
      const span = document.createElementNS("http://www.w3.org/2000/svg", "tspan")
      span.setAttribute("x", "0")
      span.textContent = line
      el.append(span)
    }
    return textBox(el)
  }
  const times = { "font-size": 10, "font-family": "Times New Roman", "font-weight": "bold" }
  assert.equal(Math.round(text(times, "Cello").width * 100), 2222)
  assert.equal(Math.round(text({ ...times, "font-family": "Helvetica" }, "Cello").width * 100), 2445)
  assert.equal(text({ ...times }, "Élan").width, text(times, "Elan").width)
  const two = text(times, "Cello", "Low G")
  assert.equal(two.width, Math.max(text(times, "Cello").width, text(times, "Low G").width))
  assert.ok(two.height > text(times, "Cello").height + 10)
  assert.equal(text({ ...times, x: 100, "text-anchor": "end" }, "Cello").x, 100 - text(times, "Cello").width)
})

test("a small sign is placed in a way that every reader of SVG follows, not only browsers", async () => {
  const svg = await renderScoreToSvgString("X:1\nM:4/4\nL:1/4\nQ:1/4=60\nK:C clef=treble-8\nCDEF|\n")
  const { document } = new JSDOM(svg, { contentType: "image/svg+xml" }).window
  assert.equal(document.querySelectorAll('svg [style*="transform-origin"]').length, 0)
  const signs = [...document.querySelectorAll("path[transform]")]
  assert.deepEqual([...new Set(signs.map((el) => el.getAttribute("data-name")))].sort(), ["8", "noteheads.quarter"])
  for (const el of signs) {
    // scaled around its own starting point, which therefore does not move
    const [, a, d, e, f] = /matrix\(([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+)\)/.exec(el.getAttribute("transform")).map(Number)
    const [, x, y] = /^M\s*([\d.]+)[ ,]([\d.]+)/i.exec(el.getAttribute("d")).map(Number)
    assert.ok(Math.abs(a * x + e - x) < 12 && Math.abs(d * y + f - y) < 12, `${el.getAttribute("data-name")} moved from ${x}, ${y} to ${a * x + e}, ${d * y + f}`)
  }
})

test("renderScoreToSvgString accepts a document the caller already owns", async () => {
  const dom = new JSDOM("<!doctype html><html><body><p id='keep'>host page</p></body></html>")
  const svg = await renderScoreToSvgString(spiral, { document: dom.window.document })

  assert.ok(svg.startsWith("<svg"))
  assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.equal(dom.window.document.querySelectorAll("svg").length, 0, "the scratch container is removed again")
  assert.ok(dom.window.document.getElementById("keep"), "the host page is untouched")
})
