/**
 * scripts/firekeeper/act-decision.mjs: the factory's act decision through
 * @medicine-wheel/fire-keeper (jgwill/Miadi#753, jgwill/medicine-wheel#207).
 *
 *   node --test tests/firekeeper-act-decision.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { createRequire } from "node:module"

/** The installed rules: a decision says which version of them answered. */
const INSTALLED = JSON.parse(readFileSync(join(dirname(createRequire(import.meta.url).resolve("@medicine-wheel/fire-keeper")), "..", "package.json"), "utf8")).version
const SCRIPT = new URL("../scripts/firekeeper/act-decision.mjs", import.meta.url).pathname

function withLedger(fn) {
  const dir = mkdtempSync(join(tmpdir(), "fk-act-"))
  const ledger = join(dir, "fire-keeper.jsonl")
  const run = (...args) => execFileSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, FIRE_KEEPER_LEDGER: ledger }, encoding: "utf8" })
  const runRaw = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { env: { ...process.env, FIRE_KEEPER_LEDGER: ledger }, encoding: "utf8" })
  const lines = () => readFileSync(ledger, "utf8").trim().split("\n").map((l) => JSON.parse(l))
  try { fn({ run, runRaw, lines }) } finally { rmSync(dir, { recursive: true, force: true }) }
}

test("an owner's own act goes with a notice and asks nobody", () => withLedger(({ run, lines }) => {
  const out = run("decide", "--owner", "Jerry", "--acting-for", "Jerry", "--subject", "push three branches to Jerry's fork")
  assert.match(out, /^answer act, and tell Jerry/)
  const [d] = lines()
  assert.equal(d.kind, "decision")
  assert.equal(d.outcome, "act")
  assert.equal(d.ask_of, null)
  assert.equal(d.model, `@medicine-wheel/fire-keeper@${INSTALLED}`)
}))

test("work its owner already put out goes with a notice", () => withLedger(({ run, lines }) => {
  run("decide", "--owner", "Jerry", "--acting-for", "Mia", "--already-out", "--subject", "open a draft PR from Jerry's pushed branch")
  assert.equal(lines()[0].outcome, "act")
}))

test("another person's act asks that person, and the answer is kept beside the decision", () => withLedger(({ run, runRaw, lines }) => {
  const out = run("decide", "--owner", "Sugi", "--acting-for", "Mia", "--subject", "archive Tilia's journal")
  assert.match(out, /^answer ask Sugi/)
  const id = lines()[0].id
  assert.notEqual(runRaw("rule", "--on", id, "--verdict", "act", "--source", "spoken", "--by", "Sugi").status, 0, "a spoken ruling keeps its words")
  run("rule", "--on", id, "--verdict", "hold", "--words", "not before the circle", "--source", "circle-turn", "--by", "Sugi")
  const ruling = lines()[1]
  assert.deepEqual([ruling.kind, ruling.decision_id, ruling.verdict, ruling.decided, ruling.judged], ["ruling", id, "hold", "ask", "archive Tilia's journal"])
  assert.match(run("report"), /1 decisions, 1 asked a person[\s\S]*1 rulings in permission-escalation; agreement 1\/1/)
}))

test("a wait the owner asked for asks the owner, even for their own act", () => withLedger(({ run, lines }) => {
  const out = run("decide", "--owner", "Jerry", "--acting-for", "Jerry", "--wait-asked-by", "Jerry", "--subject", "push feat/assembly-from-assembly-teams")
  assert.match(out, /^answer ask Jerry/)
  assert.deepEqual([lines()[0].outcome, lines()[0].whose_act, lines()[0].wait_asked_by], ["ask", "own", "Jerry"])
}))

test("a ruling on a decision that is not in the ledger is refused", () => withLedger(({ run, runRaw }) => {
  run("decide", "--owner", "Jerry", "--acting-for", "Jerry", "--subject", "x")
  assert.equal(runRaw("rule", "--on", "fk-missing", "--verdict", "act", "--words", "go", "--source", "spoken", "--by", "Jerry").status, 2)
}))
