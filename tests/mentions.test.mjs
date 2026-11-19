/**
 * Unit tests for lib/mentions.ts: `@Name` in a talking circle (jgwill/Miadi#1061).
 * Same pattern as turn-response.test.mjs: compile the one dependency-free file
 * with the repo's tsc and import the ESM. The mention rule is held equal to the
 * draft composer's (packages/chronicle-tui/dist/draft.js) when that is built.
 *
 *   node tests/mentions.test.mjs
 */

import { execSync } from "node:child_process"
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-mentions-test-"))
execSync(`npx tsc lib/mentions.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, { cwd: repoRoot, stdio: "inherit" })
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { mentionOf, mentionAt, mentionCandidates, insertMention, splitMentions } = await import(pathToFileURL(join(outDir, "mentions.js")).href)

let passed = 0
const test = async (name, fn) => {
  await fn()
  passed++
  console.log(`ok - ${name}`)
}

const AVA = { id: "node:human:1:ava", name: "Ava" }
const JERRY = { id: "node:human:2:jer", name: "Jerry (Gerico)" }
const JERRY2 = { id: "node:human:3:jer", name: "Jerry" }
const FACTORY = { id: "node:agent:4:mf", name: "Miadi Factory" }

await test("mentionOf drops the part in parentheses and joins words with a hyphen", () => {
  assert.equal(mentionOf("Ava"), "@Ava")
  assert.equal(mentionOf("Jerry (Gerico)"), "@Jerry")
  assert.equal(mentionOf("Miadi Factory"), "@Miadi-Factory")
  assert.equal(mentionOf("  (x) "), "@someone")
})

await test("mentionOf is the draft composer's rule", async () => {
  const built = join(repoRoot, "packages/chronicle-tui/dist/draft.js")
  if (!existsSync(built)) return console.log("  (chronicle-tui not built, parity skipped)")
  const tui = await import(pathToFileURL(built).href)
  for (const name of ["Ava", "Jerry (Gerico)", "Miadi Factory", "Mino-Bimaadizi-Daa", "Gérico", "a.b c_d", ""]) assert.equal(mentionOf(name), tui.mentionOf(name), name)
})

await test("mentionAt finds the @word before the caret, and only after a space or the start", () => {
  assert.deepEqual(mentionAt("hello @Je", 9), { start: 6, query: "Je" })
  assert.deepEqual(mentionAt("@", 1), { start: 0, query: "" })
  assert.equal(mentionAt("mail me@host", 12), null)
  assert.equal(mentionAt("hello @Je and", 13), null)
})

await test("mentionCandidates matches the mention's start or a part of the name", () => {
  const people = [AVA, JERRY, FACTORY, AVA]
  assert.deepEqual(mentionCandidates("je", people).map((p) => p.id), [JERRY.id])
  assert.deepEqual(mentionCandidates("fact", people).map((p) => p.id), [FACTORY.id])
  assert.deepEqual(mentionCandidates("", people).map((p) => p.id), [AVA.id, JERRY.id, FACTORY.id])
  const LABEL = { id: "node:human:5:gm", name: "gmusic (Jerry's label)" }
  assert.deepEqual(mentionCandidates("je", [LABEL, JERRY]).map((p) => p.id), [JERRY.id, LABEL.id])
})

await test("insertMention writes the mention and a space, and puts the caret after it", () => {
  assert.deepEqual(insertMention("ask @Je now", { start: 4, query: "Je" }, JERRY), { value: "ask @Jerry now", caret: 11 })
  assert.deepEqual(insertMention("@", { start: 0, query: "" }, FACTORY), { value: "@Miadi-Factory ", caret: 15 })
})

await test("splitMentions links a mention only one person carries", () => {
  const parts = splitMentions("Thanks @Ava and @Miadi-Factory, cc @Nobody.", [AVA, FACTORY])
  assert.deepEqual(parts.map((p) => [p.text, p.person?.id]), [["Thanks ", undefined], ["@Ava", AVA.id], [" and ", undefined], ["@Miadi-Factory", FACTORY.id], [", cc @Nobody.", undefined]])
  assert.deepEqual(splitMentions("@Jerry, look", [JERRY, JERRY2]), [{ text: "@Jerry, look" }])
  assert.deepEqual(splitMentions("mail ava@Ava.org", [AVA]), [{ text: "mail ava@Ava.org" }])
  assert.deepEqual(splitMentions("no mention", [AVA]), [{ text: "no mention" }])
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
