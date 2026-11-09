/**
 * Unit tests for lib/memory-reply-rule.ts: who may reply in a conversation with
 * the memory. Same pattern as memory-prompt.test.mjs.
 *
 *   node tests/memory-reply-rule.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-memory-reply-rule-test-"))
execSync(`npx tsc lib/memory-reply-rule.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, { cwd: repoRoot, stdio: "inherit" })
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { replyRight } = await import(pathToFileURL(join(outDir, "memory-reply-rule.js")).href)

let passed = 0
const test = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`) }
const nobody = { person: true, holds: false, shared: true, placed: true, facilitates: false, asks: false, repliesShared: false }

test("in a shared conversation, a reader with no right reads it and is told why they may not reply", () => {
  const r = replyRight(nobody)
  assert.equal(r.reply, false)
  assert.match(r.refused, /permission an admin gives/)
})

test("the one who shared it replies with no permission at all", () => {
  assert.deepEqual(replyRight({ ...nobody, holds: true }), { reply: true })
})

test("a facilitator of the ceremony's circle replies with no permission at all", () => {
  assert.deepEqual(replyRight({ ...nobody, facilitates: true }), { reply: true })
})

test("reply_shared_memory and ask_memory each open the reply", () => {
  assert.deepEqual(replyRight({ ...nobody, repliesShared: true }), { reply: true })
  assert.deepEqual(replyRight({ ...nobody, asks: true }), { reply: true })
})

test("a conversation shared nowhere is its holder's, and continuing it needs ask_memory", () => {
  const priv = { ...nobody, shared: false }
  assert.match(replyRight({ ...priv, asks: true, facilitates: true, repliesShared: true }).refused, /Only the one who holds/)
  assert.match(replyRight({ ...priv, holds: true }).refused, /Asking the memory/)
  assert.deepEqual(replyRight({ ...priv, holds: true, asks: true }), { reply: true })
})

test("nobody replies away from where a conversation continues, and a legacy token keeps nothing", () => {
  assert.match(replyRight({ ...nobody, holds: true, asks: true, placed: false }).refused, /where it was opened/)
  assert.match(replyRight({ ...nobody, person: false, asks: true }).refused, /Sign in as a person/)
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
