// Pane captures reach the cockpit with credentials redacted (jgwill/Miadi#745).
//
// herdr panes are read here, never through ironsilk, so the client is their only
// redaction. tmux peek and transcript come from ironsilk, which redacts from
// 0.9.41; the client redacts them again for an older ironsilk on the host.
// The token is split so this file never holds a whole credential.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { peek, transcript, resetTideBinCache } from "../src/client"
import type { HerdrCommandRunner } from "../src/herdr"

const MWT = "mwt_Qn5pB2ctOgl0-xY_" + "abcdefghijklmnopqrstuvwxyz0"

/** A fake `tide` at TIDE_BIN that prints `json`. */
async function withFakeTide<T>(json: unknown, run: () => Promise<T>): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), "miadi-tide-redact-"))
  const bin = join(dir, "tide")
  writeFileSync(join(dir, "out.json"), JSON.stringify(json))
  writeFileSync(bin, `#!/bin/sh\ncat "${join(dir, "out.json")}"\n`)
  chmodSync(bin, 0o755)
  const prev = process.env.TIDE_BIN
  process.env.TIDE_BIN = bin
  resetTideBinCache()
  try {
    return await run()
  } finally {
    if (prev === undefined) delete process.env.TIDE_BIN
    else process.env.TIDE_BIN = prev
    resetTideBinCache()
    rmSync(dir, { recursive: true, force: true })
  }
}

test("a herdr peek is redacted in text and lines", async () => {
  const runner: HerdrCommandRunner = async () => ({ stdout: `$ echo ${MWT}\n${MWT}`, stderr: "" })
  const result = await peek("w1:p2", 25, { multiplexer: "herdr", runner })
  assert.equal(result.text, "$ echo mwt_Qn***\nmwt_Qn***")
  assert.deepEqual(result.lines, ["$ echo mwt_Qn***", "mwt_Qn***"])
})

test("a tmux peek from an ironsilk that did not redact is redacted", async () => {
  const result = await withFakeTide({ target: "%7", resolved: {}, content: `export MIADI_TOKEN=${MWT}` }, () => peek("7"))
  assert.equal(result.content, "export MIADI_TOKEN=mwt_Qn***")
})

test("transcript entries are redacted in text and tool briefs", async () => {
  const raw = {
    target: "%7", pane_id: "%7", agent: null, transcript: null, total: 1, error: null,
    entries: [{ role: "tools", kind: "tools", text: `use ${MWT}`, at: "", tools: [{ name: "Bash", brief: `curl -H 'Authorization: Bearer ${MWT}'` }] }],
  }
  const result = await withFakeTide(raw, () => transcript("7"))
  assert.equal(result.entries[0].text, "use mwt_Qn***")
  assert.equal(result.entries[0].tools?.[0].brief, "curl -H 'Authorization: Bearer mwt_Qn***'")
})

test("a transcript with no entries passes through", async () => {
  const raw = { target: "%7", pane_id: null, agent: null, transcript: null, total: 0, entries: [], error: "no tmux pane %7" }
  assert.deepEqual(await withFakeTide(raw, () => transcript("7")), raw)
})
