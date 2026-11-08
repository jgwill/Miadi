/**
 * Unit tests for lib/tide-annotate-presence.ts: who is writing a note on which
 * block of a pane's reply, one file per writer, a line per change.
 *
 *   node tests/tide-annotate-presence.test.mjs
 *
 * Ref: jgwill/Miadi#643
 */

import { execSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
// Compiled inside the repo, beside the other test builds.
mkdirSync(join(repoRoot, "node_modules", ".cache"), { recursive: true })
const outDir = mkdtempSync(join(repoRoot, "node_modules", ".cache", "tide-annotate-presence-test-"))
const tscArgs = `lib/tide-annotate-presence.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`
try {
  execSync(`npx tsc --ignoreConfig ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
} catch {
  execSync(`npx tsc ${tscArgs}`, { cwd: repoRoot, stdio: "inherit" })
}
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { recordPresence, readPresence, freshPresence, presenceRoot, WRITING_FRESH_MS } = await import(pathToFileURL(join(outDir, "tide-annotate-presence.js")).href)

let passed = 0
let failed = 0
async function test(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${err.message}`)
  }
}

const root = mkdtempSync(join(tmpdir(), "tide-presence-"))
const base = { person_id: "node:g", person_name: "Guillaume", client: "terminal", where: "annotating-t2:0.0", pane: "%113", doc: "/r/reply.md", block: 4, chars: 0 }
const t0 = new Date("2026-10-31T11:00:00Z")

await test("a writer is present while writing and after keeping a note, and gone once it leaves", async () => {
  let now = await recordPresence({ ...base, state: "writing" }, root, t0)
  assert.deepEqual(now.map((e) => [e.person_name, e.state, e.block]), [["Guillaume", "writing", 4]])
  now = await recordPresence({ ...base, state: "kept", chars: 42 }, root, new Date(t0.getTime() + 1000))
  assert.deepEqual(now.map((e) => [e.state, e.chars]), [["kept", 42]])
  now = await recordPresence({ ...base, state: "left" }, root, new Date(t0.getTime() + 2000))
  assert.deepEqual(now, [])
})

await test("two writers on one reply each keep their own entry, newest first", async () => {
  await recordPresence({ ...base, state: "writing" }, root, t0)
  await recordPresence({ ...base, person_id: "node:m", person_name: "Mia", client: "web", where: "the cockpit", block: 2, state: "writing" }, root, new Date(t0.getTime() + 500))
  const now = await readPresence("%113", root, t0.getTime() + 1000)
  assert.deepEqual(now.map((e) => e.person_name), ["Mia", "Guillaume"])
  assert.deepEqual(await readPresence("%200", root, t0.getTime()), [], "another pane has its own")
})

await test("a writing not renewed in ten minutes is no longer shown; a kept note shows for a day", async () => {
  const at = t0.toISOString()
  const writing = { ...base, state: "writing", at }
  const kept = { ...base, state: "kept", at }
  assert.equal(freshPresence([writing], t0.getTime() + WRITING_FRESH_MS + 1).length, 0)
  assert.equal(freshPresence([kept], t0.getTime() + WRITING_FRESH_MS + 1).length, 1)
  assert.equal(freshPresence([kept], t0.getTime() + 25 * 3600_000).length, 0)
})

await test("every change is a line in events.jsonl, with no words in it", async () => {
  const lines = readFileSync(join(presenceRoot(root), "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line))
  assert.ok(lines.length >= 5)
  assert.deepEqual(lines.slice(0, 3).map((e) => e.state), ["writing", "kept", "left"])
  assert.deepEqual(Object.keys(lines[0]).sort(), ["at", "block", "chars", "client", "doc", "pane", "person_id", "person_name", "state", "where"])
  assert.ok(existsSync(presenceRoot(root)))
})

console.log(`\n${passed} passed, ${failed} failed`)
if (failed) process.exit(1)
