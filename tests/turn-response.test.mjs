/**
 * Unit tests for lib/turn-response.ts: a person's answer to one turn of a
 * talking circle (Episode 553). Same pattern as ceremony-view.test.mjs:
 * compile the one dependency-free file with the repo's tsc, import the ESM.
 *
 *   node tests/turn-response.test.mjs
 */

import { execSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..")
const outDir = mkdtempSync(join(tmpdir(), "miadi-turn-response-test-"))

execSync(`npx tsc lib/turn-response.ts --outDir ${outDir} --module es2022 --target es2022 --moduleResolution bundler --skipLibCheck`, {
  cwd: repoRoot,
  stdio: "inherit",
})
writeFileSync(join(outDir, "package.json"), JSON.stringify({ type: "module" }))
const { RESPONSE_PRODUCER, isStance, isKind, responseOf, responseProse, noteOf, splitResponses, REACTIONS, REACTION_KEYS, isReactionKey, reactionOf, reactionMethod, reactionProse, foldReactions, holdsReaction } = await import(
  pathToFileURL(join(outDir, "turn-response.js")).href
)

let passed = 0
const test = (name, fn) => {
  fn()
  passed++
  console.log(`ok - ${name}`)
}

const turn = (id, t, speaker, extra = {}) => ({ id, timestamp: `2026-10-17T10:00:0${t}Z`, speaker, prose: `turn ${id}`, origin: { producer: "miadi:talking-circle", source_ref: "c1" }, ...extra })
const answer = (id, t, to, stance, prose) => ({ id, timestamp: `2026-10-17T10:00:0${t}Z`, speaker: "node:g", prose, origin: { producer: RESPONSE_PRODUCER, source_ref: to, method: stance } })

test("isStance accepts the two stances only", () => {
  assert.equal(isStance("makes-sense"), true)
  assert.equal(isStance("does-not-make-sense"), true)
  assert.equal(isStance("maybe"), false)
  assert.equal(isStance(undefined), false)
})

test("responseProse reads as a turn of its own", () => {
  assert.equal(responseProse("makes-sense", "Mia", undefined), "On Mia's turn: makes sense.")
  assert.equal(responseProse("does-not-make-sense", "Ava", "  The rename was mine. "), "On Ava's turn: does not make sense. The rename was mine.")
  assert.equal(responseProse("makes-sense", undefined, ""), "On that turn: makes sense.")
})

test("noteOf takes the note back out of the prose", () => {
  assert.equal(noteOf("On Mia's turn: does not make sense. The rename was mine."), "The rename was mine.")
  assert.equal(noteOf("On Mia's turn: makes sense."), undefined)
  assert.equal(noteOf("On that turn: makes sense. Keep this.\nAnd this."), "Keep this.\nAnd this.")
})

test("noteOf keeps a note that repeats the head's words", () => {
  assert.equal(noteOf("On Mia's turn: makes sense. On Ava's turn: makes sense. keep"), "On Ava's turn: makes sense. keep")
})

test("responseOf reads an answer and ignores an ordinary turn", () => {
  const a = answer("a1", 3, "t1", "does-not-make-sense", "On Mia's turn: does not make sense. Wrong account.")
  assert.deepEqual(responseOf(a), { id: "a1", turn_id: "t1", stance: "does-not-make-sense", note: "Wrong account.", speaker: "node:g", timestamp: a.timestamp })
  assert.equal(responseOf(turn("t1", 1, "node:mia")), null)
  assert.equal(responseOf({ ...a, origin: { ...a.origin, method: "maybe" } }), null)
  assert.equal(responseOf({ ...a, origin: { producer: RESPONSE_PRODUCER } }), null)
})

test("splitResponses puts answers under their turn, in order", () => {
  const beats = [
    answer("a2", 5, "t2", "makes-sense", "On Ava's turn: makes sense."),
    turn("t2", 2, "node:ava"),
    turn("t1", 1, "node:mia"),
    answer("a1", 4, "t1", "does-not-make-sense", "On Mia's turn: does not make sense. No."),
    answer("a3", 6, "t1", "makes-sense", "On Mia's turn: makes sense. Now it does."),
  ]
  const { turns, responses } = splitResponses(beats)
  assert.deepEqual(turns.map((t) => t.id), ["t1", "t2"])
  assert.deepEqual(responses.t1.map((r) => [r.id, r.stance]), [["a1", "does-not-make-sense"], ["a3", "makes-sense"]])
  assert.deepEqual(responses.t2.map((r) => r.id), ["a2"])
})

test("an answer whose turn is not in the ceremony stays a turn", () => {
  const { turns, responses } = splitResponses([turn("t1", 1, "node:mia"), answer("a9", 2, "elsewhere", "makes-sense", "On Mia's turn: makes sense.")])
  assert.deepEqual(turns.map((t) => t.id), ["t1", "a9"])
  assert.deepEqual(responses, {})
})

test("an answer to an answer stays a turn, so it is not lost", () => {
  const { turns, responses } = splitResponses([
    turn("t1", 1, "node:mia"),
    answer("a1", 2, "t1", "makes-sense", "On Mia's turn: makes sense."),
    answer("a2", 3, "a1", "does-not-make-sense", "On Guillaume's turn: does not make sense."),
  ])
  assert.deepEqual(turns.map((t) => t.id), ["t1", "a2"])
  assert.deepEqual(responses.t1.map((r) => r.id), ["a1"])
})

test("a reply is a kind of answer, not a judgment", () => {
  assert.equal(isStance("reply"), false)
  assert.equal(isKind("reply"), true)
  assert.equal(isKind("makes-sense"), true)
  assert.equal(responseProse("reply", "Mia", "Mino's seat did the inventory."), "Reply on Mia's turn: Mino's seat did the inventory.")
  assert.equal(noteOf("Reply on Mia's turn: Mino's seat did the inventory."), "Mino's seat did the inventory.")
  const r = responseOf(answer("r1", 7, "t1", "reply", "Reply on Mia's turn: Because the rule says so."))
  assert.deepEqual([r.stance, r.note], ["reply", "Because the rule says so."])
  const { responses } = splitResponses([turn("t1", 1, "node:mia"), answer("a1", 2, "t1", "makes-sense", "On Mia's turn: makes sense. Why?"), answer("r1", 3, "t1", "reply", "Reply on Mia's turn: Because.")])
  assert.deepEqual(responses.t1.map((x) => x.stance), ["makes-sense", "reply"])
})

const react = (id, t, to, reaction, on, speaker = "node:g") => ({ id, timestamp: `2026-10-17T10:00:0${t}Z`, speaker, prose: "x", origin: { producer: RESPONSE_PRODUCER, source_ref: to, method: reactionMethod(reaction, on) } })

test("the four reactions are one per direction, each named from its teachings", () => {
  assert.deepEqual(REACTIONS.map((r) => r.direction), ["east", "south", "west", "north"])
  assert.deepEqual(REACTION_KEYS, ["light", "growth", "reflection", "gratitude"])
  assert.equal(isReactionKey("gratitude"), true)
  assert.equal(isReactionKey("makes-sense"), false)
})

test("reactionOf reads a reaction and nothing else", () => {
  const r = react("x1", 2, "t1", "gratitude", true)
  assert.deepEqual(reactionOf(r), { id: "x1", turn_id: "t1", reaction: "gratitude", on: true, speaker: "node:g", timestamp: r.timestamp })
  assert.equal(reactionOf(react("x2", 3, "t1", "light", false)).on, false)
  assert.equal(reactionOf(answer("a1", 4, "t1", "makes-sense", "On Mia's turn: makes sense.")), null)
  assert.equal(reactionOf({ ...r, origin: { ...r.origin, method: "react:applause" } }), null)
  assert.equal(responseOf(r), null)
})

test("a reaction is never a turn, even when its turn is elsewhere", () => {
  const { turns, responses, reactions } = splitResponses([turn("t1", 1, "node:mia"), react("x1", 2, "t1", "light", true), react("x2", 3, "elsewhere", "growth", true)])
  assert.deepEqual(turns.map((t) => t.id), ["t1"])
  assert.deepEqual(responses, {})
  assert.deepEqual(reactions.t1.map((x) => x.id), ["x1"])
  assert.deepEqual(reactions.elsewhere.map((x) => x.id), ["x2"])
})

test("foldReactions keeps the latest record per person and reaction, in the wheel's order", () => {
  const recs = [
    react("x1", 1, "t1", "gratitude", true, "node:a"),
    react("x2", 2, "t1", "light", true, "node:b"),
    react("x3", 3, "t1", "gratitude", true, "node:b"),
    react("x4", 4, "t1", "gratitude", false, "node:a"),
    react("x5", 5, "t1", "light", true, "node:a"),
  ].map(reactionOf)
  assert.deepEqual(foldReactions(recs), [{ reaction: "light", people: ["node:b", "node:a"] }, { reaction: "gratitude", people: ["node:b"] }])
  assert.equal(holdsReaction(recs, "node:a", "gratitude"), false)
  assert.equal(holdsReaction(recs, "node:a", "light"), true)
  assert.deepEqual(foldReactions([]), [])
})

test("reactionProse reads where reactions are not shown", () => {
  assert.equal(reactionProse("gratitude", true, "Mia"), "Gratitude, on Mia's turn.")
  assert.equal(reactionProse("light", false, undefined), "Brings light, taken back, on that turn.")
})

rmSync(outDir, { recursive: true, force: true })
console.log(`\n${passed} passed`)
