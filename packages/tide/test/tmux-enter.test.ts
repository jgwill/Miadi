// Real PTY regression for jgwill/Miadi#859. Fake-tmux argv tests cannot tell
// Enter from Ctrl-M: they become different bytes under Pi's modifyOtherKeys.
import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { sendKeys, sendPaneKey } from "../src/client"
import { trustSteerGateProbes } from "../src/steer-gate"

async function waitFor(check: () => boolean): Promise<void> {
  const deadline = Date.now() + 5000
  while (!check()) {
    if (Date.now() > deadline) throw new Error("tmux input probe did not settle")
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

test("real tmux: Send and standalone Enter reach legacy and Pi extended-key prompts", { timeout: 20_000 }, async t => {
  const bin = process.env.TIDE_TMUX_BIN?.trim() || "tmux"
  const version = spawnSync(bin, ["-V"], { encoding: "utf8" })
  if ((version.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") {
    t.skip("tmux is not installed; argv coverage still runs")
    return
  }
  assert.equal(version.status, 0, version.stderr)

  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-enter-"))
  const socket = `tide-enter-${process.pid}-${Date.now()}`
  const previousBin = process.env.TIDE_TMUX_BIN
  // Isolated server: no user panes or tmux configuration can be changed.
  const tmux = (...args: string[]) => execFileSync(bin, ["-L", socket, ...args], { encoding: "utf8", timeout: 5000 })
  const gate = trustSteerGateProbes({
    readPosture: () => ({ mode: "controller" as const, source: "test" }),
    isInteractive: () => true,
    env: {},
  })
  try {
    const config = join(dir, "tmux.conf")
    writeFileSync(config, "set -g extended-keys on\n")
    const wrapper = join(dir, "tmux-probe.sh")
    const quote = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
    writeFileSync(wrapper, `#!/bin/sh\nexec ${quote(bin)} -L ${quote(socket)} "$@"\n`, { mode: 0o755 })
    process.env.TIDE_TMUX_BIN = wrapper
    const recorder = join(dir, "recorder.cjs")
    writeFileSync(recorder, `
const fs = require('node:fs');
const [log, ready, mode] = process.argv.slice(2);
process.stdin.setRawMode(true);
process.stdin.resume();
process.stdin.on('data', data => fs.appendFileSync(log, data));
if (mode === 'extended') process.stdout.write('\\x1b[>4;2m');
fs.writeFileSync(ready, 'ready');
`)
    for (const mode of ["legacy", "extended"]) {
      const log = join(dir, `${mode}.bytes`)
      const ready = join(dir, `${mode}.ready`)
      writeFileSync(log, "")
      const pane = tmux("-f", config, "new-session", "-d", "-s", mode, "-P", "-F", "#{pane_id}",
        process.execPath, recorder, log, ready, mode).trim()
      await waitFor(() => existsSync(ready))
      if (mode === "extended") {
        await waitFor(() => tmux("display-message", "-p", "-t", pane, "#{pane_key_mode}").trim() === "Ext 2")
        // Demonstrate the original bug: Ctrl-M is NOT a carriage return.
        tmux("send-keys", "-t", pane, "C-m")
        await waitFor(() => readFileSync(log).length > 0)
        assert.equal(readFileSync(log, "utf8"), "\x1b[27;5;109~")
        writeFileSync(log, "")
      }

      await sendKeys(pane, "draft", { submit: false, gate })
      await waitFor(() => readFileSync(log, "utf8") === "draft")
      await new Promise(resolve => setTimeout(resolve, 100))
      assert.equal(readFileSync(log, "utf8"), "draft", `${mode}: submit:false never presses Enter`)

      await sendPaneKey(pane, "Enter", { gate })
      await waitFor(() => readFileSync(log, "utf8") === "draft\r")
      await new Promise(resolve => setTimeout(resolve, 100))
      assert.equal(readFileSync(log, "utf8"), "draft\r", `${mode}: standalone Enter presses exactly once`)

      writeFileSync(log, "")
      await sendKeys(pane, "send", { gate })
      await waitFor(() => readFileSync(log, "utf8") === "send\r\r")
      assert.equal(readFileSync(log, "utf8"), "send\r\r", `${mode}: automatic submit retains the existing TUI settle/repeat`)
    }
  } finally {
    if (previousBin === undefined) delete process.env.TIDE_TMUX_BIN
    else process.env.TIDE_TMUX_BIN = previousBin
    try { tmux("kill-server") } catch { /* startup may have failed */ }
    rmSync(dir, { recursive: true, force: true })
  }
})
