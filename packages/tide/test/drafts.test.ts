// `listDrafts` and `withdrawDraft`: the drafts /tide shows and the withdrawal its
// author decides (jgwill/Miadi#691, Episode 548 S2 and H3).
//
// A fake `tide` records its argv and prints a fixture, so no draft store is read.
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { listDrafts, withdrawDraft, resetTideBinCache } from "../src/client"
import { TideError } from "../src/errors"

/** A fake `tide`: writes its argv to a file, then runs `body`. Fixtures come through files, never the script. */
function fakeTide(body: string): { dir: string; log: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-drafts-"))
  const bin = join(dir, "tide")
  const log = join(dir, "argv")
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' "$@" > "${log}"\n${body}\n`)
  chmodSync(bin, 0o755)
  const prev = process.env.TIDE_BIN
  process.env.TIDE_BIN = bin
  resetTideBinCache()
  return {
    dir,
    log,
    cleanup: () => {
      if (prev === undefined) delete process.env.TIDE_BIN
      else process.env.TIDE_BIN = prev
      resetTideBinCache()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

const argv = (log: string) => readFileSync(log, "utf8").split("\n").filter(Boolean)

const draft = (over: Record<string, unknown> = {}) => ({
  id: "815c1c5433c0",
  subject: "draft:815c1c5433c0",
  state: "parked",
  kind: "mctgo",
  pane: "mctgo-2610300833:0.0",
  team: "T5",
  target_session: "t5-tide-multi-user",
  session_id: null,
  labels: { paths: ["app/tide/"], team: "T5" },
  version: 1,
  chars: 1470,
  in_view: false,
  reason: "out of view",
  opened_at: "2026-10-30T12:56:09+00:00",
  changed_at: "2026-10-31T06:04:23+00:00",
  closed_at: null,
  ...over,
})

test("listDrafts runs `drafts list --json`, never --text, and parses one object per line", async () => {
  const fake = fakeTide(`cat "$(dirname "$0")/out.jsonl"`)
  try {
    writeFileSync(
      join(fake.dir, "out.jsonl"),
      [JSON.stringify(draft()), "", "not json", "[1,2]", JSON.stringify(draft({ id: "930bd3871d71", kind: "shell" }))].join("\n"),
    )
    const drafts = await listDrafts()
    assert.deepEqual(argv(fake.log), ["drafts", "list", "--json"])
    assert.deepEqual(drafts.map((d) => d.id), ["815c1c5433c0", "930bd3871d71"])
    assert.equal(drafts[0].team, "T5")
  } finally {
    fake.cleanup()
  }
})

test("listDrafts drops a `text` key a runtime printed anyway", async () => {
  const fake = fakeTide(`cat "$(dirname "$0")/out.jsonl"`)
  try {
    writeFileSync(join(fake.dir, "out.jsonl"), JSON.stringify(draft({ text: "the words of the draft" })) + "\n")
    const [one] = await listDrafts({ all: true })
    assert.deepEqual(argv(fake.log), ["drafts", "list", "--json", "--all"])
    assert.equal("text" in one, false)
    assert.equal(JSON.stringify(one).includes("the words of the draft"), false)
  } finally {
    fake.cleanup()
  }
})

test("withdrawDraft passes the id and the reason as separate arguments and reads the closed id", async () => {
  const fake = fakeTide(`echo "tide.draft.withdrawn  815c1c5433c0  mctgo-2610300833:0.0  not this one"`)
  try {
    const result = await withdrawDraft("draft:815c", { reason: "not this one;\n rm -rf /" })
    assert.deepEqual(argv(fake.log), ["drafts", "withdraw", "draft:815c", "--reason", "not this one; rm -rf /"])
    assert.equal(result.id, "815c1c5433c0")
  } finally {
    fake.cleanup()
  }
})

test("withdrawDraft without a reason passes none", async () => {
  const fake = fakeTide(`echo "tide.draft.withdrawn  815c1c5433c0  p  withdrawn by the person"`)
  try {
    await withdrawDraft("815c1c5433c0")
    assert.deepEqual(argv(fake.log), ["drafts", "withdraw", "815c1c5433c0"])
  } finally {
    fake.cleanup()
  }
})

test("withdrawDraft refuses what is not a draft id before running tide", async () => {
  const fake = fakeTide(`echo ran`)
  try {
    for (const bad of ["81", "--all", "815c 1c54", "../x", "ZZZZ"]) {
      await assert.rejects(withdrawDraft(bad), TideError)
    }
    await assert.rejects(withdrawDraft("815c1c5433c0", { reason: "x".repeat(501) }), TideError)
    assert.throws(() => readFileSync(fake.log), /ENOENT/)
  } finally {
    fake.cleanup()
  }
})

test("a refusal from tide is a TideError of kind exit carrying its reason", async () => {
  const fake = fakeTide(`echo "Error: draft 815c1c5433c0 is withdrawn, not open" >&2; exit 1`)
  try {
    await assert.rejects(withdrawDraft("815c1c5433c0"), (err: unknown) => {
      assert.ok(err instanceof TideError)
      assert.equal(err.detail?.kind, "exit")
      assert.match(err.detail?.stderr ?? "", /is withdrawn, not open/)
      return true
    })
  } finally {
    fake.cleanup()
  }
})
