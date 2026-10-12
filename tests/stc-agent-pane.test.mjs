/**
 * Which pane holds the agent a steer is addressed to — lib/stc/agent-pane.ts.
 *
 * The case that failed on 2026-10-12: the stcbot pane's foreground process was
 * a nested bash, `claude` ran below it, and tmux's pane_current_command said
 * "bash". Every webhook steer was refused as "no pane running claude".
 *
 * Run:
 *   node --experimental-transform-types --test tests/stc-agent-pane.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import {
  parsePaneListing,
  panesHolding,
  pickPane,
} from "../lib/stc/agent-pane.ts"

// The stcbot pane as tmux and ps described it on 2026-10-12.
const STCBOT_PANES = "%12 1 28014 bash\n"
const STCBOT_PS = [
  "    1     0 systemd",
  "28014  3763 bash",
  "581971 28014 bash",
  "581975 581971 claude",
  "583582 581975 npm exec inquir",
  "584083 584077 MainThread",
].join("\n")

test("a claude started under a nested shell is found below the pane's shell", async () => {
  const panes = parsePaneListing(STCBOT_PANES)
  const matches = await panesHolding(panes, "claude", async () => STCBOT_PS)
  assert.equal(pickPane(matches), "%12")
})

test("a pane whose current command is the agent needs no process table", async () => {
  const panes = parsePaneListing("%3 0 100 nvim\n%4 1 200 claude\n")
  const matches = await panesHolding(panes, "claude", async () => {
    throw new Error("ps must not be read when tmux already names the agent")
  })
  assert.equal(pickPane(matches), "%4")
})

test("a pane with no agent anywhere below it is not a match", async () => {
  const panes = parsePaneListing("%7 1 300 bash\n")
  const matches = await panesHolding(panes, "claude", async () => "300 1 bash\n301 300 vim\n")
  assert.equal(pickPane(matches), null)
})

test("the active pane wins when two panes hold the agent", async () => {
  const panes = parsePaneListing("%1 0 10 bash\n%2 1 20 bash\n")
  const ps = "10 1 bash\n11 10 claude\n20 1 bash\n21 20 bash\n22 21 claude\n"
  const matches = await panesHolding(panes, "claude", async () => ps)
  assert.equal(pickPane(matches), "%2")
})

test("a command with spaces is read whole", () => {
  const [pane] = parsePaneListing("%9 1 42 next-server (v16.3.5)\n")
  assert.deepEqual(pane, { id: "%9", active: true, pid: 42, command: "next-server (v16.3.5)" })
})
