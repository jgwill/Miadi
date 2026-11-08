// Second pass on the annotate adapter (Mia's marks, Episode 339): the pane
// identity a vessel remembers, and the author every new mark carries. Pure
// functions only; the process-level behaviour is in annotate-deliver.test.ts.
//
// Run:  cd packages/tide && npm test

import { test } from "node:test"
import assert from "node:assert/strict"

import {
  parsePaneIdentity,
  parseAgentFromLog,
  samePaneLife,
  samePanePlace,
  stampAuthor,
  recordIds,
  isMarkAuthor,
  TMUX_IDENTITY_FORMAT,
} from "../src/annotate"

const TAB = String.fromCharCode(9)
const BEL = String.fromCharCode(7)

test("parsePaneIdentity: the display-message line, tab-separated, pane id first", () => {
  assert.equal(TMUX_IDENTITY_FORMAT.split(TAB).length, 5)
  assert.deepEqual(parsePaneIdentity(["%64", "gaia-11-plannotator-tmux-review", "0", "0", "972543"].join(TAB) + "\n"), {
    pane_id: "%64", session_name: "gaia-11-plannotator-tmux-review", window_index: "0", pane_index: "0", pane_pid: "972543",
  })
  assert.equal(parsePaneIdentity("can't find pane: %999"), null)
  assert.equal(parsePaneIdentity(["64", "s", "0", "0", "1"].join(TAB)), null)
})

test("parseAgentFromLog: the script's ok-lines name the agent, host and cwd; absent lines give nulls", () => {
  const log = [" ok target x:0.0 (%64), pane_pid 972543", " ok agent 973725 (claude)", " ok transcript host claude, cwd /a/src/gaia/linux_migration"]
  assert.deepEqual(parseAgentFromLog(log), { agent_pid: "973725", host: "claude", cwd: "/a/src/gaia/linux_migration" })
  assert.deepEqual(parseAgentFromLog([" ok annotating /v/reply.md (agent resolution skipped)"]), { agent_pid: null, host: null, cwd: null })
})

test("samePaneLife: the same id and process; an id alone proves nothing, since a restart gives ids out again", () => {
  assert.equal(samePaneLife({ pane_id: "%64", pane_pid: "9" }, { pane_id: "%64", pane_pid: "9" }), true)
  assert.equal(samePaneLife({ pane_id: "%64", pane_pid: "9" }, { pane_id: "%64", pane_pid: "10" }), false)
  assert.equal(samePaneLife({ pane_id: "%64", pane_pid: "9" }, { pane_id: "%110", pane_pid: "9" }), false)
  assert.equal(samePaneLife({ pane_id: "%64", pane_pid: "" }, { pane_id: "%64", pane_pid: "" }), false)
})

test("samePanePlace: session, window and pane index, all three", () => {
  const place = { session_name: "t8", window_index: "0", pane_index: "0" }
  assert.equal(samePanePlace(place, { ...place }), true)
  assert.equal(samePanePlace(place, { ...place, session_name: "t9" }), false)
  assert.equal(samePanePlace(place, { ...place, window_index: "1" }), false)
  assert.equal(samePanePlace(place, { ...place, pane_index: "1" }), false)
  assert.equal(samePanePlace({ ...place, session_name: "" }, { ...place, session_name: "" }), false)
})

test("stampAuthor: only the named ids, only when unattributed", () => {
  const rec = {
    annotations: [
      { id: "a", author: null },
      { id: "b", author: null },
      { id: "c", author: "someone@else", author_name: "Someone" },
    ],
  }
  const n = stampAuthor(rec, new Set(["b", "c"]), { id: "mia@ilex", name: "Mia" })
  assert.equal(n, 1)
  assert.equal(rec.annotations[0].author, null)
  assert.equal(rec.annotations[1].author, "mia@ilex")
  assert.equal((rec.annotations[1] as { author_name?: string }).author_name, "Mia")
  assert.equal(rec.annotations[2].author, "someone@else")
  assert.deepEqual([...recordIds(rec)].sort(), ["a", "b", "c"])
})

test("stampAuthor: an attribution records how the author was known and whose request carried it", () => {
  type Rec = { id: string; author: string | null; author_basis?: string; author_by?: string | null; author_by_name?: string | null }
  const rec: { annotations: Rec[] } = { annotations: [{ id: "a", author: null }, { id: "b", author: null }, { id: "c", author: null }] }
  const william = { id: "p1", name: "William" }
  stampAuthor(rec, new Set(["a"]), { id: "ava", name: "Ava" }, { basis: "typed", by: william })
  stampAuthor(rec, new Set(["b"]), { id: "x", name: "X" }, { basis: "typed", by: null })
  stampAuthor(rec, new Set(["c"]), { id: "mia", name: "Mia" })
  assert.deepEqual(
    [rec.annotations[0].author_basis, rec.annotations[0].author_by, rec.annotations[0].author_by_name],
    ["typed", "p1", "William"],
  )
  assert.deepEqual([rec.annotations[1].author_basis, rec.annotations[1].author_by], ["typed", null])
  assert.equal("author_basis" in rec.annotations[2], false, "no attribution given, none written")
})

test("isMarkAuthor: a stable id and a readable name; nothing else passes", () => {
  assert.equal(isMarkAuthor({ id: "mia@ilex", name: "Mia" }), true)
  assert.equal(isMarkAuthor({ id: "william", name: "William G." }), true)
  assert.equal(isMarkAuthor({ id: "", name: "x" }), false)
  assert.equal(isMarkAuthor({ id: "has space", name: "x" }), false)
  assert.equal(isMarkAuthor({ id: "ok", name: "" }), false)
  assert.equal(isMarkAuthor({ id: "ok", name: `bad${BEL}name` }), false)
  assert.equal(isMarkAuthor("mia"), false)
  assert.equal(isMarkAuthor(null), false)
})
