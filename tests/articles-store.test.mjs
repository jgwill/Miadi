/**
 * Unit tests for the article store (app/articles/lib/articleStore.ts) —
 * save-with-snapshot, version listing/reading, and slug containment.
 *
 * No test framework in this repo — same pattern as tests/chronicle-dsl.test.mjs:
 * plain node + assert. articleStore.ts is dependency-free (node builtins only),
 * so we compile that single file with the repo's tsc and import the emitted ESM.
 *
 * The store resolves its directories from process.cwd(), so the test chdirs
 * into a temp root — nothing under app/articles/files/ is touched.
 *
 *   node tests/articles-store.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-articles-test-"))
const workRoot = mkdtempSync(join(tmpdir(), "miadi-articles-cwd-"))

execSync(
  `npx tsc app/articles/lib/articleStore.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const originalCwd = process.cwd()
process.chdir(workRoot)
mkdirSync(join(workRoot, "app/articles/files"), { recursive: true })

const store = await import(pathToFileURL(join(outDir, "articleStore.js")).href)

let passed = 0
function test(name, fn) {
  try {
    fn()
    passed++
    console.log(`  ✓ ${name}`)
  } catch (err) {
    console.error(`  ✗ ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

console.log("\nslug containment")

test("accepts a normal article slug", () => {
  assert.equal(store.isValidSlug("episode-311-the-running-world-202608061230"), true)
})

test("rejects traversal, separators, and non-strings", () => {
  for (const bad of ["../secret", "a/b", "..", "", ".hidden", null, 42, "with space"]) {
    assert.equal(store.isValidSlug(bad), false, `expected ${JSON.stringify(bad)} to be rejected`)
  }
})

test("articlePath throws rather than sanitizing a bad slug", () => {
  assert.throws(() => store.articlePath("../../etc/passwd"), /invalid slug/)
})

console.log("\nsave and snapshot")

test("first save creates the file with no snapshot", () => {
  const result = store.saveArticle("first-article", "# One\n")
  assert.equal(result.created, true)
  assert.equal(result.snapshot, null)
  assert.equal(store.readArticleRaw("first-article"), "# One\n")
  assert.deepEqual(store.listVersions("first-article"), [])
})

test("a changed save snapshots the PREVIOUS content", () => {
  const result = store.saveArticle("first-article", "# Two\n")
  assert.equal(result.created, false)
  assert.ok(result.snapshot, "expected a snapshot id")
  assert.equal(store.readArticleRaw("first-article"), "# Two\n")
  assert.equal(store.readVersion("first-article", result.snapshot), "# One\n")
})

test("an unchanged save takes no snapshot", () => {
  const before = store.listVersions("first-article").length
  const result = store.saveArticle("first-article", "# Two\n")
  assert.equal(result.snapshot, null)
  assert.equal(store.listVersions("first-article").length, before)
})

test("same-millisecond saves do not overwrite each other", () => {
  const frozen = new Date("2026-08-15T10:30:00.123Z")
  store.saveArticle("collide", "v1\n", frozen)
  const a = store.saveArticle("collide", "v2\n", frozen)
  const b = store.saveArticle("collide", "v3\n", frozen)
  assert.notEqual(a.snapshot, b.snapshot)
  assert.equal(store.readVersion("collide", a.snapshot), "v1\n")
  assert.equal(store.readVersion("collide", b.snapshot), "v2\n")
})

console.log("\nversion history")

test("versions list newest first with size and timestamp", () => {
  const versions = store.listVersions("collide")
  assert.equal(versions.length, 2)
  assert.ok(versions[0].id.localeCompare(versions[1].id) > 0, "expected newest first")
  for (const v of versions) {
    assert.ok(v.size > 0)
    assert.ok(!Number.isNaN(Date.parse(v.savedAt)))
  }
})

test("versionId is a sortable UTC stamp", () => {
  assert.equal(store.versionId(new Date("2026-08-15T10:30:00.123Z")), "20260815103000123")
})

test("readVersion refuses a malformed or unknown id", () => {
  assert.equal(store.readVersion("collide", "../../../etc/passwd"), null)
  assert.equal(store.readVersion("collide", "notanid"), null)
  assert.equal(store.readVersion("collide", "20000101000000000"), null)
})

test("a missing article reads as null, not an error", () => {
  assert.equal(store.readArticleRaw("no-such-article"), null)
  assert.equal(store.articleExists("no-such-article"), false)
  assert.deepEqual(store.listVersions("no-such-article"), [])
})

test("restoring a version is just another save", () => {
  const [oldest] = store.listVersions("collide").slice(-1)
  const restored = store.readVersion("collide", oldest.id)
  store.saveArticle("collide", restored)
  assert.equal(store.readArticleRaw("collide"), restored)
})

console.log("\nfiles land where parseArticles reads")

test("saved articles appear as .md in app/articles/files", () => {
  const file = join(workRoot, "app/articles/files/first-article.md")
  assert.ok(existsSync(file))
  assert.equal(readFileSync(file, "utf-8"), "# Two\n")
})

process.chdir(originalCwd)
rmSync(outDir, { recursive: true, force: true })
rmSync(workRoot, { recursive: true, force: true })

console.log(`\n${passed} assertions passed`)
if (process.exitCode) console.error("FAILURES — see above")
