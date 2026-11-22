// Version 2 of the screenwalk registration: non-linear placements, topics, notices, relations, names as heard,
// coverage, duplicates, owner and left-open fields, routing state, re-supply, and the migration of a version 1 record
// (Guillaume's ruling of 2026-11-21). Ref: jgwill/Miadi#1016.
import assert from "node:assert/strict"
import test from "node:test"
import {
  SCREENWALK_REGISTRATION_SCHEMA,
  addHeardName,
  addNotice,
  addPlacement,
  addPurposeList,
  addRelation,
  addSegmentation,
  addTopic,
  addTopicPlacement,
  holdPurposeSegment,
  itemAt,
  markDuplicate,
  markSupplied,
  migrateRegistration,
  momentIndex,
  nameMatches,
  purposeAnswered,
  registerScreenwalk,
  registrationBrief,
  registrationCounts,
  requestResupply,
  routePurposeSegment,
  routingState,
  RegistrationError,
  setCoverage,
  setPromptState,
  setSegmentFields,
  settleHeardName,
  standingNotices,
  toScreenwalkRegistration,
  topicsPlacedApart,
  withdrawNotice,
} from "../dist/index.js"

const mia = { kind: "agent", name: "Mia" }
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:1" }
const at = "2026-11-22T02:00:00-05:00"
const refused = (code) => (e) => e instanceof RegistrationError && e.code === code

function walk() {
  let r = registerScreenwalk({
    screenwalk: "2611211121",
    episode: "2026-11-14-episode-257-shared-spark",
    at,
    by: mia,
    video: { url: "https://www.youtube.com/watch?v=7w9w31ELcyw", uploaded_title: "screenwalk-2611211121", duration: "45:01" },
    proposal: { safe_title: "screenwalk-2611211121-MeetingPartOne" },
    knowledge: {
      segments: [
        { start: "0:00", end: "20:00", label: "Opening", verification: "unverified" },
        { start: "20:00", end: "38:00", label: "Agents", verification: "unverified" },
      ],
      observations: [
        { kind: "concepts", at: "33:48", text: "Agent Cargo", verification: "unverified" },
        { kind: "caution", text: "Overview ends at 38:00", verification: "unverified" },
      ],
      prompts: [
        { type: "segments", asks: "Set A: overview segments", text_used: "described" },
        { type: "follow-ups", asks: "Set B Q1: follow-ups", text_used: "described" },
        { type: "review-references", asks: "Set D", text_used: "described" },
        { type: "edit-cuts", asks: "Set E", text_used: "described" },
      ],
    },
  })
  r = addPurposeList(r, { id: "follow-ups", purpose: "follow-up", label: "Follow-ups", by: "Mia", at, segments: [
    { id: "fu-1", start: "35:30", end: "36:00", label: "Agent Cargo", note: "Development task for the system lead. Also at 2:40.", verification: "unverified" },
    { id: "fu-2", start: "10:00", end: "10:30", label: "Mail", verification: "unverified" },
  ] })
  r = addPurposeList(r, { id: "review-references", purpose: "review-reference", label: "Review references", by: "Mia", at, segments: [
    { id: "rr-1", start: "35:30", end: "36:00", label: "Agent Cargo", verification: "unverified" },
  ] })
  r = addPurposeList(r, { id: "edit-cuts", purpose: "edit-cut", label: "Edit cuts", by: "Mia", at, segments: [
    { id: "ec-1", start: "35:30", end: "36:00", label: "Agent Cargo", verification: "unverified" },
  ] })
  return r
}

test("a version 1 file reads as version 2 with its new parts empty", () => {
  const v1 = JSON.parse(JSON.stringify(walk()))
  v1.schema = "miadi.screenwalk-registration/1"
  for (const k of ["notices", "relations", "names", "topics", "resupply"]) delete v1[k]
  const r = toScreenwalkRegistration(v1)
  assert.equal(r.schema, SCREENWALK_REGISTRATION_SCHEMA)
  assert.deepEqual([r.notices, r.relations, r.names, r.topics, r.resupply], [[], [], [], [], []])
  assert.equal(r.coverage, undefined)
  assert.equal(r.purposes.length, 3)
})

test("an item carries several timeframes, each with the set that gave it, and its own stays", () => {
  let r = addPlacement(walk(), { ref: "follow-ups/fu-1", placement: { start: "2:40", end: "2:40", set: "Set B Q1" } })
  r = addPlacement(r, { ref: "observations/0", placement: { as_given: "118:29–120:42", set: "Set F Q1", note: "past the end of the video" } })
  const fu = itemAt(r, "follow-ups/fu-1").item
  assert.equal(fu.start, "35:30")
  assert.deepEqual(fu.placements, [{ start: "2:40", end: "2:40", set: "Set B Q1" }])
  assert.equal(r.knowledge.observations[0].placements[0].start, undefined)
  assert.equal(r.knowledge.observations[0].placements[0].as_given, "118:29–120:42")
  assert.throws(() => addPlacement(r, { ref: "follow-ups/fu-1", placement: { start: "1:00", end: "1:10" } }), refused("invalid"))
  assert.throws(() => addPlacement(r, { ref: "follow-ups/nope", placement: { start: "1:00", end: "1:10", set: "x" } }), refused("invalid"))
})

test("a topic placed at different times by different answers keeps every placement", () => {
  const r = addTopic(walk(), {
    id: "agent-cargo",
    label: "Agent Cargo",
    by: "Mia",
    at,
    placements: [
      { start: "35:30", end: "36:00", set: "Set B Q1", ref: "follow-ups/fu-1" },
      { start: "35:30", end: "36:00", set: "Set D", ref: "review-references/rr-1" },
      { start: "35:30", end: "36:00", set: "Set E", ref: "edit-cuts/ec-1" },
      { start: "33:48", end: "33:48", set: "Set F Q1", ref: "observations/0" },
    ],
  })
  assert.equal(r.topics[0].placements.length, 4)
  assert.deepEqual(topicsPlacedApart(r).map((t) => t.id), ["agent-cargo"])
  assert.throws(() => addTopic(r, { id: "agent-cargo", label: "x", by: "Mia", at, placements: [{ start: "1:00", end: "1:00", set: "x" }] }), refused("conflict"))
  assert.throws(() => addTopic(r, { id: "other", label: "x", by: "Mia", at, placements: [{ start: "1:00", end: "1:00", set: "x", ref: "sources/9" }] }), refused("invalid"))
  const more = addTopicPlacement(r, { topic: "agent-cargo", placement: { start: "36:10", end: "36:20", set: "Set C" } })
  assert.equal(more.topics[0].placements.length, 5)
})

test("the moment index puts every item sharing a timeframe on one row, and an item on each of its rows", () => {
  const r = addPlacement(walk(), { ref: "follow-ups/fu-1", placement: { start: "2:40", end: "2:40", set: "Set B Q1" } })
  const rows = momentIndex(r)
  const cargo = rows.find((m) => m.start === "35:30" && m.end === "36:00")
  assert.deepEqual(cargo.entries.map((e) => e.ref), ["follow-ups/fu-1", "review-references/rr-1", "edit-cuts/ec-1"])
  assert.ok(rows.some((m) => m.start === "2:40" && m.entries.some((e) => e.ref === "follow-ups/fu-1")))
  assert.ok(rows.some((m) => m.start === "33:48" && m.entries[0].kind === "observation"))
  const starts = rows.map((m) => m.start)
  assert.equal(starts[0], "0:00")
  assert.ok(starts.indexOf("2:40") < starts.indexOf("10:00"))
})

test("a second complete segmentation is held beside the first", () => {
  const r = addSegmentation(walk(), { id: "first-run", label: "the first Blue run", set: "segments (first run)", by: "Iggy", at, segments: [{ start: "0:00", end: "45:01", label: "All", verification: "unverified" }] })
  assert.equal(r.knowledge.segments.length, 2)
  assert.equal(r.knowledge.segmentations[0].segments.length, 1)
  assert.ok(momentIndex(r).some((m) => m.end === "45:01" && m.entries[0].ref === "segmentations/first-run/0"))
  assert.equal(registrationCounts(r).checked.segments.total, 3)
})

test("notices stand above the record, the whole record's first, until withdrawn", () => {
  let r = addNotice(walk(), { id: "list-caution", kind: "caution", text: "This list is anchored early", list: "follow-ups", by: "Iggy", at })
  r = addNotice(r, { id: "correction", kind: "correction", text: "Consent is in place", by: "Guillaume", at })
  assert.deepEqual(standingNotices(r).map((n) => n.id), ["correction", "list-caution"])
  assert.throws(() => addNotice(r, { id: "x", kind: "caution", text: "x", list: "nope", by: "Iggy", at }), refused("invalid"))
  r = withdrawNotice(r, { id: "list-caution", by: "Guillaume", at })
  assert.deepEqual(standingNotices(r).map((n) => n.id), ["correction"])
  assert.equal(r.notices.length, 2)
})

test("relations are typed, one per kind and target, never to itself", () => {
  let r = addRelation(walk(), { id: "perplexity", kind: "correlates", target: "2611211119-Perplexity-handle-001", label: "Perplexity handle", by: "Iggy", at })
  r = addRelation(r, { id: "about-577", kind: "subject", target: "miadi-chronicle://577", by: "Iggy", at })
  assert.equal(r.relations.length, 2)
  assert.throws(() => addRelation(r, { id: "again", kind: "subject", target: "miadi-chronicle://577", by: "Iggy", at }), refused("conflict"))
  assert.throws(() => addRelation(r, { id: "self", kind: "reviews", target: r.reference, by: "Iggy", at }), refused("invalid"))
  assert.throws(() => addRelation(r, { id: "bad", kind: "mentions", target: "x", by: "Iggy", at }), refused("invalid"))
})

test("a name as heard is held with its likely name, found by either, and settled by a person", () => {
  let r = addHeardName(walk(), { id: "jericho", heard: "Jericho", likely: "Jerry (Gérico)", likely_by: "Iggy's sheet", where: ["follow-ups/fu-2"], by: "Mia", at })
  assert.equal(r.names[0].state, "unconfirmed")
  assert.ok(nameMatches(r.names[0], "gerico"))
  assert.ok(nameMatches(r.names[0], "JERICHO"))
  assert.ok(!nameMatches(r.names[0], "Iggy"))
  assert.throws(() => settleHeardName(r, { id: "jericho", state: "confirmed", by: mia, at }), refused("invalid"))
  const confirmed = settleHeardName(r, { id: "jericho", state: "confirmed", by: guillaume, at })
  assert.equal(confirmed.names[0].confirmed.name, "Jerry (Gérico)")
  assert.throws(() => settleHeardName(r, { id: "jericho", state: "corrected", by: guillaume, at }), refused("invalid"))
  const corrected = settleHeardName(r, { id: "jericho", state: "corrected", name: "Gérico", by: guillaume, at })
  assert.equal(corrected.names[0].confirmed.name, "Gérico")
  r = addHeardName(r, { id: "bimadza", heard: "Bimadza", by: "Mia", at })
  assert.throws(() => settleHeardName(r, { id: "bimadza", state: "confirmed", by: guillaume, at }), refused("invalid"))
  assert.equal(registrationCounts(r).names.unsettled, 2)
})

test("a list that repeats another wholly says the purpose was not answered", () => {
  const r = markDuplicate(walk(), { list: "edit-cuts", of: "review-references", extent: "identical", by: "Iggy", at, same: [{ segment: "ec-1", as: "review-references/rr-1" }] })
  const cuts = r.purposes.find((l) => l.id === "edit-cuts")
  assert.equal(purposeAnswered(cuts), false)
  assert.equal(cuts.segments[0].same_as, "review-references/rr-1")
  assert.equal(registrationCounts(r).routing.repeats, 1)
  assert.match(registrationBrief(r), /Repeats the list review-references, wholly: this purpose was not answered/)
  assert.throws(() => markDuplicate(r, { list: "edit-cuts", of: "edit-cuts", extent: "partial", by: "Iggy", at }), refused("invalid"))
})

test("owner and what is left open are fields; a hold and a route give the routing state", () => {
  let r = setSegmentFields(walk(), { list: "follow-ups", segment: "fu-1", owner: { name: "the system lead", by: "Gemini" }, left_open: "Its ingestion" })
  const fu = r.purposes[0].segments[0]
  assert.deepEqual(fu.owner, { name: "the system lead", by: "Gemini" })
  assert.equal(fu.left_open, "Its ingestion")
  assert.equal(routingState(fu), "awaiting")
  r = holdPurposeSegment(r, { list: "follow-ups", segment: "fu-1", by: "Guillaume", at, note: "after the meeting" })
  assert.equal(routingState(r.purposes[0].segments[0]), "held")
  r = routePurposeSegment(r, { list: "follow-ups", segment: "fu-1", route: { kind: "follow-up", ref: "jgwill/Miadi#1067", by: "Guillaume", at } })
  assert.equal(routingState(r.purposes[0].segments[0]), "routed")
  const counts = registrationCounts(r)
  assert.deepEqual(counts.routing, { awaiting: 3, routed: 1, held: 0, repeats: 0 })
  assert.deepEqual(counts.checked.purpose_items, { checked: 0, total: 4 })
})

test("which question sets ran, how far they reach, and how thin the registration is", () => {
  let r = setPromptState(walk(), { type: "segments", set: "Set A", state: "answered", covers: { start: "0:00", end: "38:00" }, note: "stops at 38:00 of 45:01" })
  r = setPromptState(r, { type: "edit-cuts", set: "Set E", state: "repeats", note: "identical to Set D" })
  assert.throws(() => setPromptState(r, { type: "nope", state: "failed" }), refused("invalid"))
  r = setCoverage(r, { level: "partial", note: "The overview stops at 38:00.", by: "Mia", at })
  assert.equal(r.coverage.level, "partial")
  const brief = registrationBrief(r)
  assert.match(brief, /Questioning: Partial/)
  assert.match(brief, /Set A, segments: .*answered, reaching 0:00–38:00: stops at 38:00 of 45:01/)
})

test("what is asked again of the questioning stays open until supplied", () => {
  let r = requestResupply(walk(), { id: "overview-end", ask: "Re-ask Set A for 38:00–45:01", sets: ["Set A"], by: "Mia", at })
  assert.equal(registrationCounts(r).resupply.open, 1)
  assert.match(registrationBrief(r), /asked again of the questioning \(Set A\): Re-ask Set A/)
  r = markSupplied(r, { id: "overview-end", by: "Iggy", at })
  assert.equal(registrationCounts(r).resupply.open, 0)
  assert.throws(() => markSupplied(r, { id: "overview-end", by: "Iggy", at }), refused("conflict"))
})

test("a purpose list may not take a knowledge part's name as its id", () => {
  assert.throws(() => addPurposeList(walk(), { id: "segments", purpose: "other", label: "x", by: "Mia", at, segments: [] }), refused("invalid"))
})

test("a migration plan applies as one change, moves exact words into fields, and runs once", () => {
  const base = walk()
  const plan = {
    note: "v1 to v2",
    segments: [{ list: "follow-ups", segment: "fu-1", owner: { name: "the system lead", by: "Gemini" }, strip: ["Also at 2:40."] }],
    placements: [{ ref: "follow-ups/fu-1", placement: { start: "2:40", end: "2:40", set: "Set B Q1" } }],
    drop_observations: [1],
    notices: [{ id: "overview", kind: "coverage", text: "Overview ends at 38:00" }],
    relations: [{ id: "perplexity", kind: "correlates", target: "2611211119-Perplexity-handle-001" }],
    names: [{ id: "saint", heard: "Saint", likely: "Synth", where: ["follow-ups/fu-2"] }],
    topics: [{ id: "agent-cargo", label: "Agent Cargo", placements: [{ start: "33:48", end: "33:48", set: "Set F Q1", ref: "observations/0" }, { start: "35:30", end: "36:00", set: "Set B Q1", ref: "follow-ups/fu-1" }] }],
    resupply: [{ id: "overview-end", ask: "Re-ask Set A for 38:00–45:01", sets: ["Set A"] }],
    prompts: [{ type: "segments", set: "Set A", state: "answered", covers: { start: "0:00", end: "38:00" } }],
    duplicates: [{ list: "edit-cuts", of: "review-references", extent: "identical", same: [{ segment: "ec-1", as: "review-references/rr-1" }] }],
    coverage: { level: "partial", note: "Overview stops at 38:00." },
  }
  const r = migrateRegistration(base, plan, { by: "Mia", at, expectedRevision: base.revision })
  assert.equal(r.revision, base.revision + 1)
  assert.equal(r.schema_history.length, 1)
  assert.equal(r.schema_history[0].to, SCREENWALK_REGISTRATION_SCHEMA)
  const fu = r.purposes[0].segments[0]
  assert.equal(fu.note, "Development task for the system lead.")
  assert.equal(fu.owner.name, "the system lead")
  assert.equal(r.knowledge.observations.length, 1)
  assert.equal(r.notices[0].by, "Mia")
  assert.equal(r.topics[0].placements.length, 2)
  assert.equal(r.coverage.level, "partial")
  assert.equal(purposeAnswered(r.purposes[2]), false)
  assert.equal(toScreenwalkRegistration(JSON.parse(JSON.stringify(r))).schema_history.length, 1)
  assert.throws(() => migrateRegistration(r, plan, { by: "Mia", at }), refused("conflict"))
  assert.throws(() => migrateRegistration(base, { ...plan, segments: [{ list: "follow-ups", segment: "fu-1", strip: ["not in the note"] }] }, { by: "Mia", at }), refused("invalid"))
  assert.throws(() => migrateRegistration(base, { note: "" }, { by: "Mia", at }), refused("invalid"))
  assert.throws(() => migrateRegistration(base, plan, { by: "Mia", at, expectedRevision: base.revision - 1 }), refused("conflict"))
  // The record read back from JSON is the record written.
  assert.deepEqual(toScreenwalkRegistration(JSON.parse(JSON.stringify(r))), r)
})

test("a migration moves a list's whole-list caution into a notice that names the list, word for word", () => {
  let base = walk()
  base = { ...base, purposes: base.purposes.map((l) => (l.id === "follow-ups" ? { ...l, note: "CAUTION: anchored at 0:03" } : l)) }
  const r = migrateRegistration(base, { note: "v2", notices: [{ id: "anchored", kind: "caution", list: "follow-ups", from_list_note: true }] }, { by: "Mia", at })
  assert.equal(r.notices[0].text, "CAUTION: anchored at 0:03")
  assert.equal(r.notices[0].list, "follow-ups")
  assert.equal(r.purposes[0].note, undefined)
  assert.throws(() => migrateRegistration(walk(), { note: "v2", notices: [{ id: "x", kind: "caution", list: "unfinished", from_list_note: true }] }, { by: "Mia", at }), refused("invalid"))
})

test("a migration moves a list's note that it repeats another answer into the duplicate mark", () => {
  let base = walk()
  base = { ...base, purposes: base.purposes.map((l) => (l.id === "edit-cuts" ? { ...l, note: "CAUTION: identical to the review references" } : l)) }
  const r = migrateRegistration(base, { note: "v2", duplicates: [{ list: "edit-cuts", of: "review-references", extent: "identical", from_list_note: true }] }, { by: "Mia", at })
  const cuts = r.purposes.find((l) => l.id === "edit-cuts")
  assert.equal(cuts.duplicate_of.note, "CAUTION: identical to the review references")
  assert.equal(cuts.note, undefined)
})

test("the brief leads with what to read first, then relations and names", () => {
  let r = addNotice(walk(), { id: "correction", kind: "correction", text: "Consent is in place", by: "Guillaume", at })
  r = addRelation(r, { id: "reviews", kind: "reviews", target: "miadi-screenwalk:2611211121-x", by: "Iggy", at })
  r = addHeardName(r, { id: "saint", heard: "Saint", likely: "Synth", by: "Mia", at })
  const brief = registrationBrief(r)
  assert.ok(brief.indexOf("## Read first") < brief.indexOf("## Relations"))
  assert.match(brief, /correction: Consent is in place \(Guillaume, 2026-11-22\)/)
  assert.match(brief, /reviews miadi-screenwalk:2611211121-x/)
  assert.match(brief, /“Saint” is likely Synth \(not confirmed\)/)
  assert.match(brief, /## Other readings\n- concepts at 33:48: Agent Cargo/)
})
