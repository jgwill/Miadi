/**
 * Unit tests for lib/memory-prompt.ts, the template the circles' memory is
 * asked with. Same pattern as wall.test.mjs.
 *
 *   node tests/memory-prompt.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-memory-prompt-test-"))
execSync(`npx tsc lib/memory-prompt.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, { cwd: repoRoot, stdio: "inherit" })
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { DEFAULT_MEMORY_TEMPLATE, renderMemoryPrompt, templateProblem, templateVariables } = await import(pathToFileURL(join(outDir, "memory-prompt.js")).href)

let passed = 0
const test = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`) }
const values = { question: " What did we commit to? ", person: "Guillaume", circles: 2, ceremonies: 5, circle_names: ["Episode 564 Root Circle", "Episode 1001 Root Circle"], today: "2026-10-29" }

test("the built-in template fills every variable and keeps the question", () => {
  const out = renderMemoryPrompt(DEFAULT_MEMORY_TEMPLATE, values)
  assert.ok(out.includes("Guillaume asks: What did we commit to?"))
  assert.ok(out.includes("5 ceremonies of 2 circles: Episode 564 Root Circle; Episode 1001 Root Circle."))
  assert.ok(!/\{\{/.test(out))
  assert.equal(templateProblem(DEFAULT_MEMORY_TEMPLATE), null)
})

test("a template without {{question}} still carries the question, at the end", () => {
  const out = renderMemoryPrompt("Answer briefly for {{person}}.", values)
  assert.equal(out, "Answer briefly for Guillaume.\n\nWhat did we commit to?")
})

test("more than twelve circle names are counted, not listed", () => {
  const names = Array.from({ length: 15 }, (_, i) => `C${i + 1}`)
  const out = renderMemoryPrompt("{{circle_names}}", { ...values, circle_names: names })
  assert.ok(out.startsWith("C1; C2;"))
  assert.ok(out.includes("C12; and 3 more"))
})

test("an unknown variable, an empty or an oversized template is refused with the reason", () => {
  assert.match(templateProblem("Hi {{nobody}}"), /names \{\{nobody\}\}/)
  assert.match(templateProblem("   "), /empty/)
  assert.match(templateProblem("x".repeat(8001)), /at most 8000/)
  assert.deepEqual(templateVariables("{{question}} {{person}} {{ question }}"), ["question", "person"])
})

test("the language is named in the built-in template, and appended last to one that never names it (jgwill/Miadi#1013)", () => {
  const out = renderMemoryPrompt(DEFAULT_MEMORY_TEMPLATE, { ...values, language: "English" })
  assert.ok(out.includes("Write your whole answer in English, whatever language"))
  assert.ok(!/\{\{/.test(out))
  const old = "{{person}} asks: {{question}}\n\nAnswer in the language of the question."
  const appended = renderMemoryPrompt(old, { ...values, language: "French (français)" })
  assert.ok(appended.endsWith("Write your whole answer in French (français), whatever language the question, the earlier turns or the records are in."))
  const both = renderMemoryPrompt("Hello", { ...values, language: "English" })
  assert.ok(both.endsWith("What did we commit to?\n\nWrite your whole answer in English, whatever language the question, the earlier turns or the records are in."))
  assert.equal(renderMemoryPrompt(old, values), "Guillaume asks: What did we commit to?\n\nAnswer in the language of the question.")
  assert.ok(renderMemoryPrompt(DEFAULT_MEMORY_TEMPLATE, values).includes("in the language of the question, whatever"))
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
