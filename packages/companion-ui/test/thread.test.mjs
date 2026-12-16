import { test } from "node:test"
import assert from "node:assert/strict"
import { buildCompanionThread, isCompanionVoice, markElementNames, markOf, markState, sayMarks, seatOfSession, speakable, stampOf } from "../dist/index.js"

const reply = (id, at, text, take = null, session = "episode-120-mia-companion") => ({ id, at, text, take, seat: "claude-code@gaia", session })
const voice = (id, at, text, extra = {}) => ({ id, at, text, persona: "mia", source: "phone-capture", src: `/api/voice/audio/${id}.mp3`, session: "episode-120-mia-companion", ...extra })

test("a voice is a companion reply only when the phone page voiced it", () => {
  assert.equal(isCompanionVoice({ source: "phone-capture" }), true)
  assert.equal(isCompanionVoice({ source: "claude-hook" }), false)
  assert.equal(isCompanionVoice({}), false)
})

test("speakable removes what the phone page removes before voicing", () => {
  assert.equal(speakable("🧠: **Done.** See [the issue](https://x/1) and `code`.\n- one\n## Head"), "Done. See the issue and code.\none\nHead")
})

test("the seat key comes from the session tide names", () => {
  assert.equal(seatOfSession("episode-120-mia-companion"), "mia")
  assert.equal(seatOfSession("episode-7-ava-companion-arch-2610131200"), "ava")
  assert.equal(seatOfSession("episode-120-2612161004-mia-companion"), "mia")
  assert.equal(seatOfSession("ep120-261009-fork-01-plot-threads"), undefined)
})

test("takes and replies interleave in time, each reply holding the voices cut from its text in text order", () => {
  const long = "🧠: First paragraph is here.\n\nSecond **paragraph** follows."
  const thread = buildCompanionThread({
    takes: [
      { id: "261012150643", at: "2026-10-12T19:06:43Z", text: "can you hear me" },
      { id: "261012151315", at: "2026-10-12T19:13:15Z", text: "a labelling note", purpose: "labelling" },
    ],
    replies: [reply("r2", "2026-10-12T19:08:00Z", long, "261012150643"), reply("r1", "2026-10-09T14:32:00Z", "Episode 120 is a July seed.")],
    voices: [
      // parts rendered in parallel: the second part's record is older than the first's
      voice("v2", "2026-10-12T19:08:03.100Z", "Second paragraph follows."),
      voice("v1", "2026-10-12T19:08:03.200Z", "First paragraph is here."),
      // Hear Mia rendered the old reply again, days later
      voice("v0", "2026-10-12T20:00:00Z", "Episode 120 is a July seed."),
      voice("x", "2026-10-12T19:00:00Z", "Some other recording.", { source: "claude-hook" }),
    ],
  })
  assert.deepEqual(thread.turns.map((t) => `${t.kind}:${t.id}`), ["reply:r1", "take:261012150643", "reply:r2"])
  assert.equal(thread.takes, 1)
  assert.equal(thread.replies, 2)
  const r2 = thread.turns[2]
  assert.deepEqual(r2.audio.map((v) => v.id), ["v1", "v2"])
  assert.equal(r2.persona, "mia")
  assert.deepEqual(thread.turns[0].audio.map((v) => v.id), ["v0"])
  assert.deepEqual(thread.sessions, ["episode-120-mia-companion"])
})

test("voices with no reply record become replies of their own, grouped by session and time", () => {
  const thread = buildCompanionThread({
    voices: [
      voice("a1", "2026-10-09T14:32:01Z", "Part one."),
      voice("a2", "2026-10-09T14:32:30Z", "Part two."),
      voice("b1", "2026-10-09T15:40:00Z", "Later answer."),
    ],
  })
  assert.deepEqual(thread.turns.map((t) => [t.id, t.fromVoices, t.audio.length]), [["voice:a1", true, 2], ["voice:b1", true, 1]])
  assert.equal(thread.turns[0].text, "Part one.\n\nPart two.")
})

test("a reply voiced twice keeps one voice per part", () => {
  const thread = buildCompanionThread({
    replies: [reply("r", "2026-10-12T19:00:00Z", "Only part.")],
    voices: [voice("first", "2026-10-12T19:00:02Z", "Only part."), voice("again", "2026-10-12T21:00:00Z", "Only part.")],
  })
  assert.deepEqual(thread.turns[0].audio.map((v) => v.id), ["first"])
})

test("times read the same everywhere", () => {
  assert.equal(stampOf("2026-10-12T23:35:14.008Z"), "2026-10-12 23:35 UTC")
})

const person = { name: "Guillaume", role: "person" }
const mia = { name: "Mia", role: "agent" }
const mark = (id, at, extra = {}) => ({
  id, doc: `/srv/ep/diagrams/${extra.drawing ?? "screenwalk.smdf.json"}`, drawing: "screenwalk.smdf.json", title: "Screenwalk",
  elements: ["state:Witnessing"], text: `mark ${id}`, author: person, at, lastAt: at, status: "answered",
  replies: [{ author: mia, text: "answered", at }], ...extra,
})

test("marks take their place among takes and replies by when they were made, and a voiced reply that answers one is linked to it", () => {
  const thread = buildCompanionThread({
    takes: [{ id: "261020032000", at: "2026-10-20T03:20:00Z", text: "a take" }],
    replies: [
      { ...reply("r1", "2026-10-20T03:35:00Z", "by voice"), mark: { id: "m-1", doc: "/elsewhere/ep/diagrams/screenwalk.smdf.json" } },
      { ...reply("r2", "2026-10-20T03:36:00Z", "not this one"), mark: { id: "m-1", doc: "/srv/ep/diagrams/other.smdf.json" } },
    ],
    marks: [mark("m-2", "2026-10-20T03:40:00Z", { status: "resolved" }), mark("m-1", "2026-10-20T03:28:00Z")],
  })
  assert.deepEqual(thread.turns.map((t) => `${t.kind}:${t.id}`), ["take:261020032000", "mark:m-1", "reply:r1", "reply:r2", "mark:m-2"])
  assert.equal(thread.marks, 2)
  const m1 = thread.turns[1]
  assert.deepEqual(m1.voiced, ["r1"], "the same id on the same file under another root is the same mark; another drawing is not")
  assert.equal(markOf(thread, thread.turns[2]), m1)
  assert.equal(markOf(thread, thread.turns[3]), undefined)
  assert.deepEqual(thread.markCounts, [{ drawing: "screenwalk.smdf.json", title: "Screenwalk", marks: 2, answered: 1, waiting: 0, resolved: 1, answeredBy: ["Mia"] }])
})

test("a mark says where it stands from its last word", () => {
  assert.equal(markState({ status: "answered", author: person, replies: [{ author: mia, text: "a", at: "x" }] }), "answered")
  assert.equal(markState({ status: "open", author: person, replies: [] }), "waiting")
  assert.equal(markState({ status: "open", author: person, replies: [{ author: mia, text: "a", at: "x" }, { author: person, text: "b", at: "y" }] }), "waiting")
  assert.equal(markState({ status: "resolved", author: person, replies: [] }), "resolved")
  assert.equal(markState({ status: "open", author: mia, replies: [] }), "asks")
})

test("a mark's elements read as a person reads them", () => {
  assert.equal(markElementNames({ elements: ["state:Witnessing"] }), "Witnessing")
  assert.equal(markElementNames({ elements: ["state:Recorded", "event:Upload", "state:Published"] }), "Recorded, Upload and Published")
  assert.equal(markElementNames({ elements: ["entity:Screenwalk", "attribute:Screenwalk.state", "attribute:Review.review_id"] }), "Screenwalk and Review.review_id")
  assert.equal(markElementNames({ elements: ["state:A", "state:B", "state:C", "event:D", "event:E", "event:F"] }), "A, B, C and 3 more")
  assert.equal(markElementNames({ elements: ["message:9"] }), "message 9")
  assert.equal(markElementNames({ elements: [], area: true }), "an area")
  assert.equal(markElementNames({ elements: [] }), "the drawing")
})

test("the marks are said in one line per drawing", () => {
  const thread = buildCompanionThread({
    marks: [
      ...Array.from({ length: 6 }, (_, i) => mark(`m-a${i}`, `2026-10-20T03:2${i}:00Z`)),
      mark("m-r", "2026-10-20T03:27:00Z", { status: "resolved" }),
      mark("m-w", "2026-10-20T03:44:00Z", { drawing: "screenwalk.erdf.json", title: "ScreenwalkRecords", status: "open", replies: [] }),
    ],
  })
  assert.equal(sayMarks(thread), "7 marks on Screenwalk: 6 answered by Mia, 1 resolved · 1 mark on ScreenwalkRecords: waiting for Mia")
  assert.equal(sayMarks(buildCompanionThread({})), "")
})
