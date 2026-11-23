// The screenwalk registry's entry door: one whole registration as data, validated before anything is written,
// amended under the same validation with a person's acts kept, and removed only when it is a test record
// (Guillaume's brief of 2026-11-22 evening). Ref: jgwill/Miadi#1016.
import assert from "node:assert/strict"
import test from "node:test"
import {
  AMEND_PARTS,
  RegistrationError,
  amendRegistration,
  createFromEntry,
  decideRegistration,
  entryDescription,
  entryProblems,
  holdPurposeSegment,
  registrationBrief,
  removalProblems,
  routePurposeSegment,
  settleHeardName,
  toScreenwalkRegistration,
  verifyKnowledge,
  verifyPurposeSegment,
} from "../dist/index.js"

const at = "2026-11-22T21:00:00-05:00"
const agent = { kind: "agent", name: "Iggy" }
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:1" }
const refusedWith = (...paths) => (e) => {
  assert.ok(e instanceof RegistrationError, String(e))
  assert.equal(e.code, "invalid")
  const got = (e.problems ?? []).map((p) => p.path)
  for (const p of paths) assert.ok(got.includes(p), `expected a problem at ${p}, got ${JSON.stringify(e.problems)}`)
  return true
}

function entry(overrides = {}) {
  return {
    screenwalk: "2611222330-entry-door-test",
    episode: "miadi-chronicle://257",
    test: true,
    video: { url: "https://example.invalid/screenwalk-entry-door-test", uploaded_title: "screenwalk-2611222330-entry-door-test", duration: "10:00", captions: "none", uploaded_description: null },
    proposal: { safe_title: "screenwalk-2611222330-EntryDoorTest", title: "The entry door's test record", description: "A test record of the registry's entry door." },
    basis: "A test record: the entry door's proof.",
    stages: { safe_title: { state: "in_progress", note: "test" } },
    knowledge: {
      segments: [
        { start: "0:00", end: "4:00", label: "Opening", by: "a test" },
        { start: "4:00", end: "10:00", label: "The rest", by: "a test" },
      ],
      sources: [{ citation: "A source", at: "1:00", placements: [{ start: "6:00", end: "6:00", set: "Set G Q2" }] }],
      questions: [{ text: "Does the door hold?", at: "2:00" }],
      observations: [{ kind: "concepts", text: "Entry door (3:00)", at: "3:00" }],
      prompts: [{ type: "segments", asks: "Set A: segments", set: "Set A", state: "answered", text_used: "described" }],
    },
    purposes: [
      {
        id: "follow-ups",
        purpose: "follow-up",
        label: "Follow-ups",
        segments: [
          { id: "fu-1", start: "1:00", end: "1:30", label: "Build the door", owner: { name: "the factory", by: "a test" }, placements: [{ start: "8:00", end: "8:00", set: "Set B Q1" }] },
          { id: "fu-2", start: "5:00", end: "5:30", label: "Prove the door" },
        ],
      },
      { id: "review-references", purpose: "review-reference", label: "Review references", segments: [{ id: "rr-1", start: "1:00", end: "1:30", label: "Build the door" }] },
      { id: "edit-cuts", purpose: "edit-cut", label: "Edit cuts", duplicate_of: { of: "review-references", extent: "identical" }, segments: [{ id: "ec-1", start: "1:00", end: "1:30", label: "Build the door", same_as: "review-references/rr-1" }] },
    ],
    notices: [{ id: "test", kind: "caution", text: "A test record." }],
    relations: [{ id: "about", kind: "subject", target: "jgwill/Miadi#1016" }],
    names: [{ id: "door", heard: "dore", likely: "door", where: ["follow-ups/fu-1"] }],
    topics: [{ id: "the-door", label: "The door", placements: [{ start: "1:00", end: "1:30", set: "Set B Q1", ref: "follow-ups/fu-1" }, { start: "3:00", end: "3:00", set: "Set F Q1", ref: "observations/0" }] }],
    coverage: { level: "partial", note: "A test." },
    resupply: [{ id: "again", ask: "Ask again.", sets: ["Set A"] }],
    ...overrides,
  }
}
const create = (e = entry()) => createFromEntry({ entry: e, episodeFolder: "2026-11-14-episode-257-shared-spark", at, by: agent })

test("one call holds the whole registration, every part stamped and read back", () => {
  const r = create()
  assert.equal(r.revision, 1)
  assert.equal(r.status, "needs_review")
  assert.equal(r.test, true)
  assert.equal(r.reference, "miadi-screenwalk:2611222330-entry-door-test")
  assert.deepEqual(r.purposes.map((l) => [l.id, l.segments.length, l.by]), [["follow-ups", 2, "Iggy"], ["review-references", 1, "Iggy"], ["edit-cuts", 1, "Iggy"]])
  assert.equal(r.purposes[0].segments[0].owner.name, "the factory")
  assert.equal(r.purposes[2].duplicate_of.extent, "identical")
  assert.equal(r.notices[0].by, "Iggy")
  assert.equal(r.topics[0].placements.length, 2)
  assert.equal(r.names[0].state, "unconfirmed")
  assert.equal(r.coverage.level, "partial")
  assert.equal(r.knowledge.sources[0].placements.length, 1)
  assert.equal(r.knowledge.prompts[0].state, "answered")
  assert.equal(r.stages.find((s) => s.key === "safe_title").state, "in_progress")
  assert.deepEqual(toScreenwalkRegistration(JSON.parse(JSON.stringify(r))), r)
  assert.match(registrationBrief(r), /^# Screenwalk 2611222330-entry-door-test/)
})

test("an unknown field is refused by its path, with the fields that exist", () => {
  const e = entry()
  e.purposes[0].segments[1].notes = "typo"
  e.video.length = "10:00"
  assert.throws(() => create(e), refusedWith("purposes[0].segments[1].notes", "video.length"))
  const problems = entryProblems(e)
  assert.match(problems.find((p) => p.path === "video.length").problem, /the fields are: url, uploaded_title/)
})

test("missing, mistyped and out-of-list values are each named", () => {
  const e = entry({ episode: undefined })
  delete e.episode
  e.purposes[1].purpose = "follow-on"
  e.knowledge.segments[0].label = 3
  e.coverage.level = "most"
  assert.throws(() => create(e), refusedWith("episode", "purposes[1].purpose", "knowledge.segments[0].label", "coverage.level"))
})

test("times must read and not end before they start; placements need a set and a time or the answer's words", () => {
  const e = entry()
  e.knowledge.segments[1].end = "3:00"
  e.purposes[0].segments[0].start = "1:75"
  e.knowledge.sources[0].placements.push({ start: "2:00", set: "Set G Q2" })
  e.topics[0].placements.push({ set: "Set D" })
  assert.throws(() => create(e), refusedWith("knowledge.segments[1]", "purposes[0].segments[0].start", "knowledge.sources[0].placements[1]", "topics[0].placements[2]"))
  const ok = entry()
  ok.topics[0].placements.push({ as_given: "118:29", set: "Set F Q1", note: "past the end" })
  assert.equal(create(ok).topics[0].placements[2].as_given, "118:29")
})

test("ids are unique and references resolve inside the entry", () => {
  const e = entry()
  e.purposes[0].segments[1].id = "fu-1"
  e.topics[0].placements[0].ref = "follow-ups/fu-9"
  e.purposes[2].segments[0].same_as = "review-references/rr-7"
  e.notices.push({ id: "test", kind: "scope", text: "again" })
  e.notices.push({ id: "other", kind: "caution", text: "x", list: "circle-topics" })
  e.purposes[2].duplicate_of.of = "nope"
  assert.throws(() => create(e), refusedWith("purposes[0].segments[1].id", "topics[0].placements[0].ref", "purposes[2].segments[0].same_as", "notices[1].id", "notices[2].list", "purposes[2].duplicate_of.of"))
})

test("a new entry cannot carry a person's act: verification, routes, holds, settled names", () => {
  const e = entry()
  e.knowledge.segments[0].verification = "verified"
  e.purposes[0].segments[0].routes = [{ kind: "work", ref: "x", by: "Iggy", at }]
  e.names[0].state = "confirmed"
  assert.throws(() => create(e), refusedWith("knowledge.segments[0].verification", "purposes[0].segments[0].routes", "names[0].state"))
})

test("the proposal's own rules hold: a safe title starts with the stamp", () => {
  const e = entry()
  e.proposal.safe_title = "screenwalk-2611220000-Wrong"
  assert.throws(() => create(e), refusedWith("proposal"))
  const none = entry({ proposal: {} })
  assert.throws(() => create(none), refusedWith("proposal"))
})

test("an amendment replaces parts whole, advances the revision once, and is logged", () => {
  const r = create()
  const notices = [...r.notices, { id: "correction", kind: "correction", text: "A correction, dated." }]
  const a = amendRegistration(r, { parts: { notices, basis: "A test record, amended." }, note: "The proof's amendment.", by: "Iggy", at, expectedRevision: 1 })
  assert.equal(a.revision, 2)
  assert.equal(a.notices.length, 2)
  assert.equal(a.notices[1].by, "Iggy")
  assert.equal(a.rounds[0].basis, "A test record, amended.")
  assert.deepEqual(a.amendments, [{ at, by: "Iggy", note: "The proof's amendment.", revision: 2, parts: ["notices", "basis"] }])
  assert.deepEqual(a.purposes, r.purposes)
  assert.deepEqual(toScreenwalkRegistration(JSON.parse(JSON.stringify(a))), a)
})

test("an amendment needs a note, a known part, the revision read, and passes the entry's validation", () => {
  const r = create()
  assert.throws(() => amendRegistration(r, { parts: { notices: r.notices }, note: "", by: "Iggy", at, expectedRevision: 1 }), refusedWith("note"))
  assert.throws(() => amendRegistration(r, { parts: { rounds: [] }, note: "x", by: "Iggy", at, expectedRevision: 1 }), refusedWith("rounds"))
  assert.throws(() => amendRegistration(r, { parts: { notices: r.notices }, note: "x", by: "Iggy", at, expectedRevision: 3 }), (e) => e instanceof RegistrationError && e.code === "conflict")
  const bad = [...r.notices, { id: "x", kind: "nope", text: "x" }]
  assert.throws(() => amendRegistration(r, { parts: { notices: bad }, note: "x", by: "Iggy", at, expectedRevision: 1 }), refusedWith("notices[1].kind"))
})

test("an amendment keeps a person's acts exactly and cannot forge one", () => {
  let r = create()
  r = verifyKnowledge(r, { part: "segments", index: 0, by: "Guillaume", at, against: "the video" })
  r = verifyPurposeSegment(r, { list: "follow-ups", segment: "fu-1", by: "Guillaume", at, against: "the video" })
  r = routePurposeSegment(r, { list: "follow-ups", segment: "fu-2", route: { kind: "follow-up", ref: "jgwill/Miadi#1016", by: "Guillaume", at } })
  r = holdPurposeSegment(r, { list: "review-references", segment: "rr-1", by: "Guillaume", at })
  r = settleHeardName(r, { id: "door", state: "confirmed", by: guillaume, at })
  const rev = r.revision
  const amend = (parts) => amendRegistration(r, { parts, note: "x", by: "Iggy", at, expectedRevision: rev })
  // Unchanged parts pass as they are read back.
  assert.equal(amend({ knowledge: (({ transcript, ...k }) => k)(r.knowledge), purposes: r.purposes, names: r.names }).revision, rev + 1)
  const k = structuredClone((({ transcript, ...x }) => x)(r.knowledge))
  k.segments[0].label = "Changed after a person verified it"
  assert.throws(() => amend({ knowledge: k }), refusedWith("knowledge.segments"))
  const k2 = structuredClone((({ transcript, ...x }) => x)(r.knowledge))
  k2.segments[1] = { ...k2.segments[1], verification: "verified", verified: { by: "Iggy", at, against: "nothing" } }
  assert.throws(() => amend({ knowledge: k2 }), refusedWith("knowledge.segments"))
  const p = structuredClone(r.purposes)
  p[0].segments[1].routes = []
  assert.throws(() => amend({ purposes: p }), refusedWith("purposes.follow-ups.fu-2.routes"))
  const p2 = structuredClone(r.purposes)
  p2[0].segments = p2[0].segments.filter((s) => s.id !== "fu-1")
  // Removing it breaks the topic that names it, which is refused first; without that reference, the act still holds it.
  assert.throws(() => amend({ purposes: p2 }), refusedWith("topics[0].placements[0].ref"))
  const topics = structuredClone(r.topics)
  topics[0].placements = topics[0].placements.filter((x) => x.ref !== "follow-ups/fu-1")
  assert.throws(() => amend({ purposes: p2, topics }), refusedWith("purposes.follow-ups.fu-1"))
  const p3 = structuredClone(r.purposes)
  p3[0].segments[1].routes.push({ kind: "work", ref: "x", by: "Iggy", at })
  assert.throws(() => amend({ purposes: p3 }), refusedWith("purposes.follow-ups.fu-2.routes"))
  const n = structuredClone(r.names)
  n[0] = { ...n[0], state: "unconfirmed" }
  delete n[0].confirmed
  assert.throws(() => amend({ names: n }), refusedWith("names.door"))
})

test("the names of a decided round are not amended", () => {
  let r = create()
  r = decideRegistration(r, { id: "d1", at, by: guillaume, decision: "approve" })
  assert.throws(() => amendRegistration(r, { parts: { proposal: { title: "New" } }, note: "x", by: "Iggy", at, expectedRevision: r.revision }), refusedWith("proposal"))
})

test("only a test record is removed, named by its reference at the revision read", () => {
  const r = create()
  assert.deepEqual(removalProblems(r, { expectedRevision: 1, confirm: r.reference }), [])
  assert.deepEqual(removalProblems(r, { expectedRevision: 2, confirm: "x" }).map((p) => p.path), ["expected_revision", "confirm"])
  const real = create(entry({ test: undefined }))
  assert.deepEqual(removalProblems(real, { expectedRevision: 1, confirm: real.reference }).map((p) => p.path), ["test"])
})

test("the door describes itself from the spec it checks", () => {
  const d = entryDescription()
  assert.equal(d.fields.entry.screenwalk.required, true)
  assert.deepEqual(d.fields.purpose_list.purpose.values.slice(0, 2), ["follow-up", "talking-circle"])
  assert.ok(d.fields.purpose_segment.routes.act)
  assert.deepEqual(d.amend_parts, AMEND_PARTS)
})
