/**
 * scripts/tide/draft-implication.mjs (jgwill/Miadi#1023): what the advance gate is asked about a
 * reader's question, and how its answer is read. No call is made here.
 *
 *   node --test tests/tide-draft-implication-script.test.mjs
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { PERSON_WORDS, gateQuestion, readGateOutput } from "../scripts/tide/draft-implication.mjs"

const request = { id: "0123456789abcdef", draft: "67b359483b7d", asked_by: { id: "node:human:2:reader", name: "A reader" }, asked_at: "2026-11-15T07:00:00.000Z", version: 5, state: "asked" }
const draft = { id: "67b359483b7d", state: "ready", team: "T8", target_session: "t8-loomino-cockpit-2611130417", version: 5, labels: { addresses: ["miadi-chronicle://568"], capabilities: ["a", "b"], paths: ["/a/src/Miadi/packages/episode-ui"] }, text: "never asked about" }

test("the gate is asked about the act, with the person's own words and facts that name the owners", () => {
  const q = gateQuestion(request, draft, [{ state: "declined" }])
  assert.match(q.action, /read the unsent draft 67b359483b7d/)
  assert.match(q.action, /t8-loomino-cockpit-2611130417 on team T8/)
  assert.match(q.action, /The draft's own words are not sent/)
  assert.equal(q.request, PERSON_WORDS)
  assert.match(q.facts, /^Owners: the draft, the host and the store are Guillaume's\./) // J1: the triggers read owners from the facts
  assert.match(q.facts, /1 address, 2 capabilities and 0 packages/)
  assert.match(q.facts, /Earlier questions of this reader on this draft: declined\./)
  assert.equal(q.repository, "none")
  const said = JSON.stringify(q)
  assert.equal(said.includes("never asked about"), false) // a draft's words are never in the question
  assert.equal(said.includes("/a/src/Miadi"), false)
  assert.match(gateQuestion(request, undefined).facts, /not listed by tide.*first question/)
})

test("the band and the decision id are read from what the gate prints", () => {
  const printed = "advance=hold_for_person 0.31 (order look_first,advance,hold_for_person) · band hold_for_person\ntriggers deletes 0.05 · outside_audience 0.71\njev-1.14.0 · 1012 tokens · ag-20261115073000123 · rule with --ruling <choice> --on ag-20261115073000123 --by <who>\n"
  assert.deepEqual(readGateOutput(printed), { band: "hold_for_person", decision_id: "ag-20261115073000123" })
  assert.deepEqual(readGateOutput("advance=advance 0.80 (order advance,hold_for_person,look_first) · band advance\n"), { band: "advance", decision_id: null })
  assert.deepEqual(readGateOutput("dry: 900 tokens estimated, nothing sent"), { band: null, decision_id: null })
})
