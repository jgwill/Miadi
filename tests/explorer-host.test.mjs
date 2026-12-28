/**
 * The explorer host (jgwill/Miadi#966). Pure tests of lib/explorer-host.mjs and of
 * lib/staging-read.mjs on a scratch folder, the rules run through Next's own path matcher.
 * The live walk is .mia/explorer-host-966/walk-explorer.mjs.
 *
 *   node tests/explorer-host.test.mjs
 */

import { createRequire } from "node:module"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"
import assert from "node:assert/strict"
import { explorerCeremony, explorerHostName, explorerHostRewrites, explorerReaders, isExplorerHost, mayReadExplorations } from "../lib/explorer-host.mjs"
import { writingHostRewrites, isWritingHost } from "../lib/writing-host.mjs"
import { chapterRewrites } from "../lib/chapter-address.mjs"
import { mediaDoorRewrites } from "../lib/media-door.mjs"
import { ANSWERS_FILE, answerProblem, appendAnswer, explorationDir, intentFile, intentOf, listExplorations, listFiles, partsOf, readAnswers, readListedFile, summaryOf } from "../lib/staging-read.mjs"

const require = createRequire(import.meta.url)
const { pathToRegexp } = require("next/dist/compiled/path-to-regexp")

let passed = 0
async function test(name, fn) {
  await fn()
  passed++
  console.log(`  ✓ ${name}`)
}

const WILLIAM = "node:human:1789710464906:v02y5m"
const SET = { MIADI_EXPLORER_HOST: "explorer.example.org", MIADI_EXPLORER_READERS: WILLIAM, MIADI_EXPLORER_CEREMONY: "cer-1" }
const matches = (source, p) => pathToRegexp(source, [], { strict: true, sensitive: false, delimiter: "/" }).test(p)
function onTheHost(p) {
  const [landing, refusal] = explorerHostRewrites(SET)
  if (p === "/" && matches(landing.source, p)) return "landing"
  return matches(refusal.source, p) ? "refused" : "reached"
}

await test("unset: the host does not exist, nobody reads, no ceremony", () => {
  for (const env of [{}, { MIADI_EXPLORER_HOST: "" }, { MIADI_EXPLORER_HOST: "  " }]) {
    assert.equal(explorerHostName(env), null)
    assert.deepEqual(explorerHostRewrites(env), [])
    assert.equal(isExplorerHost("explorer.example.org", env), false)
    assert.deepEqual(explorerReaders(env), [])
    assert.equal(explorerCeremony(env), null)
    assert.equal(mayReadExplorations({ person: { id: WILLIAM } }, env), false)
  }
})

await test("unset: next.config.mjs has the site's own rules, and none for a host", async () => {
  const saved = { w: process.env.MIADI_WRITING_HOST, e: process.env.MIADI_EXPLORER_HOST }
  delete process.env.MIADI_WRITING_HOST
  delete process.env.MIADI_EXPLORER_HOST
  const config = (await import("../next.config.mjs")).default
  assert.deepEqual(await config.rewrites(), { beforeFiles: mediaDoorRewrites(), afterFiles: chapterRewrites(), fallback: [] })
  assert.ok([...mediaDoorRewrites(), ...chapterRewrites()].every((rule) => !rule.has), "no rule of the site asks for a host")
  if (saved.w !== undefined) process.env.MIADI_WRITING_HOST = saved.w
  if (saved.e !== undefined) process.env.MIADI_EXPLORER_HOST = saved.e
})

await test("set: only that host counts, whatever its port or case", () => {
  assert.equal(isExplorerHost("explorer.example.org", SET), true)
  assert.equal(isExplorerHost("EXPLORER.example.ORG:443", SET), true)
  for (const other of ["xexplorer.example.org", "explorer.example.org.evil.test", "miadi.sanctuaireagentique.com", null]) assert.equal(isExplorerHost(other, SET), false)
})

await test("every rule asks for that host, its dots read as dots", () => {
  for (const rule of explorerHostRewrites(SET)) {
    const anchored = new RegExp(`^${rule.has[0].value}$`)
    assert.ok(anchored.test("explorer.example.org"))
    assert.ok(!anchored.test("explorerXexample.org"))
  }
})

await test("/ goes to the list, and the list, the reader, sign-in and their doors are reached", () => {
  assert.equal(onTheHost("/"), "landing")
  assert.equal(explorerHostRewrites(SET)[0].destination, "/explorer")
  for (const p of ["/explorer", "/explorer/screenwalk-inquiry-method-261107", "/me", "/api/chronicle/staging", "/api/chronicle/staging/a-slug", "/api/chronicle/staging/a-slug/answers", "/api/chronicle/staging/transcribe", "/api/identity/me", "/api/identity/login", "/api/identity/tokens", "/_next/static/chunks/main.js", "/favicon.ico", "/robots.txt"]) {
    assert.equal(onTheHost(p), "reached", p)
  }
})

await test("everything else of the factory answers 404 there", () => {
  for (const p of ["/ncp", "/ncp/desk", "/ncp/desk/560", "/api/ncp/desk/560", "/chronicle", "/chronicle/books", "/circles", "/admin", "/tide", "/missions", "/docs", "/register", "/explorerish", "/me/anything", "/api/chronicle/open", "/api/chronicle/stagingish", "/api/chronicle/episodes/567", "/api/tide/agents", "/api/voice/transcribe"]) {
    assert.equal(onTheHost(p), "refused", p)
  }
  assert.throws(() => readFileSync(new URL("../app/explorer-host/not-on-this-host/page.tsx", import.meta.url)))
})

await test("the writing host does not reach the explorer, and its own routes keep their shape", () => {
  const env = { MIADI_WRITING_HOST: "write.example.org" }
  const [landing, refusal] = writingHostRewrites(env)
  assert.equal(landing.destination, "/ncp/desk")
  assert.equal(refusal.destination, "/writing-host/not-on-this-host")
  for (const p of ["/explorer", "/explorer/a", "/api/chronicle/staging", "/api/chronicle/staging/a/answers"]) assert.ok(matches(refusal.source, p), p)
  assert.equal(isWritingHost("explorer.example.org", env), false)
})

await test("one person may read, and a shared token is no person", () => {
  assert.equal(mayReadExplorations({ person: { id: WILLIAM } }, SET), true)
  assert.equal(mayReadExplorations({ person: { id: "node:agent:1790889011183:l2wej3" } }, SET), false)
  assert.equal(mayReadExplorations({ system: "writer", person: { id: WILLIAM } }, SET), false)
  assert.equal(mayReadExplorations(null, SET), false)
  assert.deepEqual(explorerReaders({ MIADI_EXPLORER_READERS: ` ${WILLIAM} , other ,` }), [WILLIAM, "other"])
})

// A scratch staging root, with everything a request must never reach
const scratch = mkdtempSync(path.join(os.tmpdir(), "explorer-test-"))
const root = path.join(scratch, "staging")
const outside = path.join(scratch, "outside.md")
const put = (p, text) => {
  const full = path.join(root, p)
  mkdirSync(path.dirname(full), { recursive: true })
  writeFileSync(full, text)
}
writeFileSync(outside, "# outside\n")
put("one-261107/AGENTS.md", "# The title of one\n\nStaged 2026-11-07 by Mino, the seat. Follows miadisabelle/chronicle-sessions#48.\n\n## Intent, in his words\n\n> What he said first.\n> And then this.\n\n## Beside this\n\nMore.\n")
put("one-261107/first-version.md", "# First\n\nThe opening.\n\n## A part\n\nWords.\n\n```md\n## not a part\n```\n\n## A part\n\nThe same name again.\n")
put("one-261107/notes.txt", "plain\n")
put("one-261107/.mia/reading.md", "# The seat's reading\n")
put("one-261107/.git/config", "[core]\n")
put("one-261107/.env", "SECRET=1\n")
put("one-261107/staging.env.md", "SECRET=1\n")
put("one-261107/api-token.txt", "SECRET=1\n")
put("one-261107/run.sh", "#!/bin/sh\n")
put("one-261107/.tools/x.md", "# a tool's\n")
put("one-261107/node_modules/x/README.md", "# a package's\n")
put("one-261107/picture.jpg", "binary")
put("one-261107/big.md", `# big\n${"x".repeat(1024 * 1024 + 10)}`)
symlinkSync(outside, path.join(root, "one-261107/link.md"))
symlinkSync(path.join(scratch), path.join(root, "one-261107/up"))
put("no-agents-261001/README.md", "# Only a readme\n\nIts first paragraph.\n")
put("empty-of-text/picture.jpg", "binary")
put("scripts/notes.md", "# not an exploration\n")
put("_datasets/notes.md", "# not an exploration\n")
put(".miette/notes.md", "# not an exploration\n")
symlinkSync(scratch, path.join(root, "linked-261107"))
const one = path.join(root, "one-261107")

await test("no slug escapes the root, and a link or a hidden folder is no exploration", () => {
  for (const bad of ["..", "../..", "../outside", "/etc", "one-261107/..", "one-261107/.git", ".git", ".miette", "_datasets", "scripts", "linked-261107", "", null, undefined, 5, "a\0b", "%2e%2e"]) {
    assert.equal(explorationDir(root, bad), null, String(bad))
  }
  assert.equal(explorationDir(root, "one-261107"), one)
})

await test("only listed text is served: no .git, no secrets by name, no code, no link, no binary, no oversize", () => {
  const listed = listFiles(one).map((f) => f.path)
  assert.deepEqual(listed, ["AGENTS.md", "first-version.md", "notes.txt", ".mia/reading.md"])
  for (const bad of [".git/config", ".env", "staging.env.md", "api-token.txt", "run.sh", ".tools/x.md", "node_modules/x/README.md", "picture.jpg", "big.md", "link.md", "up/outside.md", "../outside.md", "../../outside.md", "/etc/passwd", "./AGENTS.md", "first-version.md/", "first-version.md\0", ANSWERS_FILE, null, 7]) {
    assert.equal(readListedFile(one, bad), null, String(bad))
  }
  assert.match(readListedFile(one, "AGENTS.md"), /The title of one/)
  assert.match(readListedFile(one, ".mia/reading.md"), /seat's reading/)
})

await test("the list is explorations only, with title, first lines, who staged it and its issue", () => {
  assert.deepEqual(listExplorations(root).map((e) => e.slug).sort(), ["no-agents-261001", "one-261107"])
  const s = summaryOf(root, "one-261107")
  assert.equal(s.title, "The title of one")
  assert.equal(s.intent, "What he said first. And then this.")
  assert.equal(s.staged, "2026-11-07 by Mino")
  assert.equal(s.issue, "miadisabelle/chronicle-sessions#48")
  assert.equal(intentFile(listFiles(path.join(root, "no-agents-261001"))).path, "README.md")
  assert.equal(summaryOf(root, "no-agents-261001").intent, "Its first paragraph.")
  assert.equal(summaryOf(root, "empty-of-text"), null)
  assert.ok(intentOf(`# t\n\n${"y".repeat(400)}`).endsWith("…"))
  assert.equal(intentOf("# t\n\n**Born 2026** as *A Save* in `here` and [there](https://x.test)."), "Born 2026 as A Save in here and there.")
})

await test("a file is cut at its ## headings, not inside a fence, each part with its own id", () => {
  const parts = partsOf(readListedFile(one, "first-version.md"), "first-version.md")
  assert.deepEqual(parts.map((p) => p.id), ["top", "a-part", "a-part-2"])
  assert.match(parts[1].text, /## not a part/)
  assert.deepEqual(partsOf("plain\n## no\n", "notes.txt").map((p) => p.id), ["whole"])
  assert.deepEqual(partsOf("## première partie\n\nÉté.\n", "x.md").map((p) => p.id), ["première-partie"])
})

await test("an answer is checked against the file and the part, and kept exact, one line each", () => {
  const good = { file: "first-version.md", part: "a-part", text: "  Mes mots, « exacts ».\nDeuxième ligne, avec \\ et 🌸.\n" }
  assert.equal(answerProblem(one, good), null)
  assert.match(answerProblem(one, { ...good, text: "   " }), /needs words/)
  assert.match(answerProblem(one, { ...good, text: 5 }), /needs words/)
  assert.match(answerProblem(one, { ...good, text: "x".repeat(40001) }), /at most/)
  assert.match(answerProblem(one, { ...good, file: "../outside.md" }), /not part/)
  assert.match(answerProblem(one, { ...good, file: ".git/config" }), /not part/)
  assert.match(answerProblem(one, { ...good, part: "no-such" }), /not in this file/)
  appendAnswer(one, { at: "2026-11-07T20:00:00.000Z", by: { id: WILLIAM, name: "Guillaume" }, ...good })
  appendAnswer(one, { at: "2026-11-07T20:01:00.000Z", by: { id: WILLIAM, name: "Guillaume" }, file: "AGENTS.md", part: "top", text: "second" })
  writeFileSync(path.join(one, ANSWERS_FILE), `${readFileSync(path.join(one, ANSWERS_FILE), "utf8")}not json\n`)
  const kept = readAnswers(one)
  assert.equal(kept.length, 2)
  assert.equal(kept[0].text, good.text)
  assert.equal(summaryOf(root, "one-261107").answers, 2)
  assert.equal(summaryOf(root, "one-261107").unheard, 2)
  appendAnswer(one, { said: "2026-11-07T20:00:00.000Z", at: "2026-11-07T20:05:00.000Z", circle: { state: "spoken", entry: "e1" } })
  assert.equal(readAnswers(one).length, 2, "a later said line is no new answer")
  assert.equal(readAnswers(one)[0].circle.entry, "e1")
  assert.equal(readAnswers(one)[0].text, good.text)
  assert.equal(summaryOf(root, "one-261107").unheard, 1)
  assert.ok(!listFiles(one).some((f) => f.path === ANSWERS_FILE))
})

const access = readFileSync(new URL("../app/explorer/lib/access.ts", import.meta.url), "utf8")
const answers = readFileSync(new URL("../app/api/chronicle/staging/[slug]/answers/route.ts", import.meta.url), "utf8")

await test("every door and page asks the host first, and an answer comes only from the page", () => {
  assert.match(access, /if \(!isExplorerHost\(request\.headers\.get\("host"\)\)\) return \{ response: refusal\(404/)
  assert.match(access, /if \(!isExplorerHost\(\(await headers\(\)\)\.get\("host"\)\)\) return "not-here"/)
  assert.match(access, /request\.headers\.get\("authorization"\) \|\| request\.headers\.get\("x-miadi-token"\)/)
  assert.ok(answers.indexOf("atTheDoor(request)") < answers.indexOf("refusedAsNotThePage(request)"))
  assert.ok(answers.indexOf("refusedAsNotThePage(request)") < answers.indexOf("request.json()"))
})

rmSync(scratch, { recursive: true, force: true })
console.log(`\n${passed} tests passed`)
