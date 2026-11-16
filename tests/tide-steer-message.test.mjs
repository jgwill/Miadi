/**
 * Unit tests for lib/tide-steer-message.ts — how steered text is made safe to
 * type into a live pane without being refused.
 *
 * Same pattern as tests/tide-pane-identity.test.mjs: plain node + assert,
 * compiling the single dependency-free TS file with the repo's tsc.
 *
 *   node tests/tide-steer-message.test.mjs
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
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-steer-message-test-"))

execSync(
  `npx tsc lib/tide-steer-message.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const { normalizeSteerMessage } = await import(
  pathToFileURL(join(outDir, "tide-steer-message.js")).href
)

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${err.message}`)
  }
}

const KEY_CHARS = /[\u0000-\u001F\u007F]/

console.log("\nnormalizeSteerMessage")

test("a pasted paragraph from a phone becomes one line reading the same", () => {
  // The exact shape that was refused with a 400 on 2026-09-13.
  assert.equal(
    normalizeSteerMessage("After you finish these elements\nyou’ll present the subsequent phases\n"),
    "After you finish these elements you’ll present the subsequent phases",
  )
})

test("CRLF, CR, blank lines and indentation around a break collapse to one space", () => {
  assert.equal(normalizeSteerMessage("one\r\ntwo\rthree\n\n\n   four"), "one two three four")
  assert.equal(normalizeSteerMessage("a  \t\n\t  b"), "a b")
})

test("a TAB cannot reach a Claude composer as a mode key", () => {
  assert.equal(normalizeSteerMessage("run\tthis"), "run this")
})

test("ESC, NUL, BEL and DEL are dropped", () => {
  assert.equal(normalizeSteerMessage("a\u001B[2Jb\u0000c\u0007d\u007F"), "a[2Jbcd")
})

test("no character a terminal treats as a key survives, whatever the input", () => {
  let all = ""
  for (let c = 0; c <= 0x1f; c++) all += `x${String.fromCharCode(c)}`
  all += "x\u007Fx"
  assert.equal(KEY_CHARS.test(normalizeSteerMessage(all)), false)
})

test("ordinary text, unicode and inner spacing are left alone", () => {
  assert.equal(normalizeSteerMessage("tide  steer → %22 · ça marche"), "tide  steer → %22 · ça marche")
})

test("text that was only breaks and controls normalises to empty", () => {
  // The route turns this into "message required", same as an empty box.
  assert.equal(normalizeSteerMessage("\n\r\n\t\u001B"), "")
})

// jgwill/Miadi#1031: the cap is per multiplexer, tmux typing long text in parts.
const { steerMax, STEER_MAX_TMUX, STEER_MAX_HERDR } = await import(pathToFileURL(join(outDir, "tide-steer-message.js")).href)
test("the cap is 32,000 characters on tmux and 2,000 on herdr", () => {
  assert.equal(steerMax(), STEER_MAX_TMUX)
  assert.equal(steerMax("tmux"), 32_000)
  assert.equal(steerMax("herdr"), STEER_MAX_HERDR)
  assert.equal(STEER_MAX_HERDR, 2_000)
})

console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
