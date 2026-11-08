// `openAgentSession` — /missions opening a mission's session in /tide (jgwill/Miadi#868).
//
// A refusal (exit 4) prints its plan as JSON and must come back as an answer the route can
// show. The controller gate and an unknown session (exit 2) come back in tide's own words.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { openAgentSession, resetTideBinCache } from "../src/client"
import { TideError } from "../src/errors"

function fakeTide(body: string): { log: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-agent-open-"))
  const bin = join(dir, "tide")
  const log = join(dir, "argv")
  writeFileSync(bin, `#!/bin/sh\necho "$* | allow=$TIDE_ALLOW_NON_INTERACTIVE_RUN" > ${log}\n${body}\n`)
  chmodSync(bin, 0o755)
  const prev = process.env.TIDE_BIN
  process.env.TIDE_BIN = bin
  resetTideBinCache()
  return {
    log,
    cleanup: () => {
      if (prev === undefined) delete process.env.TIDE_BIN
      else process.env.TIDE_BIN = prev
      resetTideBinCache()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

test("a dry run asks for the session's plan and returns it", async () => {
  const fake = fakeTide(`echo '{"state": "running", "tmux_session": "t8", "pane_id": "%133", "executed": false}'`)
  try {
    const result = await openAgentSession({ session: "BCAEA62D" })
    assert.equal(result.exitCode, 0)
    assert.equal(result.plan?.pane_id, "%133")
    assert.equal(readFileSync(fake.log, "utf8").trim(), "agents open bcaea62d --format json | allow=")
  } finally {
    fake.cleanup()
  }
})

test("run adds --run and answers the interactive-terminal gate", async () => {
  const fake = fakeTide(`echo '{"state": "resume", "pane_id": "%201", "executed": true}'`)
  try {
    const result = await openAgentSession({ session: "bcaea62d-31b5-4f2c-bc8d-5a9bfce9d6d5", run: true, expect: "0123456789abcdef" })
    assert.equal(result.plan?.executed, true)
    assert.equal(
      readFileSync(fake.log, "utf8").trim(),
      "agents open bcaea62d-31b5-4f2c-bc8d-5a9bfce9d6d5 --format json --run --expect 0123456789abcdef | allow=1",
    )
  } finally {
    fake.cleanup()
  }
})

test("a refusal (exit 4) is an answer with its plan", async () => {
  const fake = fakeTide(`echo '{"state": "refused", "reason": "it runs outside tmux", "executed": false}'; exit 4`)
  try {
    const result = await openAgentSession({ session: "bcaea62d" })
    assert.equal(result.exitCode, 4)
    assert.equal(result.plan?.reason, "it runs outside tmux")
  } finally {
    fake.cleanup()
  }
})

test("an unknown session (exit 2, no JSON) comes back in tide's own words", async () => {
  const fake = fakeTide(`echo "Error: no session deadbeef on the binding line" >&2; exit 2`)
  try {
    const result = await openAgentSession({ session: "deadbeef" })
    assert.equal(result.exitCode, 2)
    assert.equal(result.plan, null)
    assert.match(result.message ?? "", /no session deadbeef/)
  } finally {
    fake.cleanup()
  }
})

test("a key that is not a session id never reaches tide", async () => {
  await assert.rejects(openAgentSession({ session: "t8; rm -rf /" }), TideError)
  await assert.rejects(openAgentSession({ session: "1234567" }), TideError)
  await assert.rejects(openAgentSession({ session: "bcaea62d", run: true, expect: "--force" }), TideError)
})
