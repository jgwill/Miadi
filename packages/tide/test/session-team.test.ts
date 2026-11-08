// Session teams through tmux (jgwill/Miadi#817): reading every session's
// `@miadi-team` option and first-pane folder, and setting or clearing it.
//
// A fake `tmux` (a shell script) records its argv and prints a fixture, so no
// live tmux server is touched. Run:  cd packages/tide && npm test

import { test, afterEach } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { sessionTeams, setSessionTeam, SESSION_TEAM_PATTERN } from "../src/client"
import { TideError } from "../src/errors"

const dirs: string[] = []
afterEach(() => {
  delete process.env.TIDE_TMUX_BIN
  delete process.env.TIDE_TEST_LOG
  delete process.env.TIDE_TEST_OUT
  delete process.env.TIDE_TEST_ERR
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
})

/**
 * A fake tmux: appends its argv (tab-joined) to $TIDE_TEST_LOG, prints the file
 * $TIDE_TEST_OUT when set, and with $TIDE_TEST_ERR set prints it to stderr and
 * exits 1. Paths come through the environment, never through the script body.
 */
function fakeTmux(): { log: string; out: string } {
  const dir = mkdtempSync(join(tmpdir(), "tide-session-team-"))
  dirs.push(dir)
  const bin = join(dir, "fake-tmux.sh")
  writeFileSync(
    bin,
    `#!/bin/sh\nprintf '%s\\t' "$@" >> "$TIDE_TEST_LOG"\nprintf '\\n' >> "$TIDE_TEST_LOG"\n` +
      `if [ -n "$TIDE_TEST_ERR" ]; then printf '%s\\n' "$TIDE_TEST_ERR" >&2; exit 1; fi\n` +
      `if [ -n "$TIDE_TEST_OUT" ]; then cat "$TIDE_TEST_OUT"; fi\n`,
  )
  chmodSync(bin, 0o755)
  const log = join(dir, "calls.log")
  const out = join(dir, "out.txt")
  process.env.TIDE_TMUX_BIN = bin
  process.env.TIDE_TEST_LOG = log
  return { log, out }
}

const calls = (log: string) =>
  existsSync(log)
    ? readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t").filter((a) => a.length > 0))
    : []

test("sessionTeams: one list-panes call, the first pane of each session, the declared option", async () => {
  const { log, out } = fakeTmux()
  writeFileSync(
    out,
    [
      "gaia-var-disk-space\t\t/a/src/gaia",
      "gaia-var-disk-space\t\t/elsewhere",
      "stcbot\tT3\t/home/mia/workspace/.mino",
      "odd\tT2\t/path/with\ttab",
      "",
    ].join("\n"),
  )
  process.env.TIDE_TEST_OUT = out
  const rows = await sessionTeams()
  assert.deepEqual(rows, [
    { session: "gaia-var-disk-space", cwd: "/a/src/gaia", declared: null },
    { session: "stcbot", cwd: "/home/mia/workspace/.mino", declared: "T3" },
    { session: "odd", cwd: "/path/with\ttab", declared: "T2" },
  ])
  const argv = calls(log)
  assert.equal(argv.length, 1)
  assert.deepEqual(argv[0]!.slice(0, 3), ["list-panes", "-a", "-F"])
  assert.match(argv[0]!.join(" "), /#\{@miadi-team\}/)
})

test("sessionTeams: no tmux server running is no sessions, not an error", async () => {
  fakeTmux()
  process.env.TIDE_TEST_ERR = "no server running on /tmp/tmux-1007/default"
  assert.deepEqual(await sessionTeams(), [])
})

test("sessionTeams: any other tmux failure is a TideError", async () => {
  fakeTmux()
  process.env.TIDE_TEST_ERR = "unknown format"
  await assert.rejects(sessionTeams(), (err: unknown) => err instanceof TideError && /list-panes failed/.test((err as Error).message))
})

test("setSessionTeam: sets the option on the exact session, and clears it with null", async () => {
  const { log } = fakeTmux()
  await setSessionTeam("stcbot", "T3")
  await setSessionTeam("stcbot", null)
  assert.deepEqual(calls(log), [
    ["set-option", "-t", "=stcbot:", "@miadi-team", "T3"],
    ["set-option", "-u", "-t", "=stcbot:", "@miadi-team"],
  ])
})

test("setSessionTeam: refuses what is not a session name or a team id, without calling tmux", async () => {
  const { log } = fakeTmux()
  for (const bad of ["", "a:b", "a.b", "line\nbreak"]) {
    await assert.rejects(setSessionTeam(bad, "T1"), TideError)
  }
  for (const bad of ["", "-T1", "T 1", "T1;rm", "x".repeat(41)]) {
    await assert.rejects(setSessionTeam("stcbot", bad), TideError)
  }
  assert.deepEqual(calls(log), [])
  assert.ok(SESSION_TEAM_PATTERN.test("T7"))
  assert.ok(SESSION_TEAM_PATTERN.test("ui.ux-team_2"))
})

test("setSessionTeam: a tmux refusal is a TideError naming the session", async () => {
  fakeTmux()
  process.env.TIDE_TEST_ERR = "no such session: =gone:"
  await assert.rejects(setSessionTeam("gone", "T1"), (err: unknown) => err instanceof TideError && /session gone/.test((err as Error).message))
})
