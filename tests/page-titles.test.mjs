/**
 * Every page names itself in the browser tab as "<place> - Miadi Factory",
 * with a place name short enough that an iPad tab still shows " - Mia"
 * (lib/page-title.ts).
 *
 * Same pattern as tests/nav-keys.test.mjs: plain node + assert, compiling the
 * dependency-free lib/page-title.ts with the repo's tsc. The routes are read
 * as source: a page's title comes from its own metadata or from the nearest
 * layout above it that names itself.
 *
 *   node tests/page-titles.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname, relative } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const appDir = join(repoRoot, "app")
const outDir = mkdtempSync(join(tmpdir(), "miadi-page-titles-test-"))

execSync(
  `npx tsc lib/page-title.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const titles = await import(pathToFileURL(join(outDir, "page-title.js")).href)

/** Pages that render nothing of their own, so no tab ever shows them. */
const NO_TITLE_NEEDED = new Map([
  ["lattice/[key]/page.tsx", "redirects to /lattices/[key]"],
  ["inquiry/[id]/page.tsx", "redirects to /inquiries/[id]"],
  ["ncp/desk/page.tsx", "redirects to the desk last opened, or to sign-in"],
])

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

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else out.push(path)
  }
  return out
}

const files = walk(appDir).filter((f) => /\/(page|layout)\.tsx$/.test(f))
const pages = files.filter((f) => f.endsWith("/page.tsx"))
const read = (f) => readFileSync(f, "utf8")
const rel = (f) => relative(appDir, f)

/** The source of `export const metadata` and of `generateMetadata`, where a segment's title is set. */
function metadataSource(src) {
  const parts = []
  const stat = src.indexOf("export const metadata")
  if (stat >= 0) {
    const lineEnd = src.indexOf("\n", stat)
    const firstLine = src.slice(stat, lineEnd)
    parts.push(/\}\s*;?\s*$/.test(firstLine) ? firstLine : src.slice(stat, src.indexOf("\n}", stat) + 2))
  }
  const gen = src.indexOf("export async function generateMetadata")
  if (gen >= 0) parts.push(src.slice(gen, src.indexOf("\n}\n", gen) + 2))
  return parts.join("\n")
}

const namesItself = (f) => /title:\s*pageTitle\(/.test(metadataSource(read(f)))

test("pageTitle names the place and hands on the template", () => {
  assert.deepEqual(titles.pageTitle("Repositories"), { default: "Repositories", template: "%s - Miadi Factory" })
  assert.equal(titles.TITLE_TEMPLATE.replace("%s", "Repositories"), "Repositories - Miadi Factory")
})

test("fitTitle takes the first name that fits, else the last", () => {
  assert.equal(titles.fitTitle("Memory dream", "Memory"), "Memory dream")
  assert.equal(titles.fitTitle("Memory session:2026", "Memory"), "Memory")
  assert.equal(titles.fitTitle("A name far too long for a tab"), "A name far too long for a tab")
})

test("every page has a title from itself or a layout above it", () => {
  const missing = []
  for (const page of pages) {
    if (NO_TITLE_NEEDED.has(rel(page))) continue
    if (rel(page) === "page.tsx") continue // the home page: checked below
    let dir = dirname(page)
    let found = namesItself(page)
    while (!found && dir !== appDir) {
      const layout = join(dir, "layout.tsx")
      found = existsSync(layout) && namesItself(layout)
      dir = dirname(dir)
    }
    if (!found) missing.push(rel(page))
  }
  assert.deepEqual(missing, [], `pages with no title of their own:\n  ${missing.join("\n  ")}`)
})

test("the home page is the factory's own name", () => {
  assert.match(metadataSource(read(join(appDir, "page.tsx"))), /title:\s*\{\s*absolute:\s*SITE_NAME\s*\}/)
})

test("every title goes through pageTitle, so the template reaches the segments below", () => {
  const plain = []
  for (const f of files) {
    if (rel(f) === "page.tsx") continue
    for (const m of metadataSource(read(f)).matchAll(/\btitle:(?!\s*pageTitle\()\s*(.{0,40})/g)) {
      plain.push(`${rel(f)}: title: ${m[1]}`)
    }
  }
  assert.deepEqual(plain, [], `titles set without pageTitle:\n  ${plain.join("\n  ")}`)
})

test(`every written place name fits in ${titles.TITLE_MAX} characters`, () => {
  const long = []
  for (const f of files) {
    const src = read(f)
    for (const m of src.matchAll(/pageTitle\((["'])([^"']*)\1\)/g)) {
      if (m[2].length > titles.TITLE_MAX) long.push(`${rel(f)}: "${m[2]}" (${m[2].length})`)
    }
    for (const m of src.matchAll(/fitTitle\([^)]*?,\s*(["'])([^"']*)\1\s*\)/g)) {
      if (m[2].length > titles.TITLE_MAX) long.push(`${rel(f)}: fallback "${m[2]}" (${m[2].length})`)
    }
  }
  assert.deepEqual(long, [], `place names too long for a tab:\n  ${long.join("\n  ")}`)
})

console.log(`\n${passed} passed${process.exitCode ? ", some failed" : ""}`)
