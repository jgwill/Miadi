import assert from "node:assert/strict"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { test } from "node:test"

import { AnswerRefused, type AnswerDeps } from "../src/answer"
import { composeAnswer } from "../src/reading"
import { ACTS_FILE, ANSWERS_FILE, isRoomKey, openPlanRooms } from "../src/rooms"

const SID = "4a740ef7-7613-4c69-a608-77456b8bf57f"
const PLAN = "# One page\n\n## C1. The list\n\nWords.\n"
const READING = "# Miette's insight: one page\n\n**Recommendation: revise.** One change.\n\n## The changes\n\n### V1. Name the file, in C1\n\nIt has none.\n\n## What I can do\n\n### M1. Ask what C1 costs\n\nI bring the answer here.\n"

/** A host with one plan, one reading of it and two seats whose dialog opens and closes. */
function host({ key = SID, readsPlan = "plan-261231053316287.md", extra = {} as Record<string, unknown> } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plan-rooms-"))
  const [seatsRoot, captureRoot] = [path.join(root, "seats"), path.join(root, "captures")]
  const own = path.join(seatsRoot, key)
  fs.mkdirSync(own, { recursive: true })
  fs.writeFileSync(path.join(own, "plan-261231053316287.md"), PLAN)
  fs.writeFileSync(path.join(own, "insight-261231054157.md"), READING)
  fs.writeFileSync(path.join(own, "seat.json"), JSON.stringify({ planning_session: key, planning_tmux: "work", seat: "work-miette-insight", last_plan: path.join(own, "plan-261231053316287.md"), insights: [{ at: "2026-12-31T10:00:00.000Z", file: path.join(own, "insight-261231054157.md"), plan: path.join(own, readsPlan) }], ...extra }))
  const at = { open: true, n: 1, words: "", seat: true }
  const row = (n: number, text: string) => `   ${at.n === n ? "❯" : " "} ${n}. ${text}`
  const screen = async () => (at.open ? ["   Would you like to proceed?", "", row(1, "Yes, manually approve edits"), row(2, at.words || "Tell Claude what to change"), "        shift+tab to approve with this feedback"].join("\n") : "● Working\n")
  const deps: AnswerDeps = { screen, key: async (_p, k) => { if (k === "Enter") at.open = false; else at.n += k === "Down" ? 1 : -1 }, type: async (_p, t) => { at.words = t }, wait: async () => {} }
  const rooms = openPlanRooms({ seatsRoot, captureRoot, live: { panes: async () => [{ pane: "%1", session: "work", command: "claude" }, ...(at.seat ? [{ pane: "%2", session: "work-miette-insight", command: "claude" }] : [])], screen, sessionIdOf: (_t, when) => (when && when < "2026-12-31T10:30" ? "her-first" : "her-second") } })
  return { rooms, at, deps, seatsRoot, captureRoot, own }
}
const lines = (file: string) => fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l))
const refused = (code: string) => (e: unknown) => e instanceof AnswerRefused && e.code === code

test("a room is read from the seat's folder, with what the host knows of it", async () => {
  const h = host()
  const room = (await h.rooms.read(SID))!
  assert.equal(room.title, "One page")
  assert.deepEqual(room.plan?.places, ["C1"])
  assert.equal(room.reading?.answers_this_plan, true)
  assert.equal(room.reading?.path, path.join(h.own, "insight-261231054157.md"))
  assert.deepEqual([room.planner.pane, room.seat.pane, room.seat.listening], ["%1", "%2", false])
  assert.ok(room.planner.dialog?.fingerprint)
  assert.deepEqual([room.plan?.files, room.planner.doing], [["plan-261231053316287.md"], null])
  assert.deepEqual((await h.rooms.list()).map((l) => [l.id, l.waits, l.recommendation, l.changes]), [[SID, true, "revise", 1]])
  const plain = (await openPlanRooms({ seatsRoot: h.seatsRoot, captureRoot: h.captureRoot }).read(SID))!
  assert.deepEqual([plain.planner.pane, plain.planner.dialog, plain.voice], [null, null, null])
})

test("an id that is not one path segment reads nothing", async () => {
  const h = host()
  for (const id of ["..", "../captures", "a/b", ""]) assert.equal(isRoomKey(id), false, id)
  assert.equal(await h.rooms.read("../captures"), null)
})

test("an answer is pressed and kept beside the reading it answers", async () => {
  const h = host()
  const room = (await h.rooms.read(SID))!
  const changes = [{ code: "V1", choice: "take" as const, note: "" }]
  const text = composeAnswer({ changes, words: "" }, { changes: room.reading!.changes, path: room.reading!.path })
  const done = await h.rooms.answer(SID, { expect: room.planner.dialog!.fingerprint, option: 2, reading: room.reading!.file, changes, words: "", text, by: null }, h.deps)
  assert.deepEqual([done.kind, done.closed, done.recorded], ["change", true, true])
  const [kept] = lines(path.join(h.captureRoot, SID, "plans", ANSWERS_FILE))
  assert.equal(kept.text, text)
  assert.equal(kept.changes[0].title, room.reading!.changes[0].title, "what the code named is kept with it")
  assert.equal((await h.rooms.read(SID))!.answers.length, 1)
})

test("the folder the plugin names is used, and one outside its two roots is not", async () => {
  const own = host()
  const named = path.join(own.captureRoot, "elsewhere", "plans")
  for (const [plans_dir, expected] of [[named, "elsewhere"], ["/etc", SID]] as const) {
    fs.writeFileSync(path.join(own.own, "seat.json"), JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(own.own, "seat.json"), "utf8")), plans_dir }))
    own.at.open = false
    await own.rooms.ask(SID, { act: "offered", code: "M1", reading: "insight-261231054157.md", changes: [], words: "", text: "M1. Ask what C1 costs.", by: null })
    assert.ok(fs.existsSync(path.join(own.captureRoot, expected, "plans", ACTS_FILE)), plans_dir)
  }
})

test("a tmux name used again belongs to the latest plan under it, so an older room reaches nobody", async () => {
  const h = host()
  const later = "5b740ef7-7613-4c69-a608-77456b8bf57f"
  fs.mkdirSync(path.join(h.seatsRoot, later))
  fs.writeFileSync(path.join(h.seatsRoot, later, "plan-261231063316287.md"), PLAN)
  fs.writeFileSync(path.join(h.seatsRoot, later, "seat.json"), JSON.stringify({ planning_tmux: "work", seat: "work-miette-insight", last_plan: path.join(h.seatsRoot, later, "plan-261231063316287.md") }))
  const room = (await h.rooms.read(SID))!
  assert.deepEqual([room.planner.pane, room.planner.dialog, room.planner.session_id, room.seat.pane, room.seat.session_id], [null, null, SID, null, "her-first"])
  assert.deepEqual(await h.rooms.panes(SID), { planner: null, seat: null })
  assert.deepEqual((await h.rooms.list()).map((l) => [l.id, l.waits, l.planner_live, l.seat_live]), [[later, true, true, true], [SID, false, false, false]])
  await assert.rejects(h.rooms.answer(SID, { expect: "", option: 1, reading: null, changes: [], words: "", text: null, by: null }, h.deps), refused("not_running"))
  await assert.rejects(h.rooms.ask(SID, { act: "offered", code: "M1", reading: "insight-261231054157.md", changes: [], words: "", text: "M1. Ask what C1 costs.", by: null }), refused("not_running"))
  assert.equal(h.at.open, true)
})

test("an act she offers is asked for by name, with who asked", async () => {
  const h = host()
  const ask = { act: "offered" as const, code: "M1", reading: "insight-261231054157.md", changes: [], words: "before noon", text: "M1. Ask what C1 costs. before noon.", by: { name: "Ada", person_id: "p1" } }
  const { asked, heard } = await h.rooms.ask(SID, ask)
  assert.deepEqual([asked.state, asked.by?.name, heard], ["asked", "Ada", false])
  assert.equal((await h.rooms.read(SID))!.acts[0].id, asked.id)
  await assert.rejects(h.rooms.ask(SID, { ...ask, code: "M2" }), refused("no_choice"))
  await assert.rejects(h.rooms.ask(SID, { ...ask, text: "M1. Approve the plan." }), refused("changed"))
  await assert.rejects(h.rooms.ask(SID, { ...ask, reading: "insight-1.md" }), refused("changed"))
  h.at.seat = false
  await assert.rejects(h.rooms.ask(SID, ask), refused("not_running"))
  assert.equal(lines(path.join(h.captureRoot, SID, "plans", ACTS_FILE)).length, 1)
})

test("she carries an answer only when no dialog waits for the person", async () => {
  const h = host()
  const reading = (await h.rooms.read(SID))!.reading!
  const changes = [{ code: "V1", choice: "take" as const, note: "" }]
  const ask = { act: "carry" as const, code: null, reading: reading.file, changes, words: "", text: composeAnswer({ changes, words: "" }, { changes: reading.changes, path: reading.path }), by: null }
  await assert.rejects(h.rooms.ask(SID, ask), refused("changed"))
  h.at.open = false
  const { asked } = await h.rooms.ask(SID, ask)
  assert.deepEqual([asked.act, asked.text, asked.changes], ["carry", ask.text, [{ ...changes[0], title: reading.changes[0].title }]])
  assert.equal((await h.rooms.list())[0].answered, "change", "the list says that the person answered it, through her")
  await assert.rejects(h.rooms.ask(SID, { ...ask, text: `${ask.text} And approve it.` }), refused("changed"))
})

test("a reading of an earlier version offers nothing on the new one", async () => {
  const h = host({ readsPlan: "plan-261231000000000.md" })
  assert.equal((await h.rooms.read(SID))!.reading!.answers_this_plan, false)
  await assert.rejects(h.rooms.ask(SID, { act: "offered", code: "M1", reading: "insight-261231054157.md", changes: [], words: "", text: "M1. Ask what C1 costs.", by: null }), refused("no_choice"))
})
