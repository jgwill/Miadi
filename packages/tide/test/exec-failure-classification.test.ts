// Why a CLI failure must name its own KIND — regression cover for 2026-08-07.
//
// `/api/tide/terminals` answered 500 for days with
// `tide operator terminals --format json failed: Command failed: <argv>` while
// the command it was calling exited **0** with correct JSON in 113.8s. Node's
// `execFile` emits that identical `Command failed:` string for a timeout kill,
// for a non-zero exit, and for a maxBuffer overflow, so the old wrapper asserted
// a failure it had never observed and sent two people hunting a broken binary.
//
// These tests fix the distinction in place: each kind has a different fix, so
// each must be separable WITHOUT parsing prose.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { runTideJson, resetTideBinCache, resolveTideBin, MIADI_TIDE_BIN, TERMINALS_TIMEOUT_MS } from "../src/client"
import { TideError } from "../src/errors"

/** Install a fake `tide` at TIDE_BIN whose body is the given shell script. */
function fakeTide(body: string): { bin: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-fail-"))
  const bin = join(dir, "tide")
  writeFileSync(bin, `#!/bin/sh\n${body}\n`)
  chmodSync(bin, 0o755)
  const prev = process.env.TIDE_BIN
  process.env.TIDE_BIN = bin
  resetTideBinCache()
  return {
    bin,
    cleanup: () => {
      if (prev === undefined) delete process.env.TIDE_BIN
      else process.env.TIDE_BIN = prev
      resetTideBinCache()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

async function failure(args: string[], timeoutMs: number): Promise<TideError> {
  try {
    await runTideJson(args, { timeoutMs })
  } catch (err) {
    assert.ok(err instanceof TideError, "every CLI failure surfaces as a TideError")
    return err
  }
  throw new Error("expected a failure, got a result")
}

test("a slow command that is KILLED reports timeout — never 'failed' — with elapsed AND limit", async () => {
  // Exits 0 eventually. The only reason it does not is the limit, and that is
  // exactly the case the old wrapper called a failure.
  const f = fakeTide('sleep 5; echo "[]"')
  try {
    const err = await failure(["operator", "terminals", "--format", "json"], 400)
    assert.equal(err.kind, "timeout")
    assert.equal(err.detail?.exitCode, null, "a killed child never got to choose an exit code")
    assert.ok(err.detail?.signal, "the signal that killed it is part of the evidence")
    // Both numbers, together: either alone is unactionable.
    assert.equal(err.detail?.timeoutMs, 400)
    assert.ok((err.detail?.elapsedMs ?? 0) > 0)
    assert.match(err.message, /TIMED OUT/)
    assert.match(err.message, /limit 0\.4s/)
    assert.doesNotMatch(err.message, /Command failed/)
  } finally {
    f.cleanup()
  }
})

test("a signal from OUTSIDE, well before the limit, is 'killed' — never a timeout", async () => {
  // 2026-09-13: a server restart SIGTERMed an in-flight peek after 1.3s with an
  // 8s limit, and the message said TIMED OUT and told the operator to raise the
  // limit. The shell here signals itself, so execFile did not send the signal.
  const f = fakeTide("sleep 0.2; kill -TERM $$")
  try {
    const err = await failure(["operator", "peek", "%116", "--lines", "40", "--format", "json"], 8_000)
    assert.equal(err.kind, "killed")
    assert.equal(err.detail?.signal, "SIGTERM")
    assert.equal(err.detail?.exitCode, null)
    assert.ok((err.detail?.elapsedMs ?? 0) < 8_000, "the limit was not reached")
    assert.match(err.message, /was stopped by SIGTERM/)
    assert.match(err.message, /before its 8\.0s limit/)
    assert.doesNotMatch(err.message, /TIMED OUT|Raise the limit/)
  } finally {
    f.cleanup()
  }
})

test("a genuine non-zero exit reports the code and carries stderr", async () => {
  const f = fakeTide('echo "no such verb: wobble" >&2; exit 3')
  try {
    const err = await failure(["wobble", "--format", "json"], 5_000)
    assert.equal(err.kind, "exit")
    assert.equal(err.detail?.exitCode, 3)
    assert.match(err.message, /exited 3/)
    assert.match(err.message, /no such verb: wobble/, "stderr is the whole reason to look")
  } finally {
    f.cleanup()
  }
})

test("an unresolvable binary is OUR configuration, and says so", async () => {
  const prev = process.env.TIDE_BIN
  process.env.TIDE_BIN = join(tmpdir(), "definitely-not-a-tide-binary-a9f3")
  resetTideBinCache()
  try {
    const err = await failure(["context", "--format", "json"], 5_000)
    assert.equal(err.kind, "binary_missing")
    assert.match(err.message, /TIDE_BIN/)
    assert.match(err.message, /sudo apt install miadi-tide/, "the miss names the package that ships tide")
  } finally {
    if (prev === undefined) delete process.env.TIDE_BIN
    else process.env.TIDE_BIN = prev
    resetTideBinCache()
  }
})

test("exit 0 with non-JSON stdout is its own kind, not a command failure", async () => {
  const f = fakeTide('echo "Operator Terminals table"')
  try {
    const err = await failure(["operator", "terminals", "--format", "json"], 5_000)
    assert.equal(err.kind, "non_json")
  } finally {
    f.cleanup()
  }
})

test("the terminals limit is grounded in the measurement, not in taste", () => {
  // 2026-08-07 on gaia: 113.79s for 52 panes, exit 0. The cost is ~1.1s per
  // tmux SERVER round-trip and tide makes 1 + 2N of them, so the limit has to
  // clear roughly double today's herd — not "a few seconds", which is what 8s
  // was and why this verb had been dead since the herd passed ~4 panes.
  assert.ok(TERMINALS_TIMEOUT_MS >= 2 * 113_790, "must clear 2× the measured 113.79s")
})

test("with no TIDE_BIN, tide is the miadi-tide package's /usr/bin/tide when the host has it", async () => {
  const prev = process.env.TIDE_BIN
  delete process.env.TIDE_BIN
  resetTideBinCache()
  try {
    const bin = await resolveTideBin()
    if (existsSync(MIADI_TIDE_BIN)) assert.equal(bin, MIADI_TIDE_BIN)
    else assert.ok(bin.length > 0)
  } finally {
    if (prev !== undefined) process.env.TIDE_BIN = prev
    resetTideBinCache()
  }
})
