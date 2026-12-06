/**
 * lib/tide-composer-text.ts: the composer's unsent text belongs to the pane it was typed for
 * (jgwill/Miadi#1123), and the inspector switches it when the open pane changes.
 *
 *   node --test tests/tide-composer-text.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"
import { test } from "node:test"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-composer-text-test-"))
execSync(`npx tsc lib/tide-composer-text.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, { cwd: repoRoot, stdio: "inherit" })
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { composerKey, switchComposer } = await import(pathToFileURL(join(outDir, "tide-composer-text.js")).href)

const a = composerKey("tmux", "263")
const b = composerKey("tmux", "268")

test("text typed for one pane does not follow the person to another pane, and comes back with its own", () => {
  const texts = new Map()
  assert.equal(switchComposer(texts, null, a, ""), "", "the first pane opens empty")
  // Words typed for %263; the open pane becomes %268.
  assert.equal(switchComposer(texts, a, b, "push the main branch once the spec is in"), "")
  assert.equal(switchComposer(texts, b, a, ""), "push the main branch once the spec is in")
})

test("each pane keeps its own text; an emptied box forgets; the same pane keeps what it has", () => {
  const texts = new Map()
  switchComposer(texts, null, a, "")
  assert.equal(switchComposer(texts, a, b, "for a"), "")
  assert.equal(switchComposer(texts, b, a, "for b"), "for a")
  assert.equal(switchComposer(texts, a, b, "  "), "for b")
  assert.equal(switchComposer(texts, b, a, "for b"), "", "a's box was emptied, so it is forgotten")
  assert.equal(switchComposer(texts, a, a, "still typing"), "still typing")
  assert.notEqual(composerKey("herdr", "268"), b)
})

test("the inspector switches the composer's text on every change of the open pane", () => {
  const source = readFileSync(join(repoRoot, "components/tide/pane-inspector.tsx"), "utf8")
  const effect = source.indexOf("const key = composerKey(isHerdr ? \"herdr\" : \"tmux\", paneParam)")
  assert.ok(effect > 0)
  assert.match(source.slice(effect, effect + 400), /setMessage\(switchComposer\(composerTexts\.current, composerPane\.current, key, messageNow\.current\)\)/)
  // That effect is the pane-change one: it also resets the screen it reads.
  assert.match(source.slice(effect, effect + 400), /setPeek\(null\)/)
})
