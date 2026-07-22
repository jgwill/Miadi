/**
 * Unit tests for the miadi-chronicle:// DSL parser (app/chronicle/lib/dsl.ts).
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md.
 *
 * No test framework in this repo — same pattern as tests/api-parity.test.js:
 * plain node + assert. dsl.ts is dependency-free, so we compile that single
 * file with the repo's tsc into a temp dir and import the emitted ESM.
 *
 *   node tests/chronicle-dsl.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-dsl-test-"))

execSync(
  `npx tsc app/chronicle/lib/dsl.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const dsl = await import(pathToFileURL(join(outDir, "dsl.js")).href)
const { parseMiadiChronicleUri, transformDirectives, findDirectives, extractChronicleUris, isMiadiChronicleUri } = dsl

let passed = 0
function test(name, fn) {
  fn()
  passed++
  console.log(`  ✓ ${name}`)
}

console.log("miadi-chronicle DSL parser")

test("parses a bare number path", () => {
  const p = parseMiadiChronicleUri("miadi-chronicle://126")
  assert.deepEqual(p.segments, ["126"])
  assert.equal(p.episodePath, "126")
  assert.equal(p.fragment, undefined)
})

test("parses journey path, query, options and fragment", () => {
  const p = parseMiadiChronicleUri(
    "miadi-chronicle://092/126?view=wheel&agent=self&mc.show=card#scene=river",
  )
  assert.deepEqual(p.segments, ["092", "126"])
  assert.deepEqual(p.query, { view: "wheel", agent: "self" })
  assert.deepEqual(p.options, { show: "card" })
  assert.equal(p.fragment, "scene=river")
})

test("parses folder-name and date segments", () => {
  assert.deepEqual(
    parseMiadiChronicleUri("miadi-chronicle://2026-07-13-episode-126-mila-ai-indigenous-gathering").segments,
    ["2026-07-13-episode-126-mila-ai-indigenous-gathering"],
  )
  assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle://2026-05-30").segments, ["2026-05-30"])
})

test("rejects malformed input without throwing", () => {
  assert.equal(parseMiadiChronicleUri("https://example.com"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://"), null)
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://bad segment"), null)
  assert.equal(parseMiadiChronicleUri(""), null)
})

test("isMiadiChronicleUri guards scheme", () => {
  assert.equal(isMiadiChronicleUri("miadi-chronicle://126"), true)
  assert.equal(isMiadiChronicleUri("https://x"), false)
  assert.equal(isMiadiChronicleUri(undefined), false)
})

test("findDirectives extracts uri and options", () => {
  const ds = findDirectives('before {{ miadi-chronicle://126 | show=card, label="Mila gathering" }} after')
  assert.equal(ds.length, 1)
  assert.equal(ds[0].uri, "miadi-chronicle://126")
  assert.deepEqual(ds[0].options, { show: "card", label: "Mila gathering" })
})

test("transformDirectives folds options into mc.* link", () => {
  const out = transformDirectives('{{ miadi-chronicle://126 | show=card, label="Mila gathering" }}')
  assert.equal(out, "[Mila gathering](miadi-chronicle://126?mc.show=card&mc.label=Mila%20gathering)")
})

test("transformDirectives preserves query and fragment", () => {
  const out = transformDirectives("{{ miadi-chronicle://092/126?view=wheel#scene=river | show=chip }}")
  assert.equal(out, "[092/126](miadi-chronicle://092/126?view=wheel&mc.show=chip#scene=river)")
})

test("transformDirectives leaves invalid directives literal", () => {
  const src = "{{ miadi-chronicle:// }} and {{ not-a-uri }}"
  assert.equal(transformDirectives(src), src)
})

test("round-trip: folded link re-parses with options", () => {
  const out = transformDirectives('{{ miadi-chronicle://024 | show=card, label="Commit" }}')
  const href = /\((miadi-chronicle:[^)]+)\)/.exec(out)[1]
  const p = parseMiadiChronicleUri(href)
  assert.deepEqual(p.options, { show: "card", label: "Commit" })
})

test("extractChronicleUris collects link + directive forms, deduped", () => {
  const md = [
    "[a](miadi-chronicle://126) text [b](miadi-chronicle://092/126?x=1#f)",
    "{{ miadi-chronicle://126 | show=card }} [c](https://example.com)",
  ].join("\n")
  const uris = extractChronicleUris(md)
  assert.deepEqual(uris.sort(), ["miadi-chronicle://092/126?x=1#f", "miadi-chronicle://126"].sort())
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} tests passed`)
