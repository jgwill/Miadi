// `openCompanion` — the cockpit's way to `tide companion open` (jgwill/Miadi#714).
//
// Exit 3 (done with warnings) and 4 (refused) still print the plan as JSON, so they
// must come back as answers the route can show, not as thrown failures.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { openCompanion, resetTideBinCache } from "../src/client"
import { TideError } from "../src/errors"

/** A fake `tide` that records its argv and the consent variable, then runs `body`. */
function fakeTide(body: string): { log: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-companion-"))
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

test("a dry run passes the episode and returns the plan", async () => {
  const fake = fakeTide(`echo '{"state": "create", "session": "episode-550-mia-companion"}'`)
  try {
    const result = await openCompanion({ episode: "550" })
    assert.equal(result.exitCode, 0)
    assert.equal(result.plan?.state, "create")
    assert.equal(readFileSync(fake.log, "utf8").trim(), "companion open --episode 550 --format json | allow=")
  } finally {
    fake.cleanup()
  }
})

test("run adds --run and answers the interactive-terminal gate for the authenticated person", async () => {
  const fake = fakeTide(`echo '{"executed": true}'`)
  try {
    await openCompanion({ episode: "339", seat: "mia", archive: true, run: true })
    assert.equal(
      readFileSync(fake.log, "utf8").trim(),
      "companion open --episode 339 --format json --seat mia --archive --run | allow=1",
    )
  } finally {
    fake.cleanup()
  }
})

test("a refusal (exit 4) is an answer with its plan, not a thrown failure", async () => {
  const fake = fakeTide(`echo '{"state": "archive refused: the seat still listens", "executed": false}'; exit 4`)
  try {
    const result = await openCompanion({ episode: "550", archive: true, run: true })
    assert.equal(result.exitCode, 4)
    assert.equal(result.plan?.executed, false)
  } finally {
    fake.cleanup()
  }
})

test("the controller gate (exit 2, no JSON) comes back in tide's own words", async () => {
  const fake = fakeTide(`echo "Opening a companion seat requires ACTIVE_CONTROLLER mode."; exit 2`)
  try {
    const result = await openCompanion({ episode: "550", run: true })
    assert.equal(result.exitCode, 2)
    assert.equal(result.plan, null)
    assert.match(result.message ?? "", /ACTIVE_CONTROLLER/)
  } finally {
    fake.cleanup()
  }
})

test("an episode that could be read as an option is refused before tide runs", async () => {
  const fake = fakeTide(`echo '{}'`)
  try {
    await assert.rejects(openCompanion({ episode: "--run" }), TideError)
    await assert.rejects(openCompanion({ episode: "550", seat: "mia;rm" }), TideError)
  } finally {
    fake.cleanup()
  }
})

test("a ceremony and the person who talks are named to tide (jgwill/Miadi#1197)", async () => {
  const fake = fakeTide(`echo '{"ceremony": {"root": true}}'`)
  const ceremony = "3ebb6644-60a7-482f-9a24-a75b3831ccb3"
  try {
    await openCompanion({ episode: "587", seat: "orpheus", ceremony, person: "  --Grace \n Hopper " })
    assert.equal(
      readFileSync(fake.log, "utf8").trim(),
      `companion open --episode 587 --format json --seat orpheus --ceremony ${ceremony} --person=--Grace Hopper | allow=`,
    )
    for (const bad of ["3ebb6644", "--run", "../x"]) {
      await assert.rejects(openCompanion({ episode: "587", ceremony: bad }), TideError)
    }
  } finally {
    fake.cleanup()
  }
})
