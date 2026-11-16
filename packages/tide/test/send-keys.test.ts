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

import { sendKeys, buildSendKeysPlan, normalizePaneTarget, splitLiteral, LITERAL_PART_BYTES } from "../src/client"
import { TideError } from "../src/errors"
import { trustSteerGateProbes } from "../src/steer-gate"

/**
 * Steer-gate probes answering yes to all three questions (EP152 wave-2 W1),
 * branded via trustSteerGateProbes (W10a). The execution tests below exercise
 * the tmux transport; the gate has its own suite (steer-gate.test.ts) plus
 * the refusal tests at the end of this file.
 */
const openGate = trustSteerGateProbes({
  readPosture: () => ({ mode: "controller" as const, source: "test" }),
  isInteractive: () => true,
  resolveTarget: () => true,
  env: {},
})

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

test("buildSendKeysPlan: submit true yields a literal + Enter submit command", () => {
  const plan = buildSendKeysPlan("56", "hello", true)
  assert.deepEqual(plan.literal_command, ["send-keys", "-l", "-t", "%56", "hello"])
  assert.deepEqual(plan.submit_command, ["send-keys", "-t", "%56", "Enter"])
  assert.equal(plan.submitted, true)
  assert.equal(plan.target, "%56")
})

test("buildSendKeysPlan: submit false has no submit command (text left unsent)", () => {
  const plan = buildSendKeysPlan("56", "hello", false)
  assert.deepEqual(plan.literal_command, ["send-keys", "-l", "-t", "%56", "hello"])
  assert.equal(plan.submit_command, null)
  assert.equal(plan.submitted, false)
})

test("sendKeys(submit:true) types the literal text then submits Enter twice — a TUI stages the burst as a paste and the first Enter only closes it", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    const result = await sendKeys("56", "deploy now", { submit: true, gate: openGate })

    const calls = readCalls(logPath)
    assert.equal(calls.length, 3)
    assert.deepEqual(calls[0], ["send-keys", "-l", "-t", "%56", "deploy now"])
    assert.deepEqual(calls[1], ["send-keys", "-t", "%56", "Enter"])
    assert.deepEqual(calls[2], ["send-keys", "-t", "%56", "Enter"])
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
    const result = await sendKeys("56", "ls -la", { submit: false, gate: openGate })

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
    await sendKeys("7", "echo hi", { gate: openGate })
    const calls = readCalls(logPath)
    assert.equal(calls.length, 3)
    assert.deepEqual(calls[1], ["send-keys", "-t", "%7", "Enter"])
    assert.deepEqual(calls[2], ["send-keys", "-t", "%7", "Enter"])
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
    await assert.rejects(() => sendKeys("56", "x", { gate: openGate }), /tmux send-keys to %56 failed/)
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
  }
})

// ── EP152 wave-2: steer gate (W1) + wrong-mux dispatch assertion (W2) ───────

test("tmux steers are gated: observer posture refuses before tmux is ever spawned", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    await assert.rejects(
      () =>
        sendKeys("56", "deploy now", {
          gate: trustSteerGateProbes({
            ...openGate,
            readPosture: () => ({ mode: "observer" as const, source: "test" }),
          }),
        }),
      (err: unknown) =>
        err instanceof TideError && /steer gate refused/.test(err.message) && /ACTIVE_CONTROLLER/.test(err.message),
    )
    assert.deepEqual(readCalls(logPath), [], "a refused steer must never spawn tmux")
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("tmux liveness probe runs `list-panes -a` and refuses a target that is not live", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    // the fake tmux records argv and prints nothing → no pane ids → not live
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    await assert.rejects(
      () =>
        sendKeys("56", "deploy now", {
          gate: trustSteerGateProbes({
            readPosture: openGate.readPosture,
            isInteractive: openGate.isInteractive,
            env: {},
          }),
        }),
      (err: unknown) => err instanceof TideError && /not currently resolved/.test(err.message),
    )
    const calls = readCalls(logPath)
    assert.deepEqual(calls, [["list-panes", "-a", "-F", "#{pane_id}"]], "only the read-only probe ran")
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("a herdr-shaped id on the tmux path fails loudly instead of becoming a bogus %-target", async () => {
  for (const herdrish of ["w1:p2", "w2:pE", "1-2"]) {
    await assert.rejects(
      () => sendKeys(herdrish, "x", { gate: openGate }),
      (err: unknown) =>
        err instanceof TideError && /herdr pane id but the tmux path/.test(err.message),
    )
  }
})

test("unbranded gate overrides are refused on the tmux path before tmux is spawned (W10a)", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    await assert.rejects(
      () =>
        sendKeys("56", "pwned", {
          // full affirmative probes + env escape — but unbranded (request-derived shape)
          gate: {
            readPosture: () => ({ mode: "controller" as const, source: "forged" }),
            isInteractive: () => true,
            resolveTarget: () => true,
            env: { TIDE_ALLOW_NON_INTERACTIVE_RUN: "1" },
          },
        }),
      (err: unknown) =>
        err instanceof TideError && /not branded by trustSteerGateProbes/.test(err.message),
    )
    assert.deepEqual(readCalls(logPath), [], "no forged steer ever spawned tmux")
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

// jgwill/Miadi#1031: tmux refuses one command of about 16 KB, so a long message is typed in parts.
test("splitLiteral keeps every part under the byte cap, never splits a character, and joins back to the message", () => {
  const message = "é—a".repeat(5000) + "🌸".repeat(3000)
  const parts = splitLiteral(message, 8000)
  assert.ok(parts.length > 1)
  for (const part of parts) assert.ok(Buffer.byteLength(part) <= 8000, `part of ${Buffer.byteLength(part)} bytes`)
  assert.equal(parts.join(""), message)
  assert.ok(!parts.some((part) => part.includes("�")))
  assert.deepEqual(splitLiteral("short"), ["short"])
  assert.deepEqual(splitLiteral(""), [""])
})

test("sendKeys types a message over LITERAL_PART_BYTES as several literal calls in order, then Enter", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-sk-"))
  const logPath = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = logPath
    process.env.TIDE_TMUX_BIN = writeFakeTmux(dir)
    const message = "word ".repeat(4000)
    await sendKeys("56", message, { submit: true, gate: openGate })

    const calls = readCalls(logPath)
    const literal = calls.filter((call) => call[1] === "-l")
    assert.equal(literal.length, Math.ceil(Buffer.byteLength(message) / LITERAL_PART_BYTES))
    for (const call of literal) assert.deepEqual(call.slice(0, 4), ["send-keys", "-l", "-t", "%56"])
    // The fake joins argv with tabs and drops empty fields, so the spaces inside each part survive.
    assert.equal(literal.map((call) => call[4]).join(""), message)
    assert.deepEqual(calls.slice(literal.length), [["send-keys", "-t", "%56", "Enter"], ["send-keys", "-t", "%56", "Enter"]])
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})
