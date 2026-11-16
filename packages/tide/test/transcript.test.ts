// jgwill/Miadi#1031: the verbatim reading of a pane's dialogue asks the runtime for it,
// and the client redacts the whole inputs and results as it redacts the text.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { transcript, resetTideBinCache } from "../src/client"

function fakeTide(answer: object): { log: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-transcript-"))
  const bin = join(dir, "tide")
  const log = join(dir, "argv")
  const fixture = join(dir, "answer.json")
  writeFileSync(fixture, JSON.stringify(answer))
  writeFileSync(bin, `#!/bin/sh\nprintf '%s\\n' "$@" > "${log}"\ncat "${fixture}"\n`)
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

const SECRET = "ghp_" + "a".repeat(36)

test("transcript asks for --verbatim only when asked, and redacts the inputs and results", async () => {
  const fake = fakeTide({
    target: "%7", pane_id: "%7", agent: null, transcript: "/t.jsonl", total: 1, error: null,
    entries: [{ role: "tools", kind: "tools", text: "", at: "", tools: [
      { name: "Bash", brief: "token", input: `{"command": "echo ${SECRET}"}`, result: `${SECRET}\n`, pending: false },
    ] }],
  })
  try {
    const plain = await transcript("7", 5)
    assert.deepEqual(readFileSync(fake.log, "utf8").split("\n").filter(Boolean),
      ["operator", "transcript", "%7", "--limit", "5", "--format", "json"])
    assert.ok(plain.entries[0].tools)

    const verbatim = await transcript("7", 0, { verbatim: true })
    assert.ok(readFileSync(fake.log, "utf8").split("\n").includes("--verbatim"))
    const tool = verbatim.entries[0].tools![0]
    assert.ok(!tool.input!.includes(SECRET), tool.input)
    assert.ok(!tool.result!.includes(SECRET), tool.result)
  } finally {
    fake.cleanup()
  }
})
