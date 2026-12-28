/**
 * How the pages say a session's place in a ceremony (lib/session-seat-words.ts, jgwill/Miadi#1124).
 *
 * Run: node --experimental-transform-types --test tests/session-seat-words.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { importRoute, registerRouteTestHooks } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()
const { orderSeats, SEAT_RUN_WORDS, seatRun, seatRuns, seatVoice, seatWhen, whyNoAddress } = await importRoute("lib/session-seat-words.ts")

test("each drawn state is said as one of six", () => {
  const said = Object.fromEntries(["Proposed", "Joined", "Working", "Waiting", "Suspended", "Returned", "Closed"].map((state) => [state, seatRun({ state })]))
  assert.deepEqual(said, { Proposed: "proposed", Joined: "running", Working: "running", Waiting: "waiting", Suspended: "ended", Returned: "returned", Closed: "closed" })
  for (const run of Object.values(said)) assert.ok(SEAT_RUN_WORDS[run])
})

test("a session that ended before its first prompt keeps Joined and an end: it does not run", () => {
  assert.equal(seatRun({ state: "Joined", left_at: "2026-12-25T18:00:00.000Z" }), "ended")
  assert.equal(seatRun({ state: "Returned", left_at: "2026-12-25T18:00:00.000Z" }), "returned")
})

test("a session its host knows to be gone is not said to run, and what the record ended keeps its own words", () => {
  for (const state of ["Joined", "Working", "Waiting"]) assert.equal(seatRun({ state, gone: true }), "gone", state)
  assert.equal(seatRuns("gone"), false)
  assert.match(SEAT_RUN_WORDS.gone, /no longer runs/)
  assert.equal(seatRun({ state: "Suspended", gone: true }), "ended")
  assert.equal(seatRun({ state: "Returned", gone: true }), "returned")
  assert.equal(seatRun({ state: "Proposed", gone: true }), "proposed")
})

test("a human's name is the account's, an agent's is its own", () => {
  assert.equal(seatVoice({ name: "Ada", being: "human" }), "Ada’s account")
  assert.equal(seatVoice({ name: "Orpheus", being: "agent" }), "Orpheus")
  assert.equal(seatVoice(undefined), "an account")
})

test("a session with no address says why", () => {
  assert.match(whyNoAddress({ id: "p", ceremony_id: "c", session: { tmux: "t8", account: "seat" } }), /no host is recorded/)
  assert.match(whyNoAddress({ id: "p", ceremony_id: "c", session: { tmux: "t8", host: "example" } }), /its account is not recorded/)
  assert.match(whyNoAddress({ id: "p", ceremony_id: "c", session: {} }), /no tmux session is recorded/)
})

test("those that wait for a person come first, then those that run, then the newest", () => {
  const seats = [
    { id: "old-ended", ceremony_id: "c", state: "Suspended", joined_at: "2026-12-01" },
    { id: "new-ended", ceremony_id: "c", state: "Closed", joined_at: "2026-12-09" },
    { id: "old-waits", ceremony_id: "c", state: "Waiting", joined_at: "2026-12-02" },
    { id: "new-runs", ceremony_id: "c", state: "Working", joined_at: "2026-12-08" },
  ]
  assert.deepEqual(orderSeats(seats).map((s) => s.id), ["old-waits", "new-runs", "new-ended", "old-ended"])
  assert.deepEqual(orderSeats(seats).map((s) => seatRuns(seatRun(s))), [true, true, false, false])
})

test("a day that is over keeps its hours", () => {
  const options = { now: new Date("2026-12-25T18:00:00Z"), locale: "en-US", timeZone: "UTC" }
  const when = (seat) => seatWhen(seat, options).replace(/\u202f/g, " ")
  assert.equal(when({ state: "Working", joined_at: "2026-12-25T13:05:00Z" }), "since 1:05 PM")
  assert.equal(when({ state: "Working", joined_at: "2026-12-24T13:05:00Z" }), "since Yesterday, 1:05 PM")
  assert.equal(when({ state: "Working", joined_at: "2026-12-24T13:05:00Z", gone: true }), "joined Yesterday, 1:05 PM")
  assert.equal(when({ state: "Suspended", joined_at: "2026-12-24T13:05:00Z", left_at: "2026-12-24T15:00:00Z" }), "Yesterday, 1:05 PM to 3:00 PM")
  assert.equal(when({ state: "Suspended", joined_at: "2026-12-20T13:05:00Z", left_at: "2026-12-25T15:00:00Z" }), "Dec 20, 1:05 PM to today, 3:00 PM")
  assert.equal(when({ state: "Closed", left_at: "2026-12-25T15:00:00Z" }), "until 3:00 PM")
  assert.equal(when({ state: "Proposed", joined_at: "2026-12-25T13:05:00Z" }), "1:05 PM")
  assert.equal(when({ state: "Working", joined_at: "not a date" }), "")
})
