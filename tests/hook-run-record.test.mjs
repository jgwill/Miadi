/**
 * .github-hooks/lib/run-record.sh: every run of a hook script leaves one line that says what started it (jgwill/Miadi#1516).
 *
 * Run:
 *   node --test tests/hook-run-record.test.mjs
 *
 * The hook that runs here is a copy in a throwaway folder, and both logs are files of that folder.
 */

import { after, test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HOOKS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.github-hooks")
const base = fs.mkdtempSync(path.join(os.tmpdir(), "hook-run-record-"))
after(() => fs.rmSync(base, { recursive: true, force: true }))

function world() {
  const dir = fs.mkdtempSync(path.join(base, "world-"))
  fs.mkdirSync(path.join(dir, "lib"))
  fs.copyFileSync(path.join(HOOKS, "lib/run-record.sh"), path.join(dir, "lib/run-record.sh"))
  const line = `. "$(dirname "\${BASH_SOURCE[0]}")/lib/run-record.sh" 2>/dev/null || true`
  fs.writeFileSync(path.join(dir, "ping"), `#!/bin/bash\n${line}\nset -eu\ncat > "${dir}/payload.part"; mv "${dir}/payload.part" "${dir}/payload"\n`, { mode: 0o755 })
  fs.writeFileSync(path.join(dir, "outer"), `#!/bin/bash\n${line}\necho nested | "${dir}/ping"\n`, { mode: 0o755 })
  const { NODE_TEST_CONTEXT, WEBHOOK_DELIVERY, MIADI_HOOK_RUN_PID, CLAUDE_CODE_SESSION_ID, CODEX_THREAD_ID, ...rest } = process.env
  const env = { ...rest, TRACE_LOG_PATH: path.join(dir, "trace.log"), WEBHOOK_OUTPUT_LOG: path.join(dir, "output.log") }
  const read = () => fs.readFileSync(env.TRACE_LOG_PATH, "utf8").trim().split("\n").map((text) => JSON.parse(text))
  const done = async () => {
    for (let i = 0; i < 100 && !fs.existsSync(path.join(dir, "payload")); i++) await new Promise((next) => setTimeout(next, 50))
    return read()
  }
  return { dir, env, ping: path.join(dir, "ping"), outer: path.join(dir, "outer"), read, done, output: () => fs.readFileSync(env.WEBHOOK_OUTPUT_LOG, "utf8") }
}

test("every script the server can run as a hook leaves the line before it reads its payload", () => {
  const scripts = fs.readdirSync(HOOKS).filter((name) => {
    const stat = fs.statSync(path.join(HOOKS, name))
    return stat.isFile() && stat.mode & 0o111 && fs.readFileSync(path.join(HOOKS, name), "utf8").startsWith("#!")
  })
  assert.ok(scripts.length >= 15)
  for (const name of scripts) {
    const text = fs.readFileSync(path.join(HOOKS, name), "utf8")
    const at = text.search(/^\. .*lib\/run-record\.sh"/m)
    assert.ok(at > 0, `${name} leaves no line`)
    const reads = text.search(/^[^#\n]*\$\(cat\)/m)
    assert.ok(reads < 0 || at < reads, `${name} reads its payload first`)
  }
})

test("a run started by a test names the test's file and the session, whatever delivery it claims", () => {
  const w = world()
  execFileSync(w.ping, { input: "a payload", env: { ...w.env, WEBHOOK_DELIVERY: "0c5e", CLAUDE_CODE_SESSION_ID: "a-session" } })
  const [{ label, data }] = w.read()
  assert.equal(label, "hook.run")
  assert.deepEqual([data.hook, data.started_by, data.from, data.session], ["ping", "test", "hook-run-record.test.mjs", "a-session"])
  assert.equal(fs.readFileSync(path.join(w.dir, "payload"), "utf8"), "a payload")
  assert.match(w.output(), /^▶ ping · started by test hook-run-record\.test\.mjs · account \S+ · process \d+ · /)
})

test("a run the server starts names its delivery, or the server when there is none", async () => {
  for (const [delivery, expected] of [["ae5d416e", ["github", "ae5d416e"]], ["", ["server", undefined]]]) {
    const w = world()
    const server = `process.title = "next-server (v16.0.0)"; require("child_process").exec(${JSON.stringify(w.ping)}).stdin.end("x")`
    spawnSync(process.execPath, ["-e", server], { env: { ...w.env, WEBHOOK_DELIVERY: delivery, CLAUDE_CODE_SESSION_ID: "the-session-that-started-the-server" } })
    const [{ data }] = await w.done()
    assert.deepEqual([data.started_by, data.from, data.session], [...expected, undefined])
  }
})

test("a run by hand says so, and no argument of a command line is kept", async () => {
  const w = world()
  spawn("setsid", ["-f", "bash", "-c", `echo x | "$0"; :`, w.ping, "--token=never-in-a-log"], { env: { ...w.env, WEBHOOK_DELIVERY: "inherited" }, stdio: "ignore" })
  const [{ data }] = await w.done()
  assert.deepEqual([data.started_by, data.from], ["hand", undefined])
  assert.doesNotMatch(JSON.stringify(data) + w.output(), /never-in-a-log/)
})

test("a hook that runs another is named by it", () => {
  const w = world()
  execFileSync(w.outer, { input: "", env: w.env })
  assert.deepEqual(w.read().map(({ data }) => [data.hook, data.started_by, data.from]), [["outer", "test", "hook-run-record.test.mjs"], ["ping", "hook", "outer"]])
})

test("a log that cannot be written stops no hook", () => {
  const w = world()
  const run = spawnSync(w.ping, { input: "still read", env: { ...w.env, TRACE_LOG_PATH: "/no/such/folder/a", WEBHOOK_OUTPUT_LOG: "/no/such/folder/b" }, encoding: "utf8" })
  assert.deepEqual([run.status, run.stdout, run.stderr], [0, "", ""])
  assert.equal(fs.readFileSync(path.join(w.dir, "payload"), "utf8"), "still read")
})
