/**
 * Unit tests for lib/nav-keys.ts — the key parsing and routing rules the
 * navigation bar applies to RedStone / Lattice / cluster lookups.
 *
 * No test framework in this repo — same pattern as tests/articles-store.test.mjs:
 * plain node + assert, compiling the single dependency-free TS file with the
 * repo's tsc and importing the emitted ESM.
 *
 *   node tests/nav-keys.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-nav-keys-test-"))

execSync(
  `npx tsc lib/nav-keys.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const nav = await import(pathToFileURL(join(outDir, "nav-keys.js")).href)

let passed = 0
function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    console.error(`  FAIL  ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

console.log("nav-keys")

test("cleanRedstoneKey strips the redstones: prefix and whitespace", () => {
  assert.equal(nav.cleanRedstoneKey("  redstones:alpha  "), "alpha")
  assert.equal(nav.cleanRedstoneKey("alpha"), "alpha")
})

test("redstoneHref encodes the key", () => {
  assert.equal(nav.redstoneHref("redstones:a:b"), "/redstones/a%3Ab")
})

test("redstoneHref is null for an empty or prefix-only key", () => {
  assert.equal(nav.redstoneHref("   "), null)
  assert.equal(nav.redstoneHref("redstones:"), null)
})

test("processLatticeKey distinguishes singular from plural", () => {
  assert.deepEqual(nav.processLatticeKey("lattice:alpha"), { cleanKey: "alpha", isSingular: true })
  assert.deepEqual(nav.processLatticeKey("lattices:alpha"), { cleanKey: "alpha", isSingular: false })
  assert.deepEqual(nav.processLatticeKey("  alpha  "), { cleanKey: "alpha", isSingular: false })
})

test("latticeHref routes singular to /lattice and plural to /lattices", () => {
  assert.equal(nav.latticeHref("lattice:a:b"), "/lattice/a%3Ab")
  assert.equal(nav.latticeHref("lattices:a:b"), "/lattices/a%3Ab")
  assert.equal(nav.latticeHref("plain"), "/lattices/plain")
})

test("latticeHref is null for an empty key", () => {
  assert.equal(nav.latticeHref(""), null)
  assert.equal(nav.latticeHref("lattice:"), null)
})

test("clusterHref encodes the term and rejects blanks", () => {
  assert.equal(nav.clusterHref("  two words "), "/c/two%20words")
  assert.equal(nav.clusterHref("   "), null)
})

console.log(`\n${passed} passed`)
