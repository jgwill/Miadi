/**
 * Pressing a person's answer in an agent's plan dialog (jgwill/Miadi#1512, A2 and A5).
 *
 * The screen here is scripted: it moves, takes words and closes as Claude Code 2.1.358 does. What is held:
 * one Enter on success, and no key that sends anything on a refusal.
 *
 *   node --experimental-transform-types --test tests/plan-answer.test.mjs
 */
import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/wheel": "wheel-people.mjs", "@miadi/voice": "voice-ledger.mjs" } })

let S
let R
before(async () => {
  S = await importRoute("lib/plan-room-server.ts")
  R = await importRoute("lib/plan-room.ts")
})

/** A dialog that behaves: `stuck` never moves, `deaf` drops the words, `late` stays open after Enter. */
function dialog({ typed = "", stuck = false, deaf = false, late = false, first = "Yes, and use auto mode" } = {}) {
  const at = { n: 1, words: typed, open: true, enters: 0, keys: [] }
  const row = (n, text) => `   ${at.n === n ? "❯" : " "} ${n}. ${text}`
  return {
    at,
    deps: {
      screen: async () => at.open ? ["   Would you like to proceed?", "", row(1, first), row(2, "Yes, manually approve edits"), row(3, at.words || "Tell Claude what to change"), "        shift+tab to approve with this feedback", "", "   ctrl+g to edit in Editor.sh · ~/.claude/plans/a-plan.md · esc to cancel"].join("\n") : "● Updated plan\n",
      key: async (_pane, key) => {
        at.keys.push(key)
        if (key === "Enter") { at.enters += 1; if (!late) at.open = false }
        else if (!stuck) at.n += key === "Down" ? 1 : -1
      },
      type: async (_pane, text) => { if (!deaf) at.words = text },
      wait: async () => {},
    },
  }
}
const shown = async (d) => S.dialogFingerprint(R.parsePlanDialog(await d.deps.screen()), "plan-1.md")
const ask = (d, expect, over = {}) => S.answerDialog({ pane: "%1", plan: "plan-1.md", expect, option: 3, text: "Revise with V1.", ...over }, d.deps)
const refusal = (code) => (e) => e instanceof S.AnswerRefused && e.code === code

test("words go to the third choice and Enter is pressed once", async () => {
  const d = dialog()
  assert.deepEqual(await ask(d, await shown(d)), { kind: "change", closed: true })
  assert.deepEqual(d.at.keys, ["Down", "Down", "Enter"])
  assert.equal(d.at.words, "Revise with V1.")
})

test("an approval takes no words, and says which kind it was", async () => {
  const d = dialog()
  assert.deepEqual(await ask(d, await shown(d), { option: 2, text: null }), { kind: "approve_each", closed: true })
  assert.deepEqual(d.at.keys, ["Down", "Enter"])
  const all = dialog()
  assert.equal((await ask(all, await shown(all), { option: 1, text: null })).kind, "approve_all")
})

test("a dialog that stays open after Enter is reported, and Enter is not pressed again", async () => {
  const d = dialog({ late: true })
  assert.equal((await ask(d, await shown(d))).closed, false)
  assert.equal(d.at.enters, 1)
})

test("an answer left in the box by a send that stopped is sent, and not typed twice", async () => {
  const d = dialog({ typed: "Revise with V1.", deaf: true })
  assert.equal((await ask(d, await shown(d))).closed, true)
  assert.equal(d.at.words, "Revise with V1.")
  assert.equal(d.at.enters, 1)
})

test("every refusal leaves Enter unpressed", async () => {
  const cases = [
    ["no_dialog", dialog(), (d) => { d.at.open = false }, {}],
    ["changed", dialog(), null, { plan: "plan-2.md" }],
    ["typed", dialog({ typed: "half a sentence" }), null, {}],
    ["no_choice", dialog(), null, { option: 7 }],
    ["words", dialog(), null, { text: null }],
    ["words", dialog(), null, { option: 1 }],
    ["not_moved", dialog({ stuck: true }), null, {}],
    ["not_shown", dialog({ deaf: true }), null, {}],
  ]
  for (const [code, d, then, over] of cases) {
    const expect = await shown(d)
    then?.(d)
    await assert.rejects(ask(d, expect, over), refusal(code), code)
    assert.equal(d.at.enters, 0, code)
  }
})

test("another set of choices is another dialog: a bypass offered since is never pressed by position", async () => {
  const before = await shown(dialog())
  const d = dialog({ first: "Yes, and switch to BYPASS PERMISSIONS (no further prompts) for this session" })
  await assert.rejects(ask(d, before, { option: 1, text: null }), refusal("changed"))
  assert.deepEqual(d.at.keys, [])
})

test("the text is written again from the choices, for the reading the person saw", () => {
  const reading = { file: "insight-2.md", path: "/s/insight-2.md", changes: [{ code: "V1", title: "t", body: "" }, { code: "V2", title: "u", body: "" }] }
  const changes = [{ code: "V1", choice: "take", note: "" }]
  const text = R.composeAnswer({ changes, words: "short" }, reading)
  const input = { expect: "x", option: 3, reading: "insight-2.md", changes, words: "short", text }
  assert.equal(S.settleText(input, reading), text)
  assert.match(text, /insight-2\.md.*I have not decided V2/)
  assert.throws(() => S.settleText({ ...input, reading: "insight-1.md" }, reading), refusal("changed"))
  assert.throws(() => S.settleText({ ...input, text: text + " And delete it." }, reading), refusal("changed"))
  assert.throws(() => S.settleText({ ...input, changes: [], words: "", text: "" }, reading), refusal("words"))
  assert.throws(() => S.settleText({ ...input, reading: "insight-1.md", text: null }, reading), refusal("changed"), "an approval answers one reading too")
  assert.equal(S.settleText({ ...input, text: null }, reading), null)
})
