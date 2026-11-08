/**
 * Unit tests for lib/tide-view-url.ts: what the open pane shows, kept in the
 * cockpit's URL so a bookmark comes back to it.
 *
 *   node tests/tide-view-url.test.mjs
 *
 * Ref: jgwill/Miadi#817
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-view-url-test-"))
const tscArgs = `lib/tide-view-url.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const { readInspectorView, writeInspectorView, sameView, EMPTY_VIEW, readCockpitTab, writeCockpitTab } = await import(pathToFileURL(join(outDir, "tide-view-url.js")).href)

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

const read = (s) => readInspectorView(new URLSearchParams(s))
const write = (s, view) => {
  const q = new URLSearchParams(s)
  writeInspectorView(q, view)
  return q.toString()
}

test("a URL that says nothing opens the conversation", () => {
  assert.deepEqual(read("mux=tmux&pane=%2512"), EMPTY_VIEW)
})

test("full screen, annotating, and the part in focus are read back", () => {
  assert.deepEqual(read("full=1"), { full: true, annotate: false, part: null })
  assert.deepEqual(read("annotate=1&part=4"), { full: true, annotate: true, part: 4 })
  assert.deepEqual(read("annotate=true&part=0"), { full: true, annotate: true, part: 0 })
})

test("a part without annotate, or a part that is not a number, is ignored", () => {
  assert.deepEqual(read("part=4"), EMPTY_VIEW)
  assert.deepEqual(read("annotate=1&part=-1"), { full: true, annotate: true, part: null })
  assert.deepEqual(read("annotate=1&part=4x"), { full: true, annotate: true, part: null })
  assert.deepEqual(read("full=0&annotate=no"), EMPTY_VIEW)
})

test("writing keeps the pane's own keys and replaces only the view's", () => {
  assert.equal(write("mux=tmux&pane=%2512&full=1&part=2", EMPTY_VIEW), "mux=tmux&pane=%2512")
  assert.equal(write("mux=tmux&pane=%2512", { full: true, annotate: false, part: null }), "mux=tmux&pane=%2512&full=1")
  // Annotating is full screen already: `full` is not written beside it.
  assert.equal(write("mux=tmux&pane=%2512&full=1", { full: true, annotate: true, part: 3 }), "mux=tmux&pane=%2512&annotate=1&part=3")
})

test("what is written reads back the same", () => {
  for (const view of [EMPTY_VIEW, { full: true, annotate: false, part: null }, { full: true, annotate: true, part: null }, { full: true, annotate: true, part: 7 }]) {
    assert.ok(sameView(read(write("", view)), view), JSON.stringify(view))
  }
})

test("the cockpit's tab: panes write nothing, drafts and a new session on a team come back", () => {
  const tabOf = (s) => readCockpitTab(new URLSearchParams(s))
  const writeTab = (s, tab, team) => {
    const q = new URLSearchParams(s)
    writeCockpitTab(q, tab, team)
    return q.toString()
  }
  assert.deepEqual(tabOf("mux=tmux&pane=%2512"), { tab: "panes", team: null })
  assert.deepEqual(tabOf("view=nonsense&team=T1"), { tab: "panes", team: null })
  assert.deepEqual(tabOf("view=drafts&team=T1"), { tab: "drafts", team: null })
  assert.deepEqual(tabOf("view=new&team=T1"), { tab: "new", team: "T1" })
  assert.deepEqual(tabOf("view=new"), { tab: "new", team: null })
  assert.equal(writeTab("mux=tmux&view=new&team=T1", "panes", "T1"), "mux=tmux")
  assert.equal(writeTab("mux=tmux", "drafts", "T1"), "mux=tmux&view=drafts")
  assert.equal(writeTab("", "new", "T1"), "view=new&team=T1")
  assert.equal(writeTab("view=new&team=T1", "new", null), "view=new")
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
