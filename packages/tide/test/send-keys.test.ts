// Verification for the @miadi/tide direct send-keys steer transport.
//
// Proves the "send Enter after content" toggle and pane-target normalization
// WITHOUT a live tmux: a fake `tmux` executable (a shell script) records every
// argv it is invoked with to a file, which the test reads back and asserts.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { sendKeys, buildSendKeysPlan, normalizePaneTarget } from "../src/client"

/**
 * Write a fake `tmux` that appends its argv (tab-joined, one line per call) to the
 * file named by the `TIDE_TEST_LOG` env var. The path is passed via the environment
 * (inherited by the spawned child), never interpolated into the script body, so a
 * temp path with shell metacharacters cannot affect the script.
 */
function writeFakeTmux(dir: string): string {
  const binPath = join(dir, "fake-tmux.sh")
  writeFileSync(binPath, `#!/bin/sh\nprintf '%s\\t' "$@" >> "$TIDE_TEST_LOG"\nprintf '\\n' >> "$TIDE_TEST_LOG"\n`)
  chmodSync(binPath, 0o755)
  return binPath
}

function readCalls(logPath: string): string[][] {
  if (!existsSync(logPath)) return []
  return readFileSync(logPath, "utf8")
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => line.split("\t").filter((arg) => arg.length > 0))
}

test("normalizePaneTarget prefixes a bare index with % and leaves %-ids intact", () => {
  assert.equal(normalizePaneTarget("56"), "%56")
  assert.equal(normalizePaneTarget("%56"), "%56")
  assert.equal(normalizePaneTarget("  7 "), "%7")
})

test("buildSendKeysPlan: submit true yields a literal + C-m submit command", () => {
  const plan = buildSendKeysPlan("56", "hello", true)
  assert.deepEqual(plan.literal_command, ["send-keys", "-l", "-t", "%56", "hello"])
  assert.deepEqual(plan.submit_command, ["send-keys", "-t", "%56", "C-m"])
  assert.equal(plan.submitted, true)
  assert.equal(plan.target, "%56")
})

test("buildSendKeysPlan: submit false has no submit command (text left unsent)", () => {
  const plan = buildSendKeysPlan("56", "hello", false)
  assert.deepEqual(plan.literal_command, ["send-keys", "-l", "-t", "%56", "hello"])
  assert.equal(plan.submit_command, null)
  assert.equal(plan.submitted, false)
})

test("sendKeys(submit:true) types the literal text and then sends Enter (C-m)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    const result = await sendKeys("56", "deploy now", { submit: true })

    const calls = readCalls(logPath)
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[0], ["send-keys", "-l", "-t", "%56", "deploy now"])
    assert.deepEqual(calls[1], ["send-keys", "-t", "%56", "C-m"])
    assert.equal(result.submitted, true)
    assert.equal(result.target, "%56")
    assert.ok(result.sent_at)
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("sendKeys(submit:false) types the text but never sends Enter", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    const result = await sendKeys("56", "ls -la", { submit: false })

    const calls = readCalls(logPath)
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0], ["send-keys", "-l", "-t", "%56", "ls -la"])
    assert.equal(result.submitted, false)
    assert.equal(result.submit_command, null)
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("sendKeys defaults to submitting Enter when no option is given", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    await sendKeys("7", "echo hi")
    const calls = readCalls(logPath)
    assert.equal(calls.length, 2)
    assert.deepEqual(calls[1], ["send-keys", "-t", "%7", "C-m"])
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("sendKeys throws a TideError when tmux is missing", async () => {
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TMUX_BIN = "/nonexistent/tmux-binary-xyz"
    await assert.rejects(() => sendKeys("56", "x"), /tmux send-keys to %56 failed/)
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
  }
})
