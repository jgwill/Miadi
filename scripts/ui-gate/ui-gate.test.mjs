// node --test scripts/ui-gate/ui-gate.test.mjs   (jgwill/Miadi#868)
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { addedLines, contentHash, controlsOf, criticFindings, freshShots, isUiPath, judgeAnswers, staticFindings, wordsOf } from "./lib.mjs"

const all = (text) => text.split("\n").map((t, i) => ({ line: i + 1, text: t }))

test("a UI file is a component or a stylesheet, never a test or a build", () => {
  assert.ok(isUiPath("/r/components/tide/open-in-tide.tsx"))
  assert.ok(isUiPath("/r/app/globals.css"))
  assert.ok(!isUiPath("/r/lib/tide-missions.ts"))
  assert.ok(!isUiPath("/r/tests/x.tsx"))
  assert.ok(!isUiPath("/r/node_modules/a/b.tsx"))
  assert.ok(!isUiPath("/r/components/a.test.tsx"))
})

test("the text button that started this is a fail, and its icon form passes", () => {
  const cheap = `<button type="button" style={button} onClick={() => void open()}>\n  {step.kind === "asking" ? "reading…" : "open in tide"}\n</button>`
  const f = staticFindings("x.tsx", cheap, all(cheap))
  assert.deepEqual(f.map((x) => x.code), ["text_only_control"])
  const good = `<button type="button" aria-label="Open its pane in tide" onClick={open}>\n  <SquareTerminal size={17} aria-hidden />\n</button>`
  assert.deepEqual(staticFindings("x.tsx", good, all(good)), [])
})

test("an icon-only button needs a label; icon plus a verb needs none", () => {
  const bare = `<button onClick={x}><X size={16} /></button>`
  assert.deepEqual(staticFindings("x.tsx", bare, all(bare)).map((x) => x.code), ["unlabelled_icon_control"])
  const verb = `<button onClick={go}><Play size={16} /> Resume</button>`
  assert.deepEqual(staticFindings("x.tsx", verb, all(verb)), [])
})

test("an emoji control fails, and only added lines are judged", () => {
  const text = `<button aria-label="go" onClick={go}>🚀</button>\n<button onClick={y}>old words</button>`
  const f = staticFindings("x.tsx", text, [{ line: 1, text: "" }])
  assert.deepEqual(f.map((x) => x.code), ["emoji_control"])
})

test("a role=button element counts as a control, and a brace in an attribute does not end the tag", () => {
  const text = `<div role="button" style={{ a: 1 }} onClick={x}>Press me</div>`
  assert.equal(controlsOf(text)[0].inner, "Press me")
  assert.equal(staticFindings("x.tsx", text, all(text))[0].code, "text_only_control")
  assert.equal(wordsOf(`{busy ? "reading…" : "open"}`), "reading… open")
})

test("a colour outside the signature is a warning, a signature colour is not", () => {
  const text = `const a = { color: "#d4a843", border: "1px solid #123456" }`
  const f = staticFindings("x.tsx", text, all(text))
  assert.deepEqual(f.map((x) => [x.level, x.code]), [["warn", "off_signature_color"]])
  assert.match(f[0].detail, /#123456/)
})

test("added lines carry their new line numbers", () => {
  const diff = "--- a/x\n+++ b/x\n@@ -3,0 +4,2 @@\n+one\n+two\n@@ -10 +12 @@\n-gone\n+three"
  assert.deepEqual(addedLines(diff), [{ line: 4, text: "one" }, { line: 5, text: "two" }, { line: 12, text: "three" }])
})

test("uncalibrated Jev never fails alone: 0.4 and up is a look, until rulings set fail_at", () => {
  assert.deepEqual(judgeAnswers({ a: { noul: 0.81 }, b: { noul: 0.45 }, c: { noul: 0.1 } }).map((x) => [x.code, x.level]), [["jev_a", "look"], ["jev_b", "look"]])
  assert.deepEqual(judgeAnswers({ a: { noul: 0.81 }, b: { noul: 0.45 } }, { failAt: 0.7 }).map((x) => [x.code, x.level]), [["jev_a", "fail"], ["jev_b", "look"]])
})

test("an expression that renders words counts as words, one that renders JSX does not", () => {
  const filter = `<button aria-pressed={on} onClick={pick}>\n  <Icon size={15} aria-hidden />\n  {words}\n  <span>{count(s)}</span>\n</button>`
  assert.deepEqual(staticFindings("x.tsx", filter, all(filter)), [])
  const label = `<button onClick={go}>{label}</button>`
  assert.equal(staticFindings("x.tsx", label, all(label))[0].code, "text_only_control")
  const spinner = `<button aria-label="Open" onClick={go}>{busy ? <LoaderCircle /> : <Icon />}</button>`
  assert.deepEqual(staticFindings("x.tsx", spinner, all(spinner)), [])
})

test("the critic's report must exist, be newer than the edit, and hold no breaks", () => {
  assert.equal(criticFindings(null, 10)[0].code, "no_critic")
  assert.equal(criticFindings({ text: "", mtimeMs: 5 }, 10)[0].code, "stale_critic")
  assert.equal(criticFindings({ text: "- **severity**: `breaks`", mtimeMs: 20 }, 10)[0].code, "critic_breaks")
  assert.deepEqual(criticFindings({ text: "- **severity**: `cheap`\n- **severity**: `polish`", mtimeMs: 20 }, 10), [])
})

test("the stamp follows the content, and shots count only after the last edit", () => {
  assert.equal(contentHash([{ path: "b", text: "1" }, { path: "a", text: "2" }]), contentHash([{ path: "a", text: "2" }, { path: "b", text: "1" }]))
  assert.notEqual(contentHash([{ path: "a", text: "2" }]), contentHash([{ path: "a", text: "3" }]))
  assert.deepEqual(freshShots([{ path: "w.png", mtimeMs: 20 }, { path: "p.png", mtimeMs: 5 }, { path: "n.txt", mtimeMs: 30 }], 10).map((s) => s.path), ["w.png"])
})

test("the gate fails without shots, passes with them, and the Stop hook follows the stamp", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ui-gate-"))
  process.env.UI_GATE_DIR = join(dir, "state")
  process.env.UI_GATE_LEDGER = join(dir, "ledger.jsonl")
  for (const name of ["CODEX_THREAD_ID", "PI_SESSION_ID"]) delete process.env[name]
  process.env.CLAUDE_CODE_SESSION_ID = "s-runs-the-gate"
  const file = join(dir, "card.tsx")
  writeFileSync(file, `export const C = () => <button aria-label="Close" onClick={x}><X /></button>\n`)
  const old = Date.now() / 1000 - 60
  utimesSync(file, old, old)
  const { runGate, writeSession } = await import(`./ui-gate.mjs?${Date.now()}`)
  writeSession("s1", { files: [file], blocks: 0 })
  const stop = () => JSON.parse(execFileSync("node", [new URL("./stop-hook.mjs", import.meta.url).pathname], { input: JSON.stringify({ session_id: "s1" }), env: process.env, encoding: "utf8" }) || "{}")
  assert.equal(stop().decision, "block")

  const failed = await runGate({ session: "s1", jev: false })
  assert.equal(failed.verdict, "fail")
  assert.deepEqual(failed.findings.map((f) => f.code), ["not_looked_at", "no_critic"])

  const shots = join(dir, "shots")
  mkdirSync(shots)
  writeFileSync(join(shots, "wide.png"), "x")
  writeFileSync(join(shots, "phone.png"), "x")
  const critic = join(dir, "critic.md")
  writeFileSync(critic, "U1 …\n- **severity**: `polish`\n")
  const passed = await runGate({ session: "s1", shots, critic, jev: false })
  assert.equal(passed.verdict, "pass")
  assert.deepEqual(stop(), {})
  // the ledger's line names the session the gate ran in, and the questions by their sha256 (jgwill/Miadi#1381)
  const line = JSON.parse(readFileSync(process.env.UI_GATE_LEDGER, "utf8").trim().split("\n").at(-1))
  assert.deepEqual(line.ran_in, { agent: "claude", session: "s-runs-the-gate" })
  assert.equal(line.definition.name, "ui-gate")
  assert.match(line.definition.sha256, /^[0-9a-f]{64}$/)
  assert.deepEqual(line.outcomes, { verdict: "pass" })

  writeFileSync(file, `export const C = () => <button onClick={x}>close it</button>\n`)
  assert.equal(stop().decision, "block")
})

test("a change already committed is judged against the session's base, not against origin/main", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ui-gate-base-"))
  process.env.UI_GATE_DIR = join(dir, "state")
  process.env.UI_GATE_LEDGER = join(dir, "ledger.jsonl")
  const g = (...a) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8" }).trim()
  g("init", "-q"); g("config", "user.email", "t@t"); g("config", "user.name", "t")
  const file = join(dir, "row.tsx")
  writeFileSync(file, "export const R = () => null\n"); g("add", "row.tsx"); g("commit", "-qm", "base")
  const base = g("rev-parse", "HEAD")
  writeFileSync(file, "export const R = () => <button onClick={x}>open in tide</button>\n"); g("commit", "-qam", "the change")
  const { runGate } = await import(`./ui-gate.mjs?base${Date.now()}`)
  const hollow = await runGate({ files: [file], jev: false })
  assert.equal(hollow.judged.length, 0)
  const judged = await runGate({ files: [file], base, jev: false })
  assert.deepEqual(judged.findings.map((f) => f.code).filter((c) => c === "text_only_control"), ["text_only_control"])
})
