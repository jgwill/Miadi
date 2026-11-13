// `listDrafts`, `withdrawDraft`, `readyDraft`, `unreadyDraft`: the drafts /tide shows,
// the withdrawal its author decides, and the ready flag that is the author's consent
// to send (jgwill/Miadi#691, Episode 548 S2, H3, R1).
//
// A fake `tide` records its argv and prints a fixture, so no draft store is read.
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { listDrafts, withdrawDraft, readyDraft, unreadyDraft, runDraft, draftWords, resetTideBinCache } from "../src/client"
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

test("a decision names the person it is for as --by, and refuses what is not a person id", async () => {
  const fake = fakeTide(`echo "tide.draft.withdrawn  815c1c5433c0  mctgo-2610300833:0.0  withdrawn by the person"`)
  try {
    await withdrawDraft("815c1c5433c0", { by: "node:human:1789710466321:95nnhl" })
    assert.deepEqual(argv(fake.log), ["drafts", "withdraw", "815c1c5433c0", "--by", "node:human:1789710466321:95nnhl"])
    await assert.rejects(unreadyDraft("815c1c5433c0", { by: "two words" }), TideError)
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

test("readyDraft passes exactly one of --at, --in, --judged and reads the moment and window", async () => {
  const fake = fakeTide(`echo "tide.draft.readied  815c1c5433c0  mctgo-2610300833:0.0  2026-10-31T19:00:00+00:00  window 3600 s"`)
  try {
    const at = await readyDraft("815c", { at: "2026-10-31T15:00:00-04:00" })
    assert.deepEqual(argv(fake.log), ["drafts", "ready", "815c", "--at", "2026-10-31T15:00:00-04:00"])
    assert.deepEqual([at.id, at.send_at, at.judged, at.window_seconds], ["815c1c5433c0", "2026-10-31T19:00:00+00:00", false, 3600])

    await readyDraft("815c1c5433c0", { in: "4h" }, { window: "30m" })
    assert.deepEqual(argv(fake.log), ["drafts", "ready", "815c1c5433c0", "--in", "4h", "--window", "30m"])
  } finally {
    fake.cleanup()
  }
})

test("readyDraft --judged reads a judged moment", async () => {
  const fake = fakeTide(`echo "tide.draft.readied  815c1c5433c0  mctgo-2610300833:0.0  judged  window 3600 s"`)
  try {
    const judged = await readyDraft("815c1c5433c0", { judged: true })
    assert.deepEqual(argv(fake.log), ["drafts", "ready", "815c1c5433c0", "--judged"])
    assert.equal(judged.send_at, null)
    assert.equal(judged.judged, true)
  } finally {
    fake.cleanup()
  }
})

test("readyDraft refuses a malformed moment, delay or window before running tide", async () => {
  const fake = fakeTide(`echo ran`)
  try {
    await assert.rejects(readyDraft("815c1c5433c0", { at: "tomorrow" }), TideError)
    await assert.rejects(readyDraft("815c1c5433c0", { at: "15:00; rm -rf /" }), TideError)
    await assert.rejects(readyDraft("815c1c5433c0", { in: "--judged" }), TideError)
    await assert.rejects(readyDraft("815c1c5433c0", { in: "1h" }, { window: "1 h" }), TideError)
    await assert.rejects(readyDraft("815c1c5433c0", {} as never), TideError)
    await assert.rejects(readyDraft("--all", { judged: true }), TideError)
    assert.throws(() => readFileSync(fake.log), /ENOENT/)
  } finally {
    fake.cleanup()
  }
})

test("unreadyDraft runs `drafts unready <id>`; a refusal carries tide's reason", async () => {
  const ok = fakeTide(`echo "tide.draft.unreadied  815c1c5433c0  mctgo-2610300833:0.0"`)
  try {
    const result = await unreadyDraft("draft:815c1c5433c0")
    assert.deepEqual(argv(ok.log), ["drafts", "unready", "draft:815c1c5433c0"])
    assert.equal(result.id, "815c1c5433c0")
  } finally {
    ok.cleanup()
  }
  const refused = fakeTide(`echo "Error: draft 815c1c5433c0 is parked, not ready" >&2; exit 1`)
  try {
    await assert.rejects(unreadyDraft("815c1c5433c0"), (err: unknown) => {
      assert.ok(err instanceof TideError)
      assert.match(err.detail?.stderr ?? "", /is parked, not ready/)
      return true
    })
  } finally {
    refused.cleanup()
  }
})

test("draftWords runs `drafts list --json --text` and keeps only the exact id's words", async () => {
  const fake = fakeTide(`cat "$(dirname "$0")/out.jsonl"`)
  try {
    writeFileSync(
      join(fake.dir, "out.jsonl"),
      [
        JSON.stringify(draft({ id: "815c1c5433c0", version: 7, text: "mctgo T8 the author's own words" })),
        JSON.stringify(draft({ id: "815c1c5433c1", text: "another draft's words" })),
        "not json",
      ].join("\n"),
    )
    const words = await draftWords("815c1c5433c0")
    assert.deepEqual(argv(fake.log), ["drafts", "list", "--json", "--text"])
    assert.deepEqual(words, { id: "815c1c5433c0", version: 7, text: "mctgo T8 the author's own words" })
    assert.equal(await draftWords("815c"), null, "a prefix names no words")
    assert.equal(await draftWords("deadbeef0000"), null)
  } finally {
    fake.cleanup()
  }
})

test("draftWords refuses what is not an exact draft id before running tide", async () => {
  const fake = fakeTide(`echo ran`)
  try {
    for (const bad of ["draft:815c1c5433c0", "--all", "815c 1c54", "ZZZZ"]) {
      await assert.rejects(draftWords(bad), TideError)
    }
    assert.throws(() => readFileSync(fake.log), /ENOENT/)
  } finally {
    fake.cleanup()
  }
})

test("a failing draftWords carries tide's stderr, never the words on its stdout", async () => {
  const fake = fakeTide(`echo '{"id": "815c1c5433c0", "text": "secret words"}'; echo "Error: store locked" >&2; exit 1`)
  try {
    await assert.rejects(draftWords("815c1c5433c0"), (err: unknown) => {
      assert.ok(err instanceof TideError)
      assert.equal(JSON.stringify({ m: err.message, d: err.detail }).includes("secret words"), false)
      return true
    })
  } finally {
    fake.cleanup()
  }
})

test("runDraft runs tide drafts run and reads a send, its completion, and a hold", async () => {
  const sent = fakeTide(`echo "tide.draft.run  815c1c5433c0  mctgo-2611110542:0.0  sent  completed: a pasted copy of the prompt removed; a single quote closed"`)
  try {
    const ran = await runDraft("815c1c5433c0", { by: "node:human:1789710464906:v02y5m", seen: "2026-11-13T15:21:19.536894+00:00" })
    assert.deepEqual(argv(sent.log), ["drafts", "run", "815c1c5433c0", "--by", "node:human:1789710464906:v02y5m", "--seen", "2026-11-13T15:21:19.536894+00:00"])
    await assert.rejects(runDraft("815c1c5433c0", { seen: "yesterday" }), TideError)
    assert.deepEqual({ ...ran, line: undefined }, { id: "815c1c5433c0", sent: true, reason: null,
      completion: ["a pasted copy of the prompt removed", "a single quote closed"], line: undefined })
  } finally {
    sent.cleanup()
  }
  const held = fakeTide(`echo "tide.draft.run  815c1c5433c0  p  held: the pane does not show the draft's text"`)
  try {
    const ran = await runDraft("815c1c5433c0", { by: "node:agent:1793203576790:qed8et", agent: true })
    assert.deepEqual(argv(held.log), ["drafts", "run", "815c1c5433c0", "--by", "node:agent:1793203576790:qed8et", "--agent"])
    assert.equal(ran.sent, false)
    assert.equal(ran.reason, "the pane does not show the draft's text")
    assert.deepEqual(ran.completion, [])
  } finally {
    held.cleanup()
  }
})
