// One key at a time into a tmux pane, to answer an agent's question (jgwill/Miadi#817).
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { PANE_KEYS, buildPaneKeyPlan, isPaneKey, sendPaneKey } from "../src/client"
import { trustSteerGateProbes } from "../src/steer-gate"

const openGate = trustSteerGateProbes({
  readPosture: () => ({ mode: "controller" as const, source: "test" }),
  isInteractive: () => true,
  resolveTarget: () => true,
  env: {},
})

function fakeTmux(dir: string): string {
  const bin = join(dir, "fake-tmux.sh")
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\t' "$@" >> "$TIDE_TEST_LOG"\nprintf '\\n' >> "$TIDE_TEST_LOG"\n`)
  chmodSync(bin, 0o755)
  return bin
}
const calls = (log: string) =>
  existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t").filter(Boolean)) : []

test("only Up, Down and Enter can be pressed; Tab and Shift-Tab change a Claude prompt's mode and stay out", () => {
  assert.deepEqual([...PANE_KEYS], ["Up", "Down", "Enter"])
  for (const k of ["Tab", "BTab", "Escape", "C-c", "Up Enter", "", 1]) assert.equal(isPaneKey(k), false, String(k))
  assert.deepEqual(buildPaneKeyPlan("56", "Enter").command, ["send-keys", "-t", "%56", "Enter"])
  assert.deepEqual(buildPaneKeyPlan("%7", "Down").command, ["send-keys", "-t", "%7", "Down"])
})

test("sendPaneKey presses the key exactly once: no literal text and no second Enter", async () => {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-key-"))
  const log = join(dir, "calls.log")
  const prev = process.env.TIDE_TMUX_BIN
  try {
    process.env.TIDE_TEST_LOG = log
    process.env.TIDE_TMUX_BIN = fakeTmux(dir)
    await sendPaneKey("56", "Down", { gate: openGate })
    await sendPaneKey("56", "Enter", { gate: openGate })
    assert.deepEqual(calls(log), [["send-keys", "-t", "%56", "Down"], ["send-keys", "-t", "%56", "Enter"]])
    await assert.rejects(() => sendPaneKey("56", "Tab" as never, { gate: openGate }), /key must be one of/)
    await assert.rejects(() => sendPaneKey("w1:p2", "Enter", { gate: openGate }), /tmux panes only/)
  } finally {
    if (prev === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = prev
    delete process.env.TIDE_TEST_LOG
    rmSync(dir, { recursive: true, force: true })
  }
})

test("sendPaneKey is steer-gated: an observer posture refuses before tmux runs", async () => {
  const closed = trustSteerGateProbes({
    readPosture: () => ({ mode: "observer" as const, source: "test" }),
    isInteractive: () => true,
    resolveTarget: () => true,
    env: {},
  })
  await assert.rejects(() => sendPaneKey("56", "Enter", { gate: closed }))
})
