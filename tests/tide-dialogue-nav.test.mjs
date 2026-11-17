/**
 * lib/tide-dialogue-nav.ts: what the cockpit needs to move through an agent's
 * history inside the pane: the turns a person started, a search over every
 * entry, the names of a group of tool calls, and the time of an entry.
 *
 *   node tests/tide-dialogue-nav.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"
import { test } from "node:test"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-dialogue-nav-test-"))
execSync(
  `npx tsc lib/tide-dialogue-nav.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { dialogueIndex, searchDialogue, toolNamesLine, entryClock, humanWords, plainLine } = await import(
  pathToFileURL(join(outDir, "tide-dialogue-nav.js")).href
)

const human = (text, at, kind = "prompt") => ({ role: "human", kind, text, at })
const agent = (text, at) => ({ role: "agent", kind: "text", text, at })
const tools = (at, ...list) => ({ role: "tools", kind: "tools", text: "", at, tools: list })

const entries = [
  human('<pasted_content id="a9b6">\n# T8 session prompt — link a review\n\nThe brief.\n</pasted_content id="a9b6">', "2026-11-16T13:32:56Z"),
  tools("2026-11-16T13:33:03Z", { name: "Bash", brief: "Find the episode route" }, { name: "Bash", brief: "List tests" }, { name: "Read", brief: "/a/b.ts" }),
  agent("Phase 1 shape is settled.", "2026-11-16T13:34:35Z"),
  human("/rename link-review", "2026-11-16T13:40:00Z", "command"),
  human("and the search too", "2026-11-16T14:02:10Z", "queued"),
  tools("2026-11-16T14:03:00Z", { name: "mcp__claude-in-chrome__navigate", brief: "http://x" }, { name: "Bash", brief: "Run the review tests", input: "npm test", result: "ok 4" }),
  agent("Done. Shall I push?", "2026-11-16T14:20:00Z"),
]

test("the history index holds what a person sent and each reply, with its entry, kind and first words", () => {
  const rows = dialogueIndex(entries)
  assert.deepEqual(rows.map(t => [t.index, t.kind]), [[0, "prompt"], [2, "reply"], [3, "command"], [4, "queued"], [6, "reply"]])
  // A pasted brief is named by its words, not by the tag around it or its markdown.
  assert.equal(rows[0].words, "T8 session prompt — link a review")
  assert.equal(rows[1].words, "Phase 1 shape is settled.")
  assert.equal(rows[3].words, "and the search too")
  assert.equal(rows[0].at, "2026-11-16T13:32:56Z")
})

test("a row's first words are cut to a line", () => {
  const long = "x".repeat(200)
  assert.equal(dialogueIndex([human(long, "2026-11-16T13:00:00Z")])[0].words.length, 90)
  assert.ok(dialogueIndex([human(long, "2026-11-16T13:00:00Z")])[0].words.endsWith("…"))
})

test("plainLine reads markdown as words on one line", () => {
  assert.equal(plainLine('<pasted_content id="a">\n# T8 brief\n\n**Session:** t8-x\n</pasted_content id="a">'), "T8 brief Session: t8-x")
  assert.equal(plainLine("## A1 Phase 1: link a __review__"), "A1 Phase 1: link a review")
  assert.equal(plainLine("keep # inside and a*b"), "keep # inside and a*b")
  // A tool's name and a code word keep their underscores (critic U18).
  assert.equal(plainLine("Ran mcp__claude-in-chrome__navigate and read __dirname"), "Ran mcp__claude-in-chrome__navigate and read __dirname")
  assert.equal(plainLine("(**bold**), and __under__."), "(bold), and under.")
})

test("humanWords drops the paste tags and keeps the person's words", () => {
  assert.equal(humanWords('<pasted_content id="a">\nhello\n</pasted_content id="a">'), "hello")
  assert.equal(humanWords("plain"), "plain")
})

test("a search finds every entry that holds the words, case aside, in order", () => {
  assert.deepEqual(searchDialogue(entries, "PHASE"), [2])
  assert.deepEqual(searchDialogue(entries, "review"), [0, 3, 5])
  // A person's words are read without the paste tag the dialogue does not show.
  assert.deepEqual(searchDialogue(entries, "pasted_content"), [])
  assert.deepEqual(searchDialogue(entries, "  "), [])
  assert.deepEqual(searchDialogue(entries, "nothing like this"), [])
})

test("a search reads a call's shown name and brief, and its input and result only when they were read", () => {
  assert.deepEqual(searchDialogue(entries, "navigate"), [5])
  // The server of an MCP tool is not on the line, so it is not a match.
  assert.deepEqual(searchDialogue(entries, "chrome"), [])
  // The verbatim view shows a call's whole name, so its search reads it (critic U22).
  const verbatim = [tools("2026-11-16T14:03:00Z", { name: "mcp__claude-in-chrome__navigate", brief: "http://x", input: "{}", result: "ok" })]
  assert.deepEqual(searchDialogue(verbatim, "chrome"), [0])
  assert.deepEqual(searchDialogue(entries, "ok 4"), [5])
  assert.deepEqual(searchDialogue(entries, "find the episode"), [1])
})

test("a group of calls names every tool once, in the order it first ran, with its count", () => {
  assert.equal(toolNamesLine(entries[1].tools), "Bash ×2, Read")
  // An MCP tool is named by its own name; the server stays in the hover.
  assert.equal(toolNamesLine(entries[5].tools), "navigate, Bash")
  assert.equal(toolNamesLine([]), "")
})

test("an entry's clock is local hours and minutes, with the day when it is not today", () => {
  const today = new Date(2026, 10, 16, 15, 0)
  const at = new Date(2026, 10, 16, 8, 32).toISOString()
  assert.equal(entryClock(at, today), "08:32")
  const yesterday = new Date(2026, 10, 15, 23, 5).toISOString()
  assert.equal(entryClock(yesterday, today), "15/11 23:05")
  assert.equal(entryClock("", today), null)
  assert.equal(entryClock("not a date", today), null)
})
