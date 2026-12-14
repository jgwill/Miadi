/**
 * lib/tide-session-frame.ts and lib/tide-transcript-text.ts: a session's state, what
 * it does, what it waits on and its last question, and the text door that prints them
 * before the dialogue (jgwill/Miadi#1031).
 *
 *   node tests/tide-session-frame.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"
import { test } from "node:test"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-session-frame-test-"))
execSync(
  `npx tsc lib/tide-session-frame.ts lib/tide-transcript-text.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
// tsc keeps the extension-less import; give node the file it names.
execSync(`sed -i 's#"./tide-session-frame"#"./tide-session-frame.js"#' ${join(outDir, "tide-transcript-text.js")}`)
const { sessionFrame, runningScript, lastQuestion, agentStateWord, epochMs } = await import(pathToFileURL(join(outDir, "tide-session-frame.js")).href)
const { dialogueText } = await import(pathToFileURL(join(outDir, "tide-transcript-text.js")).href)

const running = (status) => ({ kind: "claude", state: "running", status, updated_at: 1794805879924, name: "t8-x", session_id: "s1" })
const human = (text, kind = "prompt") => ({ role: "human", kind, text, at: "2026-11-16T05:00:00Z" })
const agent = (text) => ({ role: "agent", kind: "text", text, at: "2026-11-16T05:01:00Z" })
const tools = (...list) => ({ role: "tools", kind: "tools", text: "", at: "2026-11-16T05:02:00Z", tools: list })

test("a pane with no agent says so and keeps the runtime's reason", () => {
  const f = sessionFrame({ agent: null, entries: [], error: "no agent session is known for this pane" })
  assert.equal(f.state, "no-agent")
  assert.equal(f.headline, "No agent known yet")
  assert.equal(f.detail, "a shell, or an agent still starting")
})

test("a pending question is what the session waits on, with the question's words", () => {
  const f = sessionFrame({ agent: running("idle"), entries: [human("go"), tools({ name: "AskUserQuestion", brief: "Which name do we keep?", pending: true })] })
  assert.equal(f.state, "asks")
  assert.equal(f.waitsOn, "your answer")
  assert.equal(f.question, "Which name do we keep?")
  assert.deepEqual(f.lastHuman, { text: "go", at: "2026-11-16T05:00:00Z" })
})

test("a question Codex asks is what the session waits on, as Claude Code's is (jgwill/Miadi#1194)", () => {
  const codex = { kind: "codex", state: "running", status: "idle" }
  const f = sessionFrame({ agent: codex, entries: [human("share it"), tools({ name: "request_user_input_async", brief: "Who should get local access?", pending: true })] })
  assert.equal(f.state, "asks")
  assert.equal(f.question, "Who should get local access?")
  const starting = sessionFrame({ agent: { kind: "codex", state: "running" }, entries: [], error: "no transcript found: codex writes its session at its first prompt" })
  assert.equal(starting.headline, "Waits for its first prompt")
})

test("a plan to approve and a tool waiting for permission are named", () => {
  assert.equal(sessionFrame({ agent: running("idle"), entries: [tools({ name: "ExitPlanMode", brief: "Lift the cap", pending: true })] }).state, "approval")
  const p = sessionFrame({ agent: running("idle"), entries: [tools({ name: "Bash", brief: "Delete the cache", pending: true })] })
  assert.equal(p.state, "permission")
  assert.equal(p.doing, "Bash: Delete the cache")
})

test("a busy agent is working on its last call, and the screen decides when no status is known", () => {
  const f = sessionFrame({ agent: running("busy"), entries: [tools({ name: "Read", brief: "/a" }, { name: "Bash", brief: "Run the tests", pending: true })] })
  assert.equal(f.state, "working")
  assert.equal(f.doing, "Bash: Run the tests")
  assert.equal(sessionFrame({ agent: { kind: "pi", state: "running" }, entries: [], screenBusy: true }).state, "working")
})

test("an idle agent whose last word is a reply waits for the person, with its last question", () => {
  const f = sessionFrame({ agent: running("idle"), entries: [human("go"), agent("Done. The build passed.\n\nShall I push the branch? It is two commits ahead.")] })
  assert.equal(f.state, "your-turn")
  assert.equal(f.question, "Shall I push the branch?")
  assert.equal(sessionFrame({ agent: running("idle"), entries: [agent("Pushed.")] }).question, null)
})

test("exited and lost agents are said plainly", () => {
  assert.equal(sessionFrame({ agent: { kind: "claude", state: "exited" }, entries: [] }).state, "exited")
  assert.equal(sessionFrame({ agent: { kind: "claude", state: "lost" }, entries: [] }).state, "lost")
})

test("lastQuestion skips a ? inside a link or code and cuts to the sentence", () => {
  assert.equal(lastQuestion("Open https://x.test/a?b=1 then."), null)
  assert.equal(lastQuestion("Run `ls -la?` now."), null)
  assert.equal(lastQuestion("- **Q1** Which host? Gaia or ilex."), "Q1 Which host?")
  assert.equal(lastQuestion("Fine: do we ship it?"), "do we ship it?")
})

test("epochMs reads seconds and milliseconds", () => {
  assert.equal(epochMs(1794805879), 1794805879000)
  assert.equal(epochMs(1794805879924), 1794805879924)
  assert.equal(epochMs(null), null)
})

test("agentStateWord names a card's agent from the snapshot alone", () => {
  assert.deepEqual(agentStateWord(running("busy")), { word: "working", tone: "work" })
  assert.deepEqual(agentStateWord(running("idle")), { word: "idle", tone: "wait" })
  assert.deepEqual(agentStateWord({ kind: "claude", state: "exited" }), { word: "exited", tone: "gone" })
  assert.equal(agentStateWord(null), null)
})

test("the text door prints the frame, then every entry, and the inputs and results only when verbatim", () => {
  const data = {
    pane_id: "%191", transcript: "/t.jsonl", total: 3, error: null, agent: running("busy"),
    entries: [human("read it"), agent("Reading."), tools({ name: "Bash", brief: "List", input: "{\n  \"command\": \"ls\"\n}", result: "a\nb", pending: false })],
  }
  const short = dialogueText(data)
  assert.match(short, /^pane: %191\nsession: t8-x \(s1\)\nstate: Working · since 2026-11-16T/)
  assert.match(short, /doing: Bash: List/)
  assert.match(short, /› person \[2026-11-16T05:00:00Z\]\nread it/)
  assert.ok(!short.includes("── result ──"))
  const full = dialogueText(data, { verbatim: true })
  assert.match(full, /⎿ Bash: List \[2026-11-16T05:02:00Z\]\n\{\n  "command": "ls"\n\}\n── result ──\na\nb/)
})


// jgwill/Miadi#1113: a Code Mode script, its calls, and an agent with no transcript yet.
const script = (extra = {}) => ({ name: "REPL", brief: "Read the capture", script: 4, pending: true,
  calls: [{ name: "Bash", brief: "ls" }, { name: "Read", brief: "/etc/hosts", pending: true }], ...extra })

test("a dispatched script that still runs is work, named with its last call", () => {
  for (const status of ["busy", "idle"]) {
    const f = sessionFrame({ agent: running(status), entries: [human("go"), tools(script())] })
    assert.equal(f.state, "working")
    assert.equal(f.doing, "REPL #4: Read the capture · Read: /etc/hosts")
  }
  assert.equal(sessionFrame({ agent: running("idle"), entries: [tools(script())] }).headline, "Its script runs")
  // A script with no receipt yet, while the agent is idle, waits at a permission prompt.
  assert.equal(sessionFrame({ agent: running("idle"), entries: [tools(script({ script: 0 }))] }).state, "permission")
})

test("an agent known with no transcript yet waits for, or works on, its first prompt", () => {
  const error = "no transcript found for session s1"
  assert.equal(sessionFrame({ agent: running("idle"), entries: [], error }).headline, "Waits for its first prompt")
  assert.equal(sessionFrame({ agent: running("busy"), entries: [], error }).headline, "Working on its first prompt")
})

test("the text door prints a script's number and each of its calls", () => {
  const data = { pane_id: "%258", total: 1, error: null, agent: running("busy"), entries: [tools(script({ pending: false, calls: [{ name: "Bash", brief: "ls" }, { name: "Bash", brief: "cat x", is_error: true }] }))] }
  const text = dialogueText(data)
  assert.match(text, /⎿ REPL #4: Read the capture \[2026-11-16T05:02:00Z\]\n  · Bash: ls\n  · Bash: cat x \(error\)/)
})

// jgwill/Miadi#1119: the turn ended, its script runs, and the last entry is the agent's text.
const midDialogue = JSON.parse(readFileSync(join(repoRoot, "tests/fixtures/tide-code-mode-mid-script/dialogue.json"), "utf8"))

test("a script still running in an earlier entry is work, not an answer, whatever the turn says", () => {
  assert.equal(midDialogue[midDialogue.length - 1].role, "agent", "the fixture ends on the agent's words")
  for (const status of ["idle", "busy"]) {
    const f = sessionFrame({ agent: running(status), entries: midDialogue })
    assert.equal(f.state, "working", status)
    assert.notEqual(f.headline, "Answered, waits for you")
  }
  const idle = sessionFrame({ agent: running("idle"), entries: midDialogue })
  assert.equal(idle.headline, "Its script runs")
  assert.equal(idle.doing, "REPL #7: Run the spec tests")
  assert.equal(idle.since, Date.parse("2026-11-28T21:36:20.000Z"), "since the script was dispatched")
  assert.equal(runningScript(midDialogue).tool.script, 7)
  // With no status known the screen decides, and the ended turn's screen is not busy: the script still is.
  assert.equal(sessionFrame({ agent: { kind: "claude", state: "running" }, entries: midDialogue, screenBusy: false }).state, "working")
})

test("once the script's output lands, the same dialogue is an answer again", () => {
  const landed = midDialogue.map((e) => (e.tools ? { ...e, tools: e.tools.map(({ pending, ...t }) => t) } : e))
  assert.equal(runningScript(landed), null)
  assert.equal(sessionFrame({ agent: running("idle"), entries: landed }).state, "your-turn")
})

test("the text door prints the running script as the state", () => {
  const text = dialogueText({ pane_id: "%270", total: midDialogue.length, error: null, agent: running("idle"), entries: midDialogue })
  assert.match(text, /\nstate: Its script runs · since 2026-11-28T21:36:20/)
  assert.match(text, /\ndoing: REPL #7: Run the spec tests\n/)
})

// jgwill/Miadi#1120: a pane that holds a draft plans a session; its state says so in one or two lines.
const clock = (iso) => iso.slice(11, 16)
const noAgent = { agent: null, entries: [], error: "no agent session is known for this pane", clock }
const held = (state, extra = {}) => ({ id: "2d49e82e00", kind: "mctgo", state, version: 3, target_session: "t4-miao-status-stories-2611281033", send_at: null, scheduler: null, window_seconds: null, sent_at: null, ...extra })

test("a drafting pane names the draft's state and version, its readiness and the session it will start", () => {
  for (const [state, words] of [["typing", "being written"], ["parked", "parked"], ["restored", "restored"]]) {
    const f = sessionFrame({ ...noAgent, drafts: [held(state)] })
    assert.equal(f.content, "draft")
    assert.equal(f.state, "draft")
    assert.equal(f.headline, "Plans session t4-miao-status-stories-2611281033")
    assert.equal(f.detail, `draft ${words} · v3 · not flagged ready`)
    assert.notEqual(f.headline, "No agent known yet")
    assert.equal(f.doing, null); assert.equal(f.waitsOn, null); assert.equal(f.question, null)
  }
  const ready = sessionFrame({ ...noAgent, drafts: [held("ready", { send_at: "2026-11-28T23:30:00Z", window_seconds: 3600 })] })
  assert.equal(ready.state, "draft-ready", "a ready draft has the Drafts tab's ready glyph")
  assert.equal(ready.detail, "draft ready · v3 · sends at 23:30 · within 1 h")
  assert.equal(ready.names, "t4-miao-status-stories-2611281033", "the strip cuts the named session at its start")
  assert.equal(sessionFrame({ ...noAgent, drafts: [held("ready", { scheduler: "judged" })] }).detail, "draft ready · v3 · sends when judged")
})

test("a sent draft names the session it is starting, then the session it became, with the way there", () => {
  const sent = sessionFrame({ ...noAgent, drafts: [held("launching", { sent_at: "2026-11-28T21:58:53Z", target_session: "t1-docs-smcraft-2611280829" })] })
  assert.equal(sent.state, "draft-sent")
  assert.equal(sent.headline, "Draft sent: session t1-docs-smcraft-2611280829 starting")
  assert.equal(sent.detail, "waits for an agent to run in it · sent 21:58")
  assert.equal(sent.opens, "t1-docs-smcraft-2611280829")
  const became = sessionFrame({ ...noAgent, drafts: [{ id: "2d49e82e00", kind: "mctgo", state: "started", became: "t1-docs-smcraft-2611280829" }] })
  assert.equal(became.state, "draft-became")
  assert.equal(became.headline, "Draft became session t1-docs-smcraft-2611280829")
  assert.equal(became.opens, "t1-docs-smcraft-2611280829")
  assert.equal(became.draftId, "2d49e82e00", "the inspector draws no second became row for the draft the frame states")
  assert.equal(became.detail, null)
})

test("a draft given back parked while the session it named is open is a mismatch, not a parked draft", () => {
  const drafts = [held("parked", { sent_at: "2026-11-28T21:58:53Z" })]
  const open = sessionFrame({ ...noAgent, drafts, liveSessions: new Set(["t4-miao-status-stories-2611281033"]) })
  assert.equal(open.state, "draft-unstarted")
  assert.equal(open.headline, "Sent, but no agent was found in t4-miao-status-stories-2611281033")
  assert.equal(open.opens, "t4-miao-status-stories-2611281033")
  assert.equal(sessionFrame({ ...noAgent, drafts, liveSessions: new Set() }).state, "draft", "its session is not open: a parked draft")
})

test("a pane running an agent keeps the session frame; a pane with nothing keeps no-agent", () => {
  assert.equal(sessionFrame({ agent: running("idle"), entries: [agent("Done.")], drafts: [held("typing")] }).content, "session")
  const bare = sessionFrame({ ...noAgent, drafts: [] })
  assert.equal(bare.content, "session")
  assert.equal(bare.state, "no-agent")
})

test("the text door names what the pane holds and the session its draft starts or became", () => {
  const data = { pane_id: "%263", total: 0, error: "no agent session is known for this pane", agent: null, entries: [] }
  const planning = dialogueText(data, { drafts: [held("parked")], clock })
  assert.match(planning, /^pane: %263\nsession: \?\nstate: Plans session t4-miao-status-stories-2611281033\nholds: a draft, a session being planned\ndraft: draft parked · v3 · not flagged ready\n/)
  assert.ok(!planning.includes("No agent known yet"))
  const became = dialogueText(data, { drafts: [{ id: "2d49e82e00", state: "started", became: "t1-docs-smcraft-2611280829" }], clock })
  assert.match(became, /\nstate: Draft became session t1-docs-smcraft-2611280829\nholds: a draft, a session being planned\nopens: t1-docs-smcraft-2611280829\n/)
  const bare = dialogueText(data)
  assert.match(bare, /\nstate: No agent known yet\nwhy: a shell, or an agent still starting\n/)
  assert.ok(!bare.includes("holds:"))
})
