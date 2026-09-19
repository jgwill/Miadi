/**
 * Unit tests for lib/sheet-gesture.ts — the thresholds that decide whether
 * a pull on the phone sheet's grabber takes the sheet with it.
 *
 * No test framework in this repo — same pattern as tests/tide-pane-identity.test.mjs:
 * plain node + assert, compiling the single dependency-free TS file with the
 * repo's tsc and importing the emitted ESM.
 *
 *   node tests/sheet-gesture.test.mjs
 *
 * Ref: jgwill/Miadi#381
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-sheet-gesture-test-"))

// tsc 6 refuses a file on the command line while a tsconfig.json sits beside it
// unless told to ignore it; tsc 5 has no such flag. Try the modern form first so
// this keeps compiling on whichever the repo is pinned to today.
const tscArgs = `lib/sheet-gesture.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const {
  sheetOffset,
  shouldDismiss,
  isDrag,
  scrimOpacity,
  resolveGesture,
  DEFAULT_SHEET_GESTURE,
} = await import(pathToFileURL(join(outDir, "sheet-gesture.js")).href)

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`FAIL  ${name}\n      ${err.message}`)
  }
}

console.log("\nlib/sheet-gesture\n")

// sheetOffset — the sheet stays under the thumb going down, and resists going up.

test("pulling down moves the sheet one pixel per pixel, so it stays under the thumb", () => {
  assert.equal(sheetOffset(0), 0)
  assert.equal(sheetOffset(40), 40)
  assert.equal(sheetOffset(400), 400)
})

test("pulling up resists instead of following", () => {
  assert.ok(sheetOffset(-40) > -40)
  assert.ok(sheetOffset(-40) < 0)
})

test("a hard upward throw cannot launch the sheet off the top of the screen", () => {
  assert.equal(sheetOffset(-5000), sheetOffset(-100000))
  assert.ok(sheetOffset(-5000) >= -48)
})

// shouldDismiss — the two ways back to the list, and the ways that are not.

test("a slow pull past the threshold lets the sheet go", () => {
  assert.equal(shouldDismiss({ dy: DEFAULT_SHEET_GESTURE.dismissDistance, velocity: 0 }), true)
  assert.equal(shouldDismiss({ dy: DEFAULT_SHEET_GESTURE.dismissDistance + 200, velocity: 0.01 }), true)
})

test("a slow pull short of the threshold springs back", () => {
  assert.equal(shouldDismiss({ dy: DEFAULT_SHEET_GESTURE.dismissDistance - 1, velocity: 0 }), false)
  assert.equal(shouldDismiss({ dy: 30, velocity: 0.05 }), false)
})

test("a flick dismisses early — the thumb should not have to travel the screen", () => {
  assert.equal(shouldDismiss({ dy: 40, velocity: 1.2 }), true)
})

test("the jitter of a fast tap is a tap, not a flick", () => {
  assert.equal(shouldDismiss({ dy: 3, velocity: 3 }), false)
})

test("dragging the sheet UPWARD never dismisses it, however hard", () => {
  assert.equal(shouldDismiss({ dy: -300, velocity: -4 }), false)
  assert.equal(shouldDismiss({ dy: 0, velocity: 0 }), false)
})

// isDrag — the gate between the drag path and the tap-to-close path.

test("a still finger is a tap, so the handle keeps its old one-press close", () => {
  assert.equal(isDrag(0), false)
  assert.equal(isDrag(3), false)
  assert.equal(isDrag(-3), false)
})

test("past the slop it is a drag, and the click that follows must not also close", () => {
  assert.equal(isDrag(12), true)
  assert.equal(isDrag(-12), true)
})

// scrimOpacity — the list behind must stay legible as "behind".

test("at rest the scrim is whatever the stylesheet says", () => {
  assert.equal(scrimOpacity(0, 800), 1)
  assert.equal(scrimOpacity(-20, 800), 1)
})

test("the scrim thins as the sheet travels", () => {
  assert.ok(scrimOpacity(400, 800) < 1)
  assert.ok(scrimOpacity(400, 800) > scrimOpacity(700, 800))
})

test("the scrim never clears — the list is revealed, not arrived at", () => {
  assert.equal(scrimOpacity(800, 800), DEFAULT_SHEET_GESTURE.scrimMinOpacity)
  assert.equal(scrimOpacity(4000, 800), DEFAULT_SHEET_GESTURE.scrimMinOpacity)
})

test("an unmeasured sheet does not divide by zero", () => {
  assert.equal(scrimOpacity(100, 0), 1)
})

// The config seam — a surface that is not the tide cockpit gets to disagree.

test("an override changes only what it names", () => {
  const tuned = resolveGesture({ dismissDistance: 40 })
  assert.equal(tuned.dismissDistance, 40)
  assert.equal(tuned.dismissVelocity, DEFAULT_SHEET_GESTURE.dismissVelocity)
  assert.equal(tuned.tapSlop, DEFAULT_SHEET_GESTURE.tapSlop)
})

test("no override at all is the default object itself, not a copy per frame", () => {
  assert.equal(resolveGesture(), DEFAULT_SHEET_GESTURE)
  assert.equal(resolveGesture(undefined), DEFAULT_SHEET_GESTURE)
})

test("a short sheet can dismiss on a shorter pull than the cockpit's", () => {
  const short = { dismissDistance: 40 }
  assert.equal(shouldDismiss({ dy: 50, velocity: 0 }, short), true)
  assert.equal(shouldDismiss({ dy: 50, velocity: 0 }), false)
})

test("a surface can refuse the flick entirely by asking for an impossible one", () => {
  const noFlick = { dismissVelocity: Number.POSITIVE_INFINITY }
  assert.equal(shouldDismiss({ dy: 40, velocity: 99 }, noFlick), false)
  assert.equal(shouldDismiss({ dy: 40, velocity: 99 }), true)
})

test("a surface with no scrim floor fades its backdrop all the way out", () => {
  assert.equal(scrimOpacity(800, 800, { scrimMinOpacity: 0 }), 0)
})

test("a stiffer lift holds the sheet closer to home on an upward pull", () => {
  const stiff = { liftResistance: 0.05 }
  assert.ok(sheetOffset(-100, stiff) > sheetOffset(-100))
  assert.ok(sheetOffset(-100, stiff) < 0)
})

test("a raised lift cap is still a cap", () => {
  assert.equal(sheetOffset(-100000, { maxLift: 200 }), -200)
})

test("a coarser tap slop forgives a shakier thumb", () => {
  assert.equal(isDrag(8), true)
  assert.equal(isDrag(8, { tapSlop: 16 }), false)
})

console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
