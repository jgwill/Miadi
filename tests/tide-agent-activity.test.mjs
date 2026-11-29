/**
 * Unit tests for lib/tide-agent-activity.ts — deciding, from the pane's screen,
 * whether an agent the cockpit wrote to is still working or has answered.
 *
 * Same pattern as tests/tide-pane-identity.test.mjs: plain node + assert,
 * compiling the single dependency-free TS file with the repo's tsc.
 *
 *   node tests/tide-agent-activity.test.mjs
 *
 * Ref: jgwill/Miadi#381
 */

import { execSync } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-tide-agent-activity-test-"))

execSync(
  `npx tsc lib/tide-agent-activity.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`,
  { cwd: repoRoot, stdio: "inherit" },
)
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))

const {
  isAgentBusy, isSessionBusy, scriptRuns, startFollow, nextFollow, isFollowing, FOLLOW_QUICK_TURN_MS, FOLLOW_TIMEOUT_MS,
} = await import(pathToFileURL(join(outDir, "tide-agent-activity.js")).href)

let passed = 0
let failed = 0

function test(name, fn) {
  try {
    fn()
    passed += 1
    console.log(`  ok  ${name}`)
  } catch (err) {
    failed += 1
    console.error(`  FAIL ${name}`)
    console.error(`       ${err.message}`)
  }
}

console.log("\nisAgentBusy")

test("reads the status line a working Claude shows", () => {
  assert.equal(isAgentBusy("● thinking\n✻ Crunching… (esc to interrupt)\n❯ "), true)
})

test("an answered turn is not busy", () => {
  // The screen the end-to-end delivery test ended on, 2026-09-13.
  assert.equal(isAgentBusy("● PONG\n✻ Crunched for 2s · done 1:35 AM\n❯ "), false)
})

test("a pane too narrow for the status line is busy by its spinner", () => {
  // 57 columns, 2026-10-21: the hint is cut to "esc …" while the turn runs.
  const narrow = [
    "❯ Run the Bash command: sleep 10. Then reply ok.",
    "✽ Cerebrating… (running UserPromptSubmit hooks… 3/4 · 3s)",
    "─────────────────────────────────────────────────────────",
    "❯ ",
    "  ⏵⏵ bypass permissions on (shift+tab to cycle) · esc …",
  ].join("\n")
  assert.equal(isAgentBusy(narrow), true)
  assert.equal(isAgentBusy("· Beaming… (16s · ↓ 1.1k tokens · thinking with xhigh effort)"), true)
  // 40 columns: the spinner wraps, its first line still starts the same way.
  assert.equal(isAgentBusy("✽ Cerebrating… (running\n UserPromptSubmit hooks… 3/4 · 3s)"), true)
})

test("an answered turn on a narrow pane is not busy", () => {
  assert.equal(isAgentBusy("✻ Cooked for 18s · done 7:36 PM · 1 shell still running\n❯ \n  ⏵⏵ bypass permissions on · 1 shell · ← 1 agent · ↓ to ma…"), false)
  assert.equal(isAgentBusy("✻ Cogitated for 5m 31s · d…"), false)
  // Ellipses inside the agent's words are not a spinner.
  assert.equal(isAgentBusy("● Running 1 shell command…\n  ⎿  Running…\n  · see below…"), false)
})

test("case does not matter, and nothing is not busy", () => {
  assert.equal(isAgentBusy("Working (Esc to interrupt)"), true)
  assert.equal(isAgentBusy(""), false)
  assert.equal(isAgentBusy(null), false)
  assert.equal(isAgentBusy(undefined), false)
})

console.log("\nnextFollow")

const t0 = 1_000_000

test("sent, then working, then two idle screens is done", () => {
  let s = startFollow(t0)
  assert.equal(s.phase, "sent")
  s = nextFollow(s, true, t0 + 2500)
  assert.equal(s.phase, "working")
  s = nextFollow(s, false, t0 + 5000)
  assert.equal(s.phase, "working", "one idle screen is not an answer")
  s = nextFollow(s, false, t0 + 7500)
  assert.equal(s.phase, "done")
})

test("an idle blink between busy screens does not end the turn", () => {
  let s = nextFollow(startFollow(t0), true, t0 + 2500)
  s = nextFollow(s, false, t0 + 5000)
  s = nextFollow(s, true, t0 + 7500)
  assert.equal(s.phase, "working")
  assert.equal(s.idleStreak, 0)
})

test("a turn fast enough to never be seen busy is done after the quick-turn wait", () => {
  let s = startFollow(t0)
  s = nextFollow(s, false, t0 + 2500)
  s = nextFollow(s, false, t0 + 5000)
  assert.equal(s.phase, "sent", "not before FOLLOW_QUICK_TURN_MS")
  s = nextFollow(s, false, t0 + FOLLOW_QUICK_TURN_MS)
  assert.equal(s.phase, "done")
})

test("a turn that outlives the watch times out, and terminal states stay put", () => {
  let s = nextFollow(startFollow(t0), true, t0 + 2500)
  s = nextFollow(s, true, t0 + FOLLOW_TIMEOUT_MS + 1)
  assert.equal(s.phase, "timeout")
  assert.equal(isFollowing(s), false)
  assert.equal(nextFollow(s, false, t0 + FOLLOW_TIMEOUT_MS + 5000), s)
})

test("isFollowing is true only while sent or working", () => {
  assert.equal(isFollowing(null), false)
  assert.equal(isFollowing(startFollow(t0)), true)
  assert.equal(isFollowing({ ...startFollow(t0), phase: "done" }), false)
})

// jgwill/Miadi#1119: a Code Mode turn ended while its script runs. The pair is a transcript in the
// shape measured in #1113 and the dialogue tide-runtime's read_dialogue reads from it
// (runtime/tide-runtime/tests/test_transcript_mid_script.py keeps them equal), with the idle screen.
const fixture = join(repoRoot, "tests/fixtures/tide-code-mode-mid-script")
const midScreen = readFileSync(join(fixture, "screen.txt"), "utf8")
const midDialogue = JSON.parse(readFileSync(join(fixture, "dialogue.json"), "utf8"))

console.log("\nCode Mode: a script runs after the turn ended (#1119)")

test("the screen alone reads the ended turn as not busy; the dialogue says a script runs", () => {
  assert.equal(isAgentBusy(midScreen), false)
  assert.equal(scriptRuns(midDialogue), true)
  assert.equal(isSessionBusy(midScreen, midDialogue), true)
})

test("a settled script, or no dialogue, holds nothing", () => {
  const settled = midDialogue.map((e) => (e.tools ? { ...e, tools: e.tools.map(({ pending, ...t }) => t) } : e))
  assert.equal(scriptRuns(settled), false)
  assert.equal(isSessionBusy(midScreen, settled), false)
  assert.equal(isSessionBusy(midScreen, null), false)
  // A REPL call with no receipt yet (script 0) waits at a permission prompt: not a running script.
  assert.equal(scriptRuns([{ role: "tools", tools: [{ script: 0, pending: true }] }]), false)
})

test("the follow does not end as answered while the script runs, and ends once its output lands", () => {
  let s = startFollow(t0)
  s = nextFollow(s, true, t0 + 2500) // the turn, seen working
  for (let i = 2; i <= 40; i++) s = nextFollow(s, isSessionBusy(midScreen, midDialogue), t0 + i * 2500)
  assert.equal(s.phase, "working", "100 s of idle screens with a running script is not an answer")
  const landed = midDialogue.map((e) => (e.tools ? { ...e, tools: e.tools.map(({ pending, ...t }) => t) } : e))
  s = nextFollow(s, isSessionBusy(midScreen, landed), t0 + 41 * 2500)
  s = nextFollow(s, isSessionBusy(midScreen, landed), t0 + 42 * 2500)
  assert.equal(s.phase, "done")
})

console.log(`\n${passed} passed, ${failed} failed\n`)
process.exit(failed === 0 ? 0 : 1)
