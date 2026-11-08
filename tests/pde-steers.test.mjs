/**
 * Unit test for lib/pde/steers.ts — the reader that turns `miaco steer`'s
 * `steers/<YYMMDDHHMMSS>.md` artifacts into the `PdeSteerRef` records the
 * /pde workbench renders on its Steers tab.
 *
 * Fixtures are written into a temp folder in the miaco format, so the test runs
 * on any host. One case additionally reads a real steer folder when present.
 * Both modules carry only `import type` for repo-internal types, so node's type
 * stripping loads them directly.
 *
 *   node --test tests/pde-steers.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const { parseSteerMarkdown, timestampFromSteerName, readSteers, countSteers } = await import(
  "../lib/pde/steers.ts"
)
const { pdeFromDetail } = await import("../components/pde-workbench/from-api.ts")

/** Exactly what miaco's persistSteerArtifact writes. */
function steerFile(prompt, response, { engine = "codex", model = "gpt-5.5", sessionId = "019dd53e-aee5-7be2-adfe-7ce7a8e78127", ts = "2026-04-28T19:51:54.124Z" } = {}) {
  return [
    "# PDE Steer",
    "",
    `- Engine: ${engine}${model ? ` (${model})` : ""}`,
    `- Session ID: ${sessionId}`,
    `- Timestamp: ${ts}`,
    "",
    "## Prompt",
    "",
    "```text",
    prompt,
    "```",
    "",
    "## Response",
    "",
    response,
    "",
  ].join("\n")
}

function makePdeFolder(files) {
  const dir = mkdtempSync(path.join(tmpdir(), "pde-steers-"))
  const steers = path.join(dir, "steers")
  mkdirSync(steers)
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(steers, name), content, "utf-8")
  }
  return dir
}

test("timestampFromSteerName reads YYMMDDHHMMSS", () => {
  assert.equal(timestampFromSteerName("260428155154.md"), "2026-04-28T15:51:54.000Z")
  assert.equal(timestampFromSteerName("notes.md"), null)
})

test("parseSteerMarkdown splits headers, prompt and response", () => {
  const parsed = parseSteerMarkdown(
    "260428155154.md",
    steerFile("resolve the obvious ambiguities", "🧠: Edited the PDE packet.\n\n🌸: Fewer dangling questions."),
  )
  assert.equal(parsed.engine, "codex")
  assert.equal(parsed.model, "gpt-5.5")
  assert.equal(parsed.sessionId, "019dd53e-aee5-7be2-adfe-7ce7a8e78127")
  assert.equal(parsed.ts, "2026-04-28T19:51:54.124Z")
  assert.equal(parsed.prompt, "resolve the obvious ambiguities")
  assert.equal(parsed.response, "🧠: Edited the PDE packet.\n\n🌸: Fewer dangling questions.")
})

test("parseSteerMarkdown tolerates a file with no headers", () => {
  const parsed = parseSteerMarkdown("260501120000.md", "# PDE Steer\n\nhand-written note\n")
  assert.equal(parsed.ts, "2026-05-01T12:00:00.000Z", "falls back to the filename")
  assert.equal(parsed.engine, "")
  assert.equal(parsed.model, null)
  assert.equal(parsed.prompt, "")
  assert.equal(parsed.response, "")
})

test("parseSteerMarkdown keeps an engine with no model", () => {
  const parsed = parseSteerMarkdown("260501120000.md", steerFile("p", "r", { model: "" }))
  assert.equal(parsed.engine, "codex")
  assert.equal(parsed.model, null)
})

test("readSteers returns the folder oldest first", async () => {
  const dir = makePdeFolder({
    "260428155154.md": steerFile("second", "B", { ts: "2026-04-28T19:51:54.124Z" }),
    "260428140000.md": steerFile("first", "A", { ts: "2026-04-28T18:00:00.000Z" }),
    "README.txt": "not a steer",
  })
  const steers = await readSteers(dir)
  assert.equal(steers.length, 2)
  assert.deepEqual(steers.map((s) => s.prompt), ["first", "second"])
  assert.equal(steers[0].name, "260428140000.md")
  assert.equal(steers[0].path, path.join(dir, "steers", "260428140000.md"))
  assert.equal(steers[0].truncated, false)
  assert.ok(steers[0].size_bytes > 0)
  assert.equal(countSteers(dir), 2)
})

test("readSteers on a folder with no steers/ is empty, not an error", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "pde-nosteers-"))
  assert.deepEqual(await readSteers(dir), [])
  assert.equal(countSteers(dir), 0)
})

test("pdeFromDetail carries steers newest first", () => {
  const detail = {
    eventType: "pde_decomposition",
    eventId: "93d1d7b7-7e99-4b5a-b257-26c2fc778247",
    timestamp: "2026-04-28T18:00:19.909Z",
    decomposition: { id: "93d1d7b7-7e99-4b5a-b257-26c2fc778247", timestamp: "2026-04-28T18:00:19.909Z", prompt: "p", result: {}, options: {} },
    workdir: "/tmp/x",
    processedAt: "2026-04-28T18:00:19.909Z",
    workflow: "fs",
    validation: null,
    source: "fs",
    meta: { engine: "codex", session_id: "019dd53e-aee5-7be2-adfe-7ce7a8e78127" },
    steers: [
      { name: "a.md", path: "/tmp/x/steers/a.md", ts: "2026-04-28T18:00:00.000Z", engine: "codex", model: "gpt-5.5", sessionId: "s1", prompt: "first", response: "A", truncated: false, size_bytes: 10 },
      { name: "b.md", path: "/tmp/x/steers/b.md", ts: "2026-04-28T19:51:54.124Z", engine: "codex", model: "gpt-5.5", sessionId: "s1", prompt: "second", response: "B", truncated: false, size_bytes: 10 },
    ],
  }
  const pde = pdeFromDetail(detail)
  assert.equal(pde.steers.length, 2)
  assert.deepEqual(pde.steers.map((s) => s.prompt), ["second", "first"])
  assert.equal(pde.steers[0].file, "b.md")
  assert.equal(pde.steers[0].response, "B")
  assert.equal(pde.steers[0].body, "second")
})

test("pdeFromDetail with no steers field yields an empty timeline", () => {
  const pde = pdeFromDetail({
    eventType: "pde_decomposition",
    eventId: "u",
    timestamp: "2026-04-28T18:00:19.909Z",
    decomposition: { id: "u", timestamp: "2026-04-28T18:00:19.909Z", prompt: "p", result: {}, options: {} },
    workdir: "/tmp/x",
    processedAt: "2026-04-28T18:00:19.909Z",
    workflow: "fs",
    validation: null,
    source: "fs",
  })
  assert.deepEqual(pde.steers, [])
})

// The folder from the report that started this: the UI said "No steers yet"
// while this artifact sat on disk. Skipped on hosts that do not carry it.
const REAL = "/home/mia/.openclaw/workspace/.pde/2604281400--93d1d7b7-7e99-4b5a-b257-26c2fc778247"
test("reads the openclaw workspace steer that the UI was missing", { skip: existsSync(path.join(REAL, "steers")) ? false : `${REAL}/steers not on this host` }, async () => {
  const steers = await readSteers(REAL)
  assert.equal(steers.length, 1)
  assert.equal(steers[0].name, "260428155154.md")
  assert.equal(steers[0].engine, "codex")
  assert.equal(steers[0].model, "gpt-5.5")
  assert.equal(steers[0].sessionId, "019dd53e-aee5-7be2-adfe-7ce7a8e78127")
  assert.match(steers[0].prompt, /resolve the most obvious ambiguities/)
  assert.match(steers[0].response, /^🧠: Edited the PDE packet/)
})

test("a prompt containing a markdown heading does not end the section early", () => {
  const raw = [
    "# PDE Steer",
    "",
    "- Engine: copilot (gpt-5-mini)",
    "- Session ID: s1",
    "- Timestamp: 2026-05-17T19:42:46.284Z",
    "",
    "## Prompt",
    "",
    "```text",
    "organize them into sections:",
    "## Primary Intent",
    "## Secondary Intents",
    "```",
    "",
    "## Response",
    "",
    "## Primary Intent",
    "Survey Hookdeck.",
    "",
  ].join("\n")
  const parsed = parseSteerMarkdown("260517154246.md", raw)
  assert.equal(parsed.prompt, "organize them into sections:\n## Primary Intent\n## Secondary Intents")
  assert.equal(parsed.response, "## Primary Intent\nSurvey Hookdeck.")
})
