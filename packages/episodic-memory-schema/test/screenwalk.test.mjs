import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

import {
  LEGACY_SCREENWALK_KEYS,
  SCREENWALK_OUTPUT_KINDS,
  SCREENWALK_RECORD_KEYS,
  SCREENWALK_STATES,
  isScreenwalkRecord,
  parseScreenwalkRef,
  parseScreenwalkStamp,
  screenwalkPath,
  toScreenwalkRecord,
} from "../dist/index.js"

const fixture = (stem) => JSON.parse(readFileSync(new URL(`./fixtures/screenwalk/${stem}.capture.json`, import.meta.url), "utf8"))
const schema = JSON.parse(readFileSync(new URL("../schema/screenwalk.schema.json", import.meta.url), "utf8"))
// The four screenwalk capture.json files Episode 550 held on 2026-10-06, written by hand before the record existed.
const EP550 = ["screenwalk-261004-001", "screenwalk-261005-001", "screenwalk-2610061207", "screenwalk-26100613"]
const EPISODE = "2026-10-01-episode-550-the-screenwalk-as-a-media-type"

test("parseScreenwalkRef reads the reference, the // form Guillaume typed, the folder and the bare id", () => {
  const ref = { id: "2610061207", reference: "miadi-screenwalk:2610061207", folder: "screenwalk-2610061207" }
  assert.deepEqual(parseScreenwalkRef("miadi-screenwalk:2610061207"), ref)
  assert.deepEqual(parseScreenwalkRef("miadi-screenwalk://2610061207"), ref)
  assert.deepEqual(parseScreenwalkRef("screenwalk-2610061207"), ref)
  assert.deepEqual(parseScreenwalkRef(" 2610061207 "), ref)
  assert.equal(parseScreenwalkRef("screenwalk-261005-001")?.id, "261005-001")
  for (const bad of ["", "12345", "../2610061207", "2610061207/x", "screenwalk-", "miadi-review:2610061207", 42, null]) {
    assert.equal(parseScreenwalkRef(bad), null, String(bad))
  }
  assert.equal(screenwalkPath("2610061207"), "captures/screenwalk-2610061207/screenwalk.json")
})

test("parseScreenwalkStamp reads the minute, the hour or the day an id names", () => {
  assert.deepEqual(parseScreenwalkStamp("2610061207"), { date: "2026-10-06", time: "12:07", precision: "minute" })
  assert.deepEqual(parseScreenwalkStamp("26100613"), { date: "2026-10-06", time: "13:00", precision: "hour" })
  assert.deepEqual(parseScreenwalkStamp("261005-001"), { date: "2026-10-05", precision: "day" })
  assert.equal(parseScreenwalkStamp("2613061207"), null)
  assert.equal(parseScreenwalkStamp("2610062507"), null)
  assert.equal(parseScreenwalkStamp("261006120"), null)
})

test("Episode 550's hand-written records convert, keep every key, and validate", () => {
  for (const stem of EP550) {
    const raw = fixture(stem)
    const unmapped = Object.keys(raw).filter((key) => !LEGACY_SCREENWALK_KEYS.includes(key))
    assert.deepEqual(unmapped, [], `${stem} has keys the converter would drop`)
    const record = toScreenwalkRecord(raw, { id: stem, episode: EPISODE })
    assert.ok(record, stem)
    assert.ok(isScreenwalkRecord(record), stem)
    assert.equal(record.episode, EPISODE)
    assert.deepEqual(toScreenwalkRecord(record), record, `${stem} reads back unchanged`)
    const keys = Object.keys(record)
    assert.deepEqual(keys, SCREENWALK_RECORD_KEYS.filter((key) => keys.includes(key)), `${stem} keys in file order`)
  }
})

test("2610061207: its video, review, retake clock and the seat ledger attached to its session", () => {
  const record = toScreenwalkRecord(fixture("screenwalk-2610061207"), { episode: EPISODE })
  assert.equal(record.screenwalk, "2610061207")
  assert.equal(record.state, "Reviewed")
  assert.equal(record.stamp, "2026-10-06T12:07")
  assert.equal(record.video.url, "https://youtu.be/U4FGtwCsosc")
  assert.equal(record.video.title, "miadi-screenwalk-2610061207-what-bengio-implied-and-the-mia-ava-podcast")
  assert.deepEqual(record.review, { id: "6a2b5b59-b04c-4068-886f-01b1797da455" })
  assert.match(record.recording.started, /12:23:35/)
  assert.match(record.recording.retake, /retake|played the previous one back/)
  assert.equal(record.related.length, 1)
  assert.deepEqual(Object.keys(record.sessions[0]), ["session_id", "name", "note", "ledger"])
  assert.deepEqual(record.sessions[0], {
    session_id: "fdf496aa-5413-45d6-98db-c252f8d6e6f2",
    name: "miadi-review-upgrades-261006",
    note: "its replies are what the synthetic voice reads",
    ledger: "seat-miadi-review-upgrades-261006.md",
  })
  assert.equal(record.sessions[1].session_id, "21e0b7a5-621d-4594-a55f-c9c7dc3a77fc")
  assert.equal(record.sessions.length, 2)
})

test("the early forms: one session string, no session at all, and a start estimated from the video", () => {
  const first = toScreenwalkRecord(fixture("screenwalk-261004-001"))
  assert.equal(first.screenwalk, "261004-001")
  assert.equal(first.stamp, undefined)
  assert.deepEqual(first.sessions, [])
  assert.equal(first.transcriptions.length, 2)
  assert.equal(first.review.id, "ab0e1b27-51c1-4c8a-b79a-541b926b39fb")

  const second = toScreenwalkRecord(fixture("screenwalk-261005-001"))
  assert.deepEqual(second.sessions, [
    { session_id: "00b0a513-406d-42a9-9016-34fec5433b98", note: "fork of the Mino witness seat 176e7fa6, tmux pane %109" },
  ])

  const later = toScreenwalkRecord(fixture("screenwalk-26100613"))
  assert.equal(later.stamp, "2026-10-06T13:00")
  assert.equal(later.recording.started, "2026-10-06T13:42")
  assert.match(later.recording.evidence, /13:41:53/)
  assert.deepEqual(later.sessions, [
    {
      session_id: "21e0b7a5-621d-4594-a55f-c9c7dc3a77fc",
      name: "miadi-review-upgrades-261006-fork1",
      ledger: "seat-miadi-review-upgrades-261006-fork1.md",
    },
  ])
})

test("the state is the one the file names, else the furthest its fields prove", () => {
  assert.equal(toScreenwalkRecord({ screenwalk: "2610071000" }).state, undefined)
  assert.equal(toScreenwalkRecord({ screenwalk: "2610071000", video: { url: "https://youtu.be/x" } }).state, "Published")
  assert.equal(toScreenwalkRecord({ screenwalk: "2610071000", state: "Watched", review: "miadi-review:6a2b5b59-b04c-4068-886f-01b1797da455" }).state, "Watched")
  assert.equal(toScreenwalkRecord({ screenwalk: "2610071000", state: "Done" }).state, undefined)
  assert.equal(toScreenwalkRecord({ title: "no id" }), null)
  assert.equal(toScreenwalkRecord("2610071000"), null)
})

test("isScreenwalkRecord refuses what screenwalk.json must not hold", () => {
  const good = toScreenwalkRecord({ screenwalk: "2610071000", outputs: [{ kind: "short", starts_at: "01:10", ends_at: "01:55" }] })
  assert.ok(isScreenwalkRecord(good))
  assert.equal(good.outputs[0].kind, "short")
  assert.equal(isScreenwalkRecord({ ...good, reference: "miadi-screenwalk:2610071001" }), false)
  assert.equal(isScreenwalkRecord({ ...good, state: "Done" }), false)
  assert.equal(isScreenwalkRecord({ ...good, sessions: undefined }), false)
  assert.equal(isScreenwalkRecord({ ...good, review: { id: "not-a-uuid" } }), false)
  assert.equal(isScreenwalkRecord({ ...good, video: { title: "no url" } }), false)
  assert.equal(isScreenwalkRecord({ ...good, outputs: [{ kind: "trailer" }] }), false)
})

test("the JSON Schema names the same keys, states and output kinds as the types", () => {
  assert.deepEqual(Object.keys(schema.properties), [...SCREENWALK_RECORD_KEYS])
  assert.deepEqual(schema.properties.state.enum, [...SCREENWALK_STATES])
  assert.deepEqual(schema.properties.outputs.items.properties.kind.enum, [...SCREENWALK_OUTPUT_KINDS])
})

test("stills and seeds link a screenwalk to the episode's images", () => {
  const record = toScreenwalkRecord({
    screenwalk: "2610061207",
    stills: [{ file: "images/screenwalk-2610061207/frame.webp", at: "12:31", extra: 1 }, "images/screenwalk-2610061207/b.webp", { at: "1:00" }],
    seeds: ["images/screenwalk-lifecycle-261007.png", "", 7],
  })
  assert.deepEqual(record.stills, [
    { file: "images/screenwalk-2610061207/frame.webp", at: "12:31" },
    { file: "images/screenwalk-2610061207/b.webp" },
  ])
  assert.deepEqual(record.seeds, ["images/screenwalk-lifecycle-261007.png"])
  assert.equal(isScreenwalkRecord(record), true)
  assert.equal(isScreenwalkRecord({ ...record, stills: [{ at: "1:00" }] }), false)
  assert.equal(isScreenwalkRecord({ ...record, seeds: [3] }), false)
  const keys = Object.keys(record)
  assert.deepEqual(keys, SCREENWALK_RECORD_KEYS.filter((key) => keys.includes(key)))
})
