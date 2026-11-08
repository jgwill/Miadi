/**
 * Unit tests for lib/ui-ink.ts: contrast computed, never eyeballed.
 *
 *   node tests/ui-ink.test.mjs
 *
 * Ref: jgwill/Miadi#868
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-ui-ink-test-"))
execSync(`npx tsc lib/ui-ink.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, { cwd: repoRoot, stdio: "inherit" })
writeFileSync(join(outDir, "package.json"), '{"type":"module"}')
const { contrast, ink } = await import(pathToFileURL(join(outDir, "ui-ink.js")).href)

let passed = 0
const test = (name, fn) => { fn(); passed++; console.log(`  ok ${name}`) }

test("the measures the critic took come back", () => {
  assert.equal(contrast("#404040", "#171717").toFixed(2), "1.73")
  assert.equal(contrast("#DC143C", "#141414").toFixed(1), "3.7")
  assert.equal(contrast("#5a5a80", "#141414").toFixed(1), "2.8")
  assert.equal(contrast("#ffffff", "#000000").toFixed(0), "21")
})

test("ink lifts a dark domain colour to 4.5:1 for text and 3:1 for a dot, and leaves a readable one alone", () => {
  for (const c of ["#DC143C", "#5a5a80", "#404040"]) {
    assert.ok(contrast(ink(c, "#141414"), "#141414") >= 4.5, c)
    assert.ok(contrast(ink(c, "#141414", 3), "#141414") >= 3, c)
  }
  assert.equal(ink("#FFD700", "#141414"), "#FFD700")
})

console.log(`ui-ink: ${passed} passed`)
