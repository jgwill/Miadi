/**
 * Unit tests for lib/tide-viewport.ts — how much room the phone sheet keeps
 * under the composer for the keyboard or Safari's bars.
 *
 * Same pattern as tests/tide-agent-activity.test.mjs: plain node + assert,
 * compiling the single dependency-free TS file with the repo's tsc.
 *
 *   node tests/tide-viewport.test.mjs
 *
 * Ref: jgwill/Miadi#838
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-viewport-test-"))

execSync(
  `npx tsc lib/tide-viewport.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const { chromeRoom, isIOS } = await import(pathToFileURL(join(outDir, "tide-viewport.js")).href)

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (e) {
    failed += 1
    console.log(`  FAIL ${name}\n       ${e.message}`)
  }
}

const SAFARI_26 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15"
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36"

// The phone in Guillaume's screenshots: 852pt tall, address bar on top ending at ~128pt.
const iphone = { screenHeight: 852, innerHeight: 724, vvHeight: 724, typing: false, ios: true, standalone: false }

test("address bar on top: nothing floats over the bottom", () => {
  assert.deepEqual(chromeRoom(iphone), { keyboard: false, bottom: "none" })
})

test("address bar at the bottom: the tab bar floats over the page", () => {
  assert.deepEqual(chromeRoom({ ...iphone, innerHeight: 793, vvHeight: 793 }), { keyboard: false, bottom: "tab-bar" })
})

test("home-screen app: no tab bar whatever the heights", () => {
  assert.deepEqual(chromeRoom({ ...iphone, innerHeight: 852, vvHeight: 852, standalone: true }), { keyboard: false, bottom: "none" })
})

test("a focused field is the keyboard, even when the heights say otherwise (iOS 26, 27)", () => {
  assert.deepEqual(chromeRoom({ ...iphone, innerHeight: 413, vvHeight: 413, typing: true }), { keyboard: true, bottom: "none" })
})

test("a shrunken visual viewport is the keyboard without focus", () => {
  assert.deepEqual(chromeRoom({ ...iphone, vvHeight: 380 }), { keyboard: true, bottom: "none" })
})

test("the keyboard hides the tab bar: no tab-bar room while typing", () => {
  assert.deepEqual(chromeRoom({ ...iphone, innerHeight: 793, vvHeight: 400, typing: true }), { keyboard: true, bottom: "none" })
})

test("Android: keyboard or not, nothing floats over the page", () => {
  const android = { screenHeight: 915, innerHeight: 787, vvHeight: 787, typing: false, ios: false, standalone: false }
  assert.deepEqual(chromeRoom(android), { keyboard: false, bottom: "none" })
  assert.deepEqual(chromeRoom({ ...android, innerHeight: 900 }), { keyboard: false, bottom: "none" })
  assert.deepEqual(chromeRoom({ ...android, typing: true }), { keyboard: true, bottom: "none" })
})

test("a focused field whose keyboard was put away is not the keyboard (iOS hide-keyboard key)", () => {
  const typing = { innerHeight: 600, screenHeight: 844, ios: true, standalone: false, typing: true }
  // Keyboard up: the viewport is ~330px under its height with nothing focused, the heights alone say nothing.
  assert.equal(chromeRoom({ ...typing, vvHeight: 420, vvBaseline: 750 }).keyboard, true)
  // Put away, the field still focused: the viewport is back to that height.
  assert.equal(chromeRoom({ ...typing, vvHeight: 745, vvBaseline: 750 }).keyboard, false)
  // No height seen without focus yet: the focused field decides, as before.
  assert.equal(chromeRoom({ ...typing, vvHeight: 745 }).keyboard, true)
})

test("isIOS: iPhone yes, iPad-as-Mac only with touch, Android no", () => {
  assert.equal(isIOS(SAFARI_26), true)
  assert.equal(isIOS(IPAD_AS_MAC, 5), true)
  assert.equal(isIOS(IPAD_AS_MAC, 0), false)
  assert.equal(isIOS(ANDROID), false)
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed > 0) process.exit(1)
