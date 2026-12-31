/**
 * The readings below keep the three shapes Miette's filed readings have had since 2026-10-25, and the
 * screens are captures of Claude Code 2.1.358's plan dialog, taken from a throwaway session.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { actText, agentDoing, boxHolds, readActs, carryDraft, changeText, composeAnswer, parsePlanDialog, planTitle, readReading, askAbout, roomTitle, withoutTitle } from "../src/reading"

const HEADINGS = `# 🌸 Miette's insight: one page for each mission

**Recommendation: revise, with two changes (V1 and V2, at the end). The direction answers what William asked.**

## Risks the plan does not name

### W1. A press acts on a real mission

Not a change.

## The two changes

### V1. The preview, in A3 and A5

Every preview runs on the second connector.

### V2. The decision, in C2

Show what is already done.

**Reason**: V1 keeps a trial from acting on real work.

🌸: William can try the page.
`
const BULLETS = `# Miette's insight
## Recommendation

**revise.** Code \`V\` marks a change asked of the planning agent.

- **V1.** In 0.1.5, \`poll\` stops before reading any channel. Keep the guard for other error
  bodies.
- V2. Add a test.

Reason: both serve the reporter.
`
const NUMBERS = `# Miette on the plan
## Recommendation

\`revise\`, with two changes:

1. **A3:** raise the bound to 0.1.12. Keep the others.
2. Add one line for the author.

Reason: they serve the reporter.
`

test("a reading with headings gives its changes, and its risks are not among them", () => {
  const r = readReading(HEADINGS)
  assert.equal(r.recommendation, "revise")
  assert.deepEqual(r.changes.map((c) => [c.code, c.title]), [["V1", "The preview, in A3 and A5"], ["V2", "The decision, in C2"]])
  assert.equal(r.changes[1].body, "Show what is already done.")
  assert.match(r.reason ?? "", /^With two changes/)
})

test("a second reading that takes one change back", () => {
  const r = readReading("# x\n\n**Recommendation: revise, with the changes V2 and V3 at the end. V1 is withdrawn.**\n\n## Risks the plan does not name\n\n### W1. Withdrawn\n\nx\n\n## The changes\n\n### V1. Withdrawn\n\nSee W1.\n\n### V2. The decision\n\nShow it.\n\n### V3. An earlier visit\n\nSoon.\n")
  assert.deepEqual(r.changes.map((c) => c.code), ["V2", "V3"])
  assert.deepEqual(r.withdrawn, ["V1"])
})

test("one plan has one name: its title, what the reading is about, or its first words", () => {
  assert.equal(roomTitle("# 🧠 The mission room\n\nx", "# Miette's insight: other\n", "id"), "The mission room")
  assert.equal(roomTitle("1. Create `hello.txt`.", "# Miette's insight: a file that says hello\n", "id"), "A file that says hello")
  assert.equal(roomTitle("<!-- asked by\nhand -->\n1. Create `hello.txt` in the folder.\n2. Verify.", null, "id"), "Create hello.txt in the folder.")
  assert.equal(roomTitle(null, "# 🌸 Miette's insight: the follow-up prompt\n", "id"), "The follow-up prompt")
  assert.equal(roomTitle(null, "# Miette on the follow-up\n", "id"), "The follow-up")
  assert.equal(roomTitle(null, null, "id"), "id")
})

test("asking about a change keeps what was already typed to her", () => {
  const v2 = { code: "V2", title: "The decision", body: "" }, v3 = { code: "V3", title: "A visit (soon)", body: "" }
  assert.equal(askAbout("", v2), "About V2 (The decision): ")
  assert.equal(askAbout("About V2 (The decision): ", v3), "About V3 (A visit (soon)): ")
  assert.equal(askAbout("About V2 (The decision): why?", v3), "About V2 (The decision): why?\nAbout V3 (A visit (soon)): ")
  assert.equal(askAbout("About V2 (The decision): why?", v2), "About V2 (The decision): why?")
})

test("a note is never dropped: it stays with a change that reads otherwise, and joins the words when the change is gone", () => {
  const change = (code: string, title: string) => ({ code, title, body: "" })
  const draft = { plan: "p", reading: "r1", choices: { V1: "take" as const }, notes: { V1: "soon", V2: "why now" }, of: { V1: "a\n", V2: "b\n" }, words: "Keep it short." }
  const next = carryDraft(draft, { plan: "p", reading: "r2", changes: [change("V2", "B")] })
  assert.deepEqual(next.draft.notes, { V2: "why now" })
  assert.equal(next.draft.words, "Keep it short.\nOn V1: soon.")
  assert.deepEqual([next.moved, next.reopened], [["V1"], ["V1", "V2"]])
})

test("a page that shows the title does not show it twice", () => {
  assert.equal(withoutTitle("\n# 🧠 A title\n\nBody"), "\nBody")
  assert.equal(withoutTitle("1. One\n# later"), "1. One\n# later")
})

test("a reading with bullets keeps the lines that wrapped and stops at the reason", () => {
  const r = readReading(BULLETS)
  assert.equal(r.recommendation, "revise")
  assert.deepEqual(r.changes.map((c) => c.code), ["V1", "V2"])
  assert.match(r.changes[0].body, /other error\nbodies\.$/)
  assert.equal(r.changes[1].body, "Add a test.")
})

test("a reading with numbers", () => {
  const r = readReading(NUMBERS)
  assert.equal(r.recommendation, "revise")
  assert.deepEqual(r.changes.map((c) => c.code), ["1", "2"])
})

test("an accept with no change asked", () => {
  const r = readReading("# x\n## Recommendation: accept. All seven changes are applied.\n\n## Notes\n- **N1.** later\n")
  assert.equal(r.recommendation, "accept")
  assert.deepEqual(r.changes, [])
  assert.equal(r.reason, "All seven changes are applied.")
})

test("a reading that recommends nothing says nothing", () => {
  assert.equal(readReading("# x\n\nwords").recommendation, null)
  assert.equal(planTitle("# 🧠 The mission room: one place"), "The mission room: one place")
})

const FOOT = "   ctrl+g to edit in Editor.sh · ~/.claude/plans/snuggly-summit-of-e1989969.md · esc to cancel"
const OPEN = ["   Would you like to proceed?", "", "   ❯ 1. Yes, and switch to BYPASS PERMISSIONS (no further prompts) for this session", "     2. Yes, manually approve edits", "     3. Tell Claude what to change", "        shift+tab to approve with this feedback", "", FOOT].join("\n")
const TYPED = ["   Would you like to proceed?", "", "     1. Yes, and use auto mode", "     2. Yes, manually approve edits", "   ❯ 3. V1. The file is named bye.txt, not hello.txt, and this sentence wraps over more than", "        one line of the pane.", "        shift+tab to approve with this feedback", "", FOOT].join("\n")

test("the dialog's choices, and which one lets the agent act without asking", () => {
  const d = parsePlanDialog(OPEN)
  assert.deepEqual(d?.options.map((o) => [o.n, o.kind, o.selected]), [[1, "approve_all", true], [2, "approve_each", false], [3, "change", false]])
  assert.equal(d?.typed, null)
  assert.equal(d?.plan_file, "~/.claude/plans/snuggly-summit-of-e1989969.md")
})

test("words already in the box are read whole and never taken for a choice", () => {
  const d = parsePlanDialog(TYPED)
  assert.equal(d?.options[2].kind, "change")
  assert.equal(d?.typed, "V1. The file is named bye.txt, not hello.txt, and this sentence wraps over more than one line of the pane.")
  assert.ok(boxHolds(d?.typed ?? null, "V1. The file is named bye.txt, not hello.txt, and this sentence wraps over more than one line of the pane."))
  assert.equal(boxHolds(d?.typed ?? null, "Something else"), false)
})

test("a screen with no dialog, and one that only quotes the question", () => {
  assert.equal(parsePlanDialog("$ ls\n"), null)
  assert.equal(parsePlanDialog("the agent wrote: Would you like to proceed?\n\nand went on"), null)
})

test("the answer names what is taken, left out, noted and undecided", () => {
  const reading = { changes: ["V1", "V2", "V3"].map((code) => ({ code, title: code, body: "" })), path: "/p/miette_perspective.md" }
  assert.equal(
    composeAnswer({ changes: [{ code: "V1", choice: "take", note: "" }, { code: "V2", choice: "leave", note: "not now" }], words: "Show me\nthe page first" }, reading),
    "Revise the plan with V1 from Miette's reading, /p/miette_perspective.md. Leave out V2. On V2: not now. I have not decided V3: say what you would do with it. Show me the page first.",
  )
  assert.equal(composeAnswer({ changes: [], words: "just this" }, reading), "just this.")
  assert.equal(composeAnswer({ changes: [], words: "  " }, reading), "")
})

test("a key typed in a note never reaches the terminal, and the text shown is the text sent", () => {
  assert.equal(composeAnswer({ changes: [], words: "go\u001b[A on\r\nnow\t!" }, { changes: [], path: "" }), "go[A on now !")
})

test("a second reading keeps a choice only where the change reads the same", () => {
  const change = (code: string, body: string) => ({ code, title: `title ${code}`, body })
  const first = [change("V1", "a"), change("V2", "b"), change("V3", "c")]
  const draft = { plan: "plan-1.md", reading: "insight-1.md", choices: { V1: "take" as const, V2: "take" as const, V3: "leave" as const }, notes: { V3: "later" }, of: Object.fromEntries(first.map((c) => [c.code, changeText(c)])), words: "short" }
  // V1 is withdrawn, V2 says something else, V3 stands.
  const next = carryDraft(draft, { plan: "plan-1.md", reading: "insight-2.md", changes: [change("V2", "B"), change("V3", "c")] })
  assert.deepEqual(next.reopened, ["V1", "V2"])
  assert.deepEqual(next.draft.choices, { V3: "leave" })
  assert.deepEqual(next.draft.notes, { V3: "later" })
  assert.equal(next.draft.words, "short")
  // Another plan opens every choice again, and keeps what was written.
  const other = carryDraft(draft, { plan: "plan-2.md", reading: "insight-1.md", changes: first })
  assert.deepEqual([other.draft.choices, other.draft.notes, other.draft.words, other.reopened, other.another_plan], [{}, { V3: "later" }, "short", ["V1", "V2", "V3"], true])
  assert.equal(carryDraft(draft, { plan: "plan-1.md", reading: "insight-1.md", changes: first }).draft, draft)
})

test("an act she offers is not a change she asks for", () => {
  const r = readReading(`# Miette's insight: a note

**Recommendation: revise.** One change.

## The changes

### V1. Name the file

It has none.

## What I can do

### M1. Ask the planning session what C4 costs

I send the question and bring its answer here.

### X9. Not an act

No.
`)
  assert.deepEqual(r.changes.map((c) => c.code), ["V1"])
  assert.deepEqual(r.acts.map((a) => [a.code, a.title, a.body]), [["M1", "Ask the planning session what C4 costs", "I send the question and bring its answer here."]])
  assert.equal(actText(r.acts[0], " today,\n please "), "M1. Ask the planning session what C4 costs. today, please.")
  assert.deepEqual(readReading("Recommendation: accept.").acts, [])
})

test("the ledger of acts keeps the last thing she said of each, and a torn line is left out", () => {
  const ask = { v: 1, id: "a", at: "1", by: null, plan: "p", reading: "r", act: "offered", code: "M1", title: "t", text: "M1. t.", changes: [], words: "" }
  const acts = readActs([JSON.stringify(ask), JSON.stringify({ ...ask, id: "b" }), "{torn", JSON.stringify({ v: 1, of: "a", at: "2", state: "taken", report: "" }), JSON.stringify({ v: 1, of: "a", at: "3", state: "done", report: "It costs a day." }), JSON.stringify({ v: 1, of: "nobody", at: "3", state: "done", report: "" })].join("\n"))
  assert.deepEqual(acts.map((a) => [a.id, a.state, a.report, a.reported_at]), [["a", "done", "It costs a day.", "3"], ["b", "asked", "", null]])
})

test("an agent that asks something is not said to work", () => {
  assert.equal(agentDoing("Do you want to make this edit to a.sh?\n ❯ 1. Yes\n   2. No\n"), "asks")
  assert.equal(agentDoing("· Marinating… (2m 21s · ↓ 15.4k tokens)\n\n❯ \n"), "works")
  assert.equal(agentDoing("❯ \n  ⏵⏵ auto mode on · 1 shell · esc to interrupt\n"), "works")
  assert.equal(agentDoing("● Done.\n\n❯ \n  ? for shortcuts\n"), null)
  assert.equal(agentDoing("1. a list in its words\n2. of two\n"), null)
})
