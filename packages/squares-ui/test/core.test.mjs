import { test } from "node:test"
import assert from "node:assert/strict"
import {
  LIGHT_ALL,
  beatIsLit,
  beatsOf,
  latestDay,
  groupViews,
  isLit,
  lightsFor,
  litCount,
  moveBeat,
  readThreadRecord,
  recordReading,
  squaresBySession,
  squaresByThread,
  step,
} from "../dist/index.js"
import { episode120 } from "./fixtures.mjs"

const record = readThreadRecord(episode120, { episodeAddress: "miadi-chronicle:120" })

test("a thread record reads into threads, beats and sessions; a beat under two threads is one beat", () => {
  assert.deepEqual(record.threads.map((t) => t.code), ["PT1", "PT2", "PT5", "PT8"])
  assert.equal(record.threads[0].address, "miadi-chronicle:120/threads.yaml#PT1")
  const shared = record.beats.filter((b) => b.ref === "aea25394")
  assert.equal(shared.length, 1)
  assert.deepEqual(shared[0].threads, ["PT2", "PT5"])
  assert.equal(record.beats.length, 8)
  assert.equal(record.sessions.length, 4)
})

test("nothing missing is invented: a malformed record gives empty lists, a beat without date keeps none", () => {
  assert.deepEqual(readThreadRecord(null), { threads: [], beats: [], sessions: [] })
  const r = readThreadRecord({ threads: [{ code: "X", beats: [{ ref: "a", what: "w" }, { what: "no ref" }] }] })
  assert.equal(r.beats.length, 1)
  assert.equal(r.beats[0].date, undefined)
  assert.equal(r.threads[0].title, "X")
})

test("one square per thread, beats in date order, cited from the desk's addresses", () => {
  const squares = squaresByThread(record, { cited: ["miadi-chronicle:120/threads.yaml#PT8"] })
  assert.deepEqual(squares.map((s) => s.label), ["PT1", "PT2", "PT5", "PT8"])
  assert.deepEqual(squares[1].beats, ["PT2|d754e43", "PT2|aea25394", "PT2|afeff2e"])
  assert.equal(squares[3].cited, true)
  assert.equal(squares[0].cited, false)
})

test("one square per session; beats with no session gather in one named square", () => {
  const squares = squaresBySession(record, { sessions: [{ name: "episode-120-mia-companion", role: "trunk" }] })
  assert.equal(squares[0].title, "episode-120-mia-companion")
  assert.equal(squares[0].label, "trunk")
  assert.deepEqual(squares[0].threads, ["PT1", "PT2", "PT5"])
  const last = squares[squares.length - 1]
  assert.equal(last.title, "No session named")
  assert.equal(last.beats.length, 2)
  assert.equal(squaresBySession(record, { unsessioned: null }).some((s) => s.id === "session:"), false)
})

test("a light brightens what it touches and never removes a square", () => {
  const byThread = squaresByThread(record)
  assert.equal(litCount(byThread, LIGHT_ALL), 4)
  assert.equal(litCount(byThread, { by: "state", state: "resolved" }), 2)
  const bySession = squaresBySession(record)
  const lit = bySession.filter((s) => isLit(s, { by: "thread", code: "PT5" })).map((s) => s.title)
  assert.deepEqual(lit, ["episode-120-mia-companion", "ep120-261012-fork-01-ep339-relationship"])
  assert.equal(bySession.length, 5)
})

test("lights offered: states for thread squares, threads for session squares, cited only when something is", () => {
  const forThreads = lightsFor(squaresByThread(record), record.threads).map((c) => c.label)
  assert.deepEqual(forThreads, ["All", "Latest day · 2026-10-16", "Resolved", "Active", "Emerging"])
  const forSessions = lightsFor(squaresBySession(record), record.threads).map((c) => c.label)
  assert.ok(forSessions.includes("PT2 · marks before dispatch"))
  const cited = lightsFor(squaresByThread(record, { cited: ["miadi-chronicle:120/threads.yaml#PT1"] }), record.threads)
  assert.equal(cited.at(-1).label, "Cited at the desk")
})

test("walking wraps both ways; an open square resolves its beats", () => {
  const squares = squaresByThread(record)
  assert.equal(step(squares, "thread:PT8", 1).id, "thread:PT1")
  assert.equal(step(squares, "thread:PT1", -1).id, "thread:PT8")
  assert.deepEqual(beatsOf(squares[2], record).map((b) => b.ref), ["aea25394", "e97a0029"])
})

test("the record's own reading names thread, date, ref and session, and nothing more", () => {
  const beat = record.beats.find((b) => b.ref === "e97a0029")
  const reading = recordReading(beat, record)
  assert.equal(reading.register, "structure")
  assert.match(reading.text, /PT5, Episode 339 told for the documentary \(resolved\)/)
  assert.match(reading.text, /on 2026-10-12 as e97a0029, in ep120-261012-fork-01-ep339-relationship/)
})

test("moving a beat takes back acceptance of both groups it touches", () => {
  const proposal = {
    by: "Mia",
    groups: [{ id: "a", name: "A", why: "" }, { id: "b", name: "B", why: "" }],
    placement: { "PT1|562b85a": "a", "PT1|7d643bd": "a", "PT2|d754e43": "b" },
  }
  const { placement, unsettled } = moveBeat(proposal.placement, "PT1|7d643bd", "b")
  assert.deepEqual(unsettled, ["a", "b"])
  assert.equal(placement["PT1|7d643bd"], "b")
  assert.equal(proposal.placement["PT1|7d643bd"], "a")
  assert.deepEqual(moveBeat(proposal.placement, "PT2|d754e43", "b").unsettled, [])
  const views = groupViews({ ...proposal, placement }, record, ["a"])
  assert.equal(views[0].status, "accepted")
  // Same date: the placement's order breaks the tie.
  assert.deepEqual(views[1].beats.map((b) => b.ref), ["7d643bd", "d754e43"])
})

test("the latest day lights the squares that recorded something that day, and only those beats inside", () => {
  assert.equal(latestDay(record), "2026-10-16")
  const day = { by: "day", day: "2026-10-12" }
  const lit = squaresByThread(record).filter((s) => isLit(s, day)).map((s) => s.label)
  assert.deepEqual(lit, ["PT2", "PT5"])
  const pt2 = beatsOf(squaresByThread(record)[1], record)
  assert.deepEqual(pt2.map((b) => beatIsLit(b, day)), [false, true, true])
  assert.equal(latestDay(readThreadRecord({ threads: [{ code: "X", beats: [{ ref: "a", what: "w" }] }] })), undefined)
})
