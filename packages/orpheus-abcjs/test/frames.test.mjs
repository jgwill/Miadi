import assert from "node:assert/strict"
import test from "node:test"

import { getGlyph } from "@miadi/orpheus-core"
import { JSDOM } from "jsdom"

import {
  Ava8AbcjsError,
  renderScoreFrameToSvgString,
  renderScoreToSvgString,
  scoreTimings,
} from "../dist/index.js"

const spiral = getGlyph("spiral").abcNotation

/** `C z E z |` — two notes and two rests, 120 qpm, so every event is exactly 500 ms. */
const withRests = ["X:1", "T:Rests", "M:4/4", "L:1/4", "Q:1/4=120", "K:C", "C z E z |", ""].join("\n")

const { DOMParser } = new JSDOM("").window
const parse = (svg) => new DOMParser().parseFromString(svg, "image/svg+xml")

const openingTag = (svg) => svg.slice(0, svg.indexOf(">") + 1)
const attr = (svg, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(openingTag(svg))?.[1]
const occurrences = (svg, className) => (svg.match(new RegExp(`\\b${className}\\b`, "g")) ?? []).length

/**
 * The lit note, identified and *located*.
 *
 * `data-index` is abcjs's own ordinal for the element it engraved, and the `M x`
 * of the notehead path is where it actually put it on the staff. Asserting a
 * class exists somewhere would pass for a frame that lit the same note seven
 * times; these two do not.
 */
function cursorOf(svg, className = "ava8-cursor") {
  const lit = parse(svg).getElementsByClassName(className)
  if (lit.length === 0) return null
  assert.equal(lit.length, 1, `expected exactly one lit element, found ${lit.length}`)
  const node = lit[0]
  const d = node.querySelector("path")?.getAttribute("d") ?? ""
  const x = Number(/^M\s*([\d.]+)/.exec(d)?.[1])
  assert.ok(Number.isFinite(x), `the lit element has no drawn notehead (d="${d.slice(0, 30)}")`)
  return { classes: node.getAttribute("class"), index: node.getAttribute("data-index"), x }
}

/**
 * The timeline abcjs already computes and this package used to throw away.
 *
 * No `TimingCallbacks`, no `synth`, no audio context — the numbers come from
 * `visualObj.setTiming(qpm, 0)` reading the engraved elements, which is why they
 * can be obtained on a build server. The spiral is `C2E2G2c2|G2E2C4|` at the
 * tune's own `Q:`: six eighths of 333 ms and a closing half note.
 */
test("scoreTimings returns the tune's own note timeline, headless", async () => {
  const timeline = await scoreTimings(spiral)

  const noteheads = (await renderScoreToSvgString(spiral)).match(/class="abcjs-notehead"/g) ?? []
  assert.equal(noteheads.length, 7)
  assert.equal(timeline.length, noteheads.length, "one entry per engraved notehead")

  assert.deepEqual(
    timeline.map((entry) => entry.startMs),
    [0, 333, 667, 1000, 1333, 1667, 2000],
  )
  assert.deepEqual(
    timeline.map((entry) => entry.index),
    [0, 1, 2, 3, 4, 5, 6],
  )
  // The last entry runs to the tune's end (2667 ms), not to a next onset that
  // does not exist — abcjs's `type:'end'` sentinel is the boundary.
  assert.deepEqual(
    timeline.map((entry) => entry.durationMs),
    [333, 334, 333, 333, 334, 333, 667],
  )

  for (let i = 0; i < timeline.length; i += 1) {
    assert.ok(timeline[i].durationMs > 0, `entry ${i} has no duration`)
    if (i > 0) {
      assert.ok(timeline[i].startMs > timeline[i - 1].startMs, `entry ${i} does not advance`)
    }
  }

  assert.equal(globalThis.document, undefined, "nothing engraved for the timeline survived the call")
  assert.equal(globalThis.window, undefined)
})

/**
 * `tempo` is the same knob `createPlayer` turns, resolved the same way: a number
 * goes through core's `clampTempo`, absence means the tune's own `Q:`.
 */
test("scoreTimings honours an explicit tempo and clamps it the way the player does", async () => {
  const slow = await scoreTimings(spiral, { tempo: 60 })
  assert.deepEqual(
    slow.map((entry) => entry.startMs),
    [0, 1000, 2000, 3000, 4000, 5000, 6000],
    "at 60 qpm an eighth of a 1/4=180 tune becomes a full second",
  )
  assert.deepEqual(
    slow.map((entry) => entry.durationMs),
    [1000, 1000, 1000, 1000, 1000, 1000, 2000],
    "and the closing half note is two of them",
  )

  // 900 qpm is out of core's tempo range; `clampTempo` decides what it means, and
  // it means the same thing here as it does to `createPlayer({ tempo: 900 })`.
  const clamped = await scoreTimings(spiral, { tempo: 900 })
  const atLimit = await scoreTimings(spiral, { tempo: 240 })
  assert.deepEqual(clamped, atLimit, "an absurd tempo is clamped, not obeyed and not rejected")
  assert.ok(clamped[1].startMs < 333, "and clamping upward really did speed the tune up")

  // The lit note follows the tempo: at 60 qpm 5000 ms is note five, and at the
  // tune's own tempo the same millisecond is past the end.
  const slowFrame = await renderScoreFrameToSvgString(spiral, { atMs: 5000, tempo: 60 })
  assert.equal(cursorOf(slowFrame).index, "5")
  assert.equal(occurrences(await renderScoreFrameToSvgString(spiral, { atMs: 5000 }), "ava8-cursor"), 0)
})

/** Rests occupy time and abcjs engraves them as timing events; the cursor lands on them. */
test("scoreTimings counts rests, because a browser cursor moves onto them too", async () => {
  const timeline = await scoreTimings(withRests)
  assert.deepEqual(timeline, [
    { index: 0, startMs: 0, durationMs: 500 },
    { index: 1, startMs: 500, durationMs: 500 },
    { index: 2, startMs: 1000, durationMs: 500 },
    { index: 3, startMs: 1500, durationMs: 500 },
  ])

  assert.match(cursorOf(await renderScoreFrameToSvgString(withRests, { atMs: 600 })).classes, /abcjs-rest/)
  assert.match(cursorOf(await renderScoreFrameToSvgString(withRests, { atMs: 1200 })).classes, /abcjs-note/)
})

/**
 * The image the whole capability exists for: the same score, seven times, with a
 * different note lit each time.
 *
 * A class that merely *appears* in the markup would satisfy a frame renderer
 * that lit note zero forever. What is asserted is the engraved element — its
 * `data-index`, its class list, and the x coordinate abcjs drew its notehead at
 * — advancing once per frame and never going backwards.
 */
test("a frame lights one note, and the lit note advances left to right across the tune", async () => {
  const moments = [0, 400, 800, 1100, 1400, 1800, 2200]
  const lit = []
  for (const atMs of moments) {
    const svg = await renderScoreFrameToSvgString(spiral, { atMs })
    assert.equal(occurrences(svg, "ava8-cursor"), 1, `atMs ${atMs} lit ${occurrences(svg, "ava8-cursor")} elements`)
    lit.push(cursorOf(svg))
  }

  assert.deepEqual(
    lit.map((note) => note.index),
    ["0", "1", "2", "3", "4", "5", "6"],
    "seven moments, seven different engraved elements",
  )
  assert.equal(new Set(lit.map((note) => note.classes)).size, 7, "and no two frames lit the same <g>")

  for (let i = 1; i < lit.length; i += 1) {
    assert.ok(
      lit[i].x > lit[i - 1].x,
      `frame ${i} lit x=${lit[i].x}, which is not to the right of frame ${i - 1}'s x=${lit[i - 1].x}`,
    )
  }

  // The tune has two bars: the cursor really does cross the barline.
  assert.match(lit[3].classes, /\babcjs-m0\b/)
  assert.match(lit[4].classes, /\babcjs-m1\b/)

  // Every frame is still the whole score, not a cropped one.
  const frame = await renderScoreFrameToSvgString(spiral, { atMs: 1100 })
  assert.equal((frame.match(/class="abcjs-notehead"/g) ?? []).length, 7)
})

/**
 * A film has a lead-in and a tail. Both are frames of this tune, and neither is
 * a caller mistake — so both return a score, with nothing lit.
 */
test("atMs before the first note or past the end is a valid score with no cursor at all", async () => {
  const plain = await renderScoreToSvgString(spiral)

  for (const atMs of [-100, -1, 2667, 5000, 99999]) {
    const svg = await renderScoreFrameToSvgString(spiral, { atMs })
    assert.equal(occurrences(svg, "ava8-cursor"), 0, `atMs ${atMs} should light nothing`)
    assert.equal(cursorOf(svg), null)
    assert.equal(svg, plain, `atMs ${atMs} should be exactly the uncursored score`)
  }

  // 2666 is still inside the last note; 2667 is the `end` sentinel. The boundary
  // is where abcjs says it is, not a rounded guess.
  assert.equal(occurrences(await renderScoreFrameToSvgString(spiral, { atMs: 2666 }), "ava8-cursor"), 1)

  // A noteIndex past the end of the timeline is the same kind of out-of-range.
  for (const noteIndex of [7, 99, -1, 1.5]) {
    assert.equal(
      occurrences(await renderScoreFrameToSvgString(spiral, { noteIndex }), "ava8-cursor"),
      0,
      `noteIndex ${noteIndex} should light nothing`,
    )
  }
})

/** `noteIndex: n` and any millisecond inside note `n` name the same moment, so they light the same node. */
test("noteIndex and the atMs that falls inside that note light the same element", async () => {
  const timeline = await scoreTimings(spiral)

  for (const entry of timeline) {
    const byIndex = await renderScoreFrameToSvgString(spiral, { noteIndex: entry.index })
    const byTime = await renderScoreFrameToSvgString(spiral, {
      atMs: entry.startMs + Math.floor(entry.durationMs / 2),
    })
    assert.deepEqual(cursorOf(byTime), cursorOf(byIndex), `note ${entry.index} disagrees between the two anchors`)
    assert.equal(byTime, byIndex, "and the two frames are byte-for-byte the same document")
  }

  // The first millisecond of a note belongs to that note, and the last to it too.
  const third = timeline[3]
  assert.equal(
    cursorOf(await renderScoreFrameToSvgString(spiral, { atMs: third.startMs })).index,
    "3",
  )
  assert.equal(
    cursorOf(await renderScoreFrameToSvgString(spiral, { atMs: third.startMs + third.durationMs - 1 })).index,
    "3",
  )
  assert.equal(
    cursorOf(await renderScoreFrameToSvgString(spiral, { atMs: third.startMs + third.durationMs })).index,
    "4",
    "and the next millisecond belongs to the next note",
  )
})

/**
 * A frame is a document, on the same terms as an export.
 *
 * `renderScoreToSvgString` earned `xmlns` and real dimensions in v0.2.0. A second
 * renderer that quietly lost either would be "the same feature, written twice"
 * all over again, which is why both go through one `finishExport`.
 */
test("a frame is a standalone SVG document, exactly as a plain export is", async () => {
  const frame = await renderScoreFrameToSvgString(spiral, { atMs: 1100 })

  assert.match(frame, /^<svg [^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  const parsed = parse(frame)
  assert.equal(parsed.querySelector("parsererror"), null, "the frame must parse as XML")
  assert.equal(parsed.documentElement.namespaceURI, "http://www.w3.org/2000/svg")

  assert.equal(attr(frame, "width"), "770", "the same measured width a plain export has")
  assert.equal(attr(frame, "height"), attr(await renderScoreToSvgString(spiral), "height"))
  assert.doesNotMatch(attr(frame, "style") ?? "", /position\s*:\s*absolute/)
  assert.equal(attr(frame, "viewBox"), undefined, "responsive is off for the string forms, frames included")

  // The engraving options are the exporter's, not a second set: measured widths.
  assert.equal(attr(await renderScoreFrameToSvgString(spiral, { atMs: 0, padding: 0 }), "width"), "740")
  assert.equal(attr(await renderScoreFrameToSvgString(spiral, { atMs: 0, padding: { left: 40 } }), "width"), "795")
  assert.equal(
    attr(await renderScoreFrameToSvgString(spiral, { atMs: 0, ariaLabel: "frame 12" }), "aria-label"),
    "frame 12",
  )

  // Opting out returns abcjs's raw fragment — still cursored, because the cursor
  // is not part of the standalone repair.
  const raw = await renderScoreFrameToSvgString(spiral, { atMs: 0, responsive: true, standalone: false })
  assert.match(attr(raw, "style"), /position:\s*absolute/)
  assert.equal(occurrences(raw, "ava8-cursor"), 1)
})

/** The class is the caller's; the default mirrors `useAbcCursor`'s so one stylesheet rule serves both. */
test("cursorClassName is honoured, and defaults to the react cursor's class name", async () => {
  const named = await renderScoreFrameToSvgString(spiral, { atMs: 1100, cursorClassName: "frame-lit" })
  assert.equal(occurrences(named, "frame-lit"), 1)
  assert.equal(occurrences(named, "ava8-cursor"), 0, "naming a class replaces the default rather than adding to it")

  const custom = cursorOf(named, "frame-lit")
  assert.deepEqual(
    { index: custom.index, x: custom.x },
    (({ index, x }) => ({ index, x }))(cursorOf(await renderScoreFrameToSvgString(spiral, { atMs: 1100 }))),
    "the same note, under a different name",
  )
  assert.match(custom.classes, /\bframe-lit$/, "the class is appended to abcjs's own, never replacing them")

  // The default is `ava8-cursor` — the value `defaultCursorClassName` carries in
  // `@miadi/orpheus-react`, so `.ava8-cursor { fill: … }` dresses a live cursor and
  // a rendered frame alike.
  assert.equal(occurrences(await renderScoreFrameToSvgString(spiral, { atMs: 1100 }), "ava8-cursor"), 1)
})

/** Two anchors for one moment is a caller who believes something untrue about their own sequence. */
test("atMs and noteIndex together is an error, and neither of them is a plain export", async () => {
  await assert.rejects(
    () => renderScoreFrameToSvgString(spiral, { atMs: 800, noteIndex: 2 }),
    (err) => {
      assert.ok(err instanceof Ava8AbcjsError, `expected Ava8AbcjsError, got ${err?.name}`)
      assert.equal(err.name, "Ava8AbcjsError")
      assert.match(err.message, /A frame is one moment: pass atMs or noteIndex, not both \(given atMs: 800, noteIndex: 2\)/)
      assert.deepEqual(err.cause, { atMs: 800, noteIndex: 2 })
      return true
    },
  )

  // `atMs: 0` is a moment; only `undefined` is the absence of one.
  await assert.rejects(() => renderScoreFrameToSvgString(spiral, { atMs: 0, noteIndex: 0 }), Ava8AbcjsError)

  assert.equal(
    await renderScoreFrameToSvgString(spiral),
    await renderScoreToSvgString(spiral),
    "no moment named means no note lit — the frame form degrades exactly onto the export form",
  )
})

/** The scratch container is this call's, and it does not outlive it. */
test("frames leave the caller's document as they found it", async () => {
  const dom = new JSDOM("<!doctype html><html><body><p id='keep'>host page</p></body></html>")
  const { document } = dom.window

  const frame = await renderScoreFrameToSvgString(spiral, { atMs: 1100, document })
  const timeline = await scoreTimings(spiral, { document })

  assert.equal(occurrences(frame, "ava8-cursor"), 1)
  assert.equal(timeline.length, 7)
  assert.equal(document.querySelectorAll("svg").length, 0, "the scratch container is removed again")
  assert.equal(document.body.children.length, 1)
  assert.ok(document.getElementById("keep"), "the host page is untouched")
  assert.equal(globalThis.document, undefined, "and no DOM globals leaked out of the call")
})

test("the timeline and the frame are of the tune that is named", async () => {
  const tune = (number, music) => `X:${number}\nT:Tune ${number}\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${music}\n\n`
  const book = tune(1, "CDEF|]") + tune(2, "C2E2|]")
  assert.deepEqual((await scoreTimings(book)).map((entry) => entry.startMs), [0, 500, 1000, 1500])
  assert.deepEqual((await scoreTimings(book, { tuneIndex: 1 })).map((entry) => entry.startMs), [0, 1000])

  const frame = await renderScoreFrameToSvgString(book, { tuneIndex: 1, atMs: 1200 })
  assert.match(frame, /Tune 2/)
  assert.equal(cursorOf(frame).index, "1", "the second note of the second tune")
})
