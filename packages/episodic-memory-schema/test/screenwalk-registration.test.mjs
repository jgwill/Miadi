import assert from "node:assert/strict"
import test from "node:test"
import {
  addTestimony,
  approvedNames,
  clockSeconds,
  decideRegistration,
  openRound,
  proposeAgain,
  registerScreenwalk,
  registrationBrief,
  reviseOpenRound,
  RegistrationError,
  safeTitleProblems,
  aspectsRepeatSegments,
  addPurposeList,
  addPurposeSegment,
  routePurposeSegment,
  verifyPurposeSegment,
  segmentMoment,
  storeTranscript,
  uncheckedCount,
  toScreenwalkRegistration,
  verificationSummary,
  verifyKnowledge,
} from "../dist/index.js"

const iggy = { kind: "agent", name: "Iggy" }
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:1" }
const at = "2026-11-20T09:00:00-05:00"

function first(overrides = {}) {
  return registerScreenwalk({
    screenwalk: "2611200743-001",
    episode: "2026-11-14-episode-257-shared-spark",
    at,
    by: iggy,
    video: { url: "https://youtube.com/watch?v=EZci9dPEMLw", uploaded_title: "screenwalk-2611200743-001", duration: "20:27", uploaded_description: null, captions: "none", badges: ["made-with-ai"] },
    proposal: { safe_title: "screenwalk-2611200743-CanAIAlignWithIndigenousScience", description: "Can Artificial Intelligence Align with Indigenous Science?" },
    knowledge: {
      segments: [
        { start: "0:00", end: "8:02", label: "Introduction and research context", verification: "unverified", by: "gemini" },
        { start: "8:02", end: "10:02", label: "Indigenous science vs Western frameworks", verification: "unverified", by: "gemini" },
      ],
      sources: [{ citation: "Collin (2026)", verification: "unverified" }],
      questions: [{ text: "What if we considered data as a relative?", verification: "unverified" }],
      prompts: [{ type: "sources", asks: "Sources cited or named", text_used: "described", address: "miadi-prompt:ceremony/miadi/screenwalk/question/sources@1" }],
    },
    ...overrides,
  })
}

test("registering flags the first round for a person's review and fills the six Blue steps", () => {
  const r = first()
  assert.equal(r.status, "needs_review")
  assert.equal(r.revision, 1)
  assert.equal(r.reference, "miadi-screenwalk:2611200743-001")
  assert.equal(r.rounds.length, 1)
  assert.equal(r.stages.length, 6)
  assert.deepEqual(r.responsibility.credits, ["Screenwalk Logger", "Archive Researcher", "Production Coordinator"])
  assert.equal(r.video.uploaded_description, null)
  assert.equal(r.knowledge.transcript.state, "absent")
  assert.equal(r.knowledge.segments[0].verification, "unverified")
})

test("the first round credits the agent that proposed it, the registration the one that registered it", () => {
  const r = first({ by: { kind: "agent", name: "Mia", seat: "miadi-tmux://mia@gaia:t8" }, proposedBy: iggy })
  assert.equal(r.registered.by.name, "Mia")
  assert.equal(r.rounds[0].by.name, "Iggy")
})

test("an unsubmitted round reads as proposed and cannot be decided until submitted", () => {
  const r = first({ submit: false })
  assert.equal(r.status, "proposed")
  assert.throws(() => decideRegistration(r, { id: "d1", at, by: guillaume, decision: "approve" }), (e) => e instanceof RegistrationError && e.code === "not_open")
  const submitted = reviseOpenRound(r, { submit: true })
  assert.equal(submitted.status, "needs_review")
  assert.equal(submitted.revision, 2)
})

test("approve closes the round and gives the approved names", () => {
  const r = decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "approve", expectedRevision: 1 })
  assert.equal(r.status, "approved")
  assert.equal(r.revision, 2)
  assert.equal(approvedNames(r).safe_title, "screenwalk-2611200743-CanAIAlignWithIndigenousScience")
  assert.equal(r.stages.find((s) => s.key === "safe_title").state, "done")
  assert.throws(() => decideRegistration(r, { id: "d2", at, by: guillaume, decision: "approve" }), (e) => e.code === "not_open")
})

test("approve with changes records only the fields that changed, and the approved names carry them", () => {
  const r = decideRegistration(first(), {
    id: "d1",
    at,
    by: guillaume,
    decision: "approve_with_changes",
    changes: { safe_title: "screenwalk-2611200743-CanAIAlignWithIndigenousScience", title: "screenwalk-2611200743 | Can AI Align with Indigenous Science?" },
    note: "Add the title.",
  })
  assert.equal(r.status, "approved_with_changes")
  assert.deepEqual(r.decisions[0].changes, { title: "screenwalk-2611200743 | Can AI Align with Indigenous Science?" })
  const names = approvedNames(r)
  assert.equal(names.title, "screenwalk-2611200743 | Can AI Align with Indigenous Science?")
  assert.equal(names.description, "Can Artificial Intelligence Align with Indigenous Science?")
})

test("approve with changes refuses no change and a change that breaks the safe title", () => {
  assert.throws(() => decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "approve_with_changes", changes: {} }), (e) => e.code === "invalid")
  assert.throws(() => decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "approve_with_changes", changes: { safe_title: "screenwalk-2611200743" } }), (e) => e.code === "invalid")
})

test("reject needs words or a recording, then the re-proposal opens round 2 on the same registration", () => {
  assert.throws(() => decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "reject" }), (e) => e.code === "invalid")
  const rejected = decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "reject", note: "Name the editorial in the title." })
  assert.equal(rejected.status, "rejected")
  assert.equal(openRound(rejected), null)
  assert.equal(approvedNames(rejected), null)
  const again = proposeAgain(rejected, { at, by: iggy, proposal: { safe_title: "screenwalk-2611200743-Collin-Science-Editorial-AI-Indigenous-Science" } })
  assert.equal(again.status, "needs_review")
  assert.equal(again.rounds.length, 2)
  assert.equal(again.rounds[0].state, "rejected")
  assert.equal(again.rounds[1].basis, "Answers the rejection of round 1.")
  assert.throws(() => proposeAgain(again, { at, by: iggy, proposal: { title: "x" } }), (e) => e.code === "conflict")
})

test("a decision is a person's, and a stale revision is refused", () => {
  assert.throws(() => decideRegistration(first(), { id: "d1", at, by: iggy, decision: "approve" }), (e) => e.code === "invalid")
  assert.throws(() => decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "approve", expectedRevision: 7 }), (e) => e.code === "conflict")
})

test("a recording is kept in the testimony folder and can carry a rejection alone", () => {
  const id = "0b8e1d7c-3f00-4c8e-9a51-6a7c0e0f1a22"
  const t = { id, at, by: guillaume, round: 1, kind: "audio", file: "captures/screenwalk-2611200743-001/testimony/261120090000-guillaume.webm", mime: "audio/webm", bytes: 1234, sha256: "ab".repeat(32) }
  assert.throws(() => addTestimony(first(), { ...t, file: "elsewhere.webm" }), (e) => e.code === "invalid")
  const kept = addTestimony(first(), t)
  assert.equal(kept.testimonies.length, 1)
  const rejected = decideRegistration(kept, { id: "d1", at, by: guillaume, decision: "reject", testimonies: [id] })
  assert.deepEqual(rejected.decisions[0].testimonies, [id])
  assert.throws(() => decideRegistration(kept, { id: "d1", at, by: guillaume, decision: "reject", testimonies: ["nope"] }), (e) => e.code === "invalid")
})

test("verifying an item records who checked it against what", () => {
  const r = verifyKnowledge(first(), { part: "segments", index: 0, by: "Guillaume", at, against: "transcript-youtube.txt" })
  assert.equal(r.knowledge.segments[0].verification, "verified")
  assert.deepEqual(verificationSummary(r).segments, { verified: 1, total: 2 })
})

test("the reader keeps a written registration and drops what it cannot read", () => {
  const r = first()
  const again = toScreenwalkRegistration(JSON.parse(JSON.stringify(r)))
  assert.deepEqual(again, r)
  assert.equal(toScreenwalkRegistration({ screenwalk: "not an id" }), null)
  const loose = toScreenwalkRegistration({ ...JSON.parse(JSON.stringify(r)), knowledge: { segments: [{ start: "9:00", end: "8:00", label: "backwards" }] } })
  assert.equal(loose.knowledge.segments.length, 0)
})

test("the brief tells a model what is proposed, what is approved and what is unverified", () => {
  const brief = registrationBrief(first())
  assert.match(brief, /a proposal a person has not approved/)
  assert.match(brief, /0:00–8:02 Introduction and research context \(unverified\)/)
  assert.match(brief, /the run's own words were not kept/)
  const approved = registrationBrief(decideRegistration(first(), { id: "d1", at, by: guillaume, decision: "approve" }))
  assert.match(approved, /Use them as approved/)
})

test("clocks and safe titles", () => {
  assert.equal(clockSeconds("20:27"), 1227)
  assert.equal(clockSeconds("1:02:03"), 3723)
  assert.equal(clockSeconds("8:2"), null)
  assert.deepEqual(safeTitleProblems("screenwalk-2611200743-CanAIAlignWithIndigenousScience", "2611200743-001"), [])
  assert.equal(safeTitleProblems("screenwalk-2611200743", "2611200743-001").length, 1)
  assert.equal(safeTitleProblems("screenwalk-2611199999-x", "2611200743-001").length, 1)
})

test("a stored transcript names its file, its source and who stored it, and the brief says so", () => {
  assert.throws(() => storeTranscript(first(), { file: "elsewhere.txt", source: "YouTube captions", by: "Guillaume", at }), (e) => e.code === "invalid")
  assert.throws(() => storeTranscript(first(), { file: "captures/screenwalk-2611200743-001/transcript-261120.txt", source: " ", by: "Guillaume", at }), (e) => e.code === "invalid")
  const r = storeTranscript(first(), { file: "captures/screenwalk-2611200743-001/transcript-261120.txt", source: "YouTube captions", by: "Guillaume", at, expectedRevision: 1 })
  assert.equal(r.knowledge.transcript.state, "stored")
  assert.equal(r.knowledge.transcript.by, "Guillaume")
  assert.equal(toScreenwalkRegistration(JSON.parse(JSON.stringify(r))).knowledge.transcript.file, "captures/screenwalk-2611200743-001/transcript-261120.txt")
  assert.match(registrationBrief(r), /Transcript: stored \(YouTube captions\), in captures\/screenwalk-2611200743-001\/transcript-261120.txt/)
})

test("aspects that repeat the segments are counted once", () => {
  const r = first({
    knowledge: {
      segments: [{ start: "0:00", end: "8:02", label: "Intro", verification: "unverified" }],
      aspects: [{ aspect: "Intro", ranges: [{ start: "0:00", end: "8:02" }], verification: "unverified" }],
      sources: [{ citation: "Wilson (2008)", verification: "unverified" }],
    },
  })
  assert.equal(aspectsRepeatSegments(r), true)
  assert.equal(uncheckedCount(r), 2)
  assert.match(registrationBrief(r), /The aspects treated are the segments above, one each/)
})

const unfinished = {
  id: "unfinished",
  purpose: "unfinished",
  label: "What Guillaume starts preparing and does not finish",
  domain: "eng",
  perspective: "Guillaume's own follow-through",
  question: { asks: "Stretches where the speaker talks at length and starts preparing something without finishing it", address: "miadi-prompt:ceremony/miadi/screenwalk/question/unfinished@1" },
  note: "Timestamps unchecked against the audio.",
  by: "Iggy",
  at,
  segments: [{ id: "u1", start: "13:50", end: "15:20", label: "Starts drafting the evaluation protocol", note: "Begins listing criteria, stops at the third", unfinished: true, verification: "unverified" }],
}

test("one video holds several purpose lists, each tagged, and the same stretch can sit in more than one", () => {
  let r = addPurposeList(first(), unfinished, 1)
  r = addPurposeList(r, { id: "circle-topics", purpose: "talking-circle", label: "Topics for the Episode 257 circle", domain: "ceremony", by: "Iggy", at, segments: [{ id: "c1", start: "13:50", end: "15:20", label: "What an evaluation owes its relations" }] })
  assert.deepEqual(r.purposes.map((l) => [l.id, l.purpose, l.domain]), [["unfinished", "unfinished", "eng"], ["circle-topics", "talking-circle", "ceremony"]])
  assert.equal(r.purposes[0].segments[0].unfinished, true)
  assert.equal(segmentMoment(r, r.purposes[0].segments[0]), "miadi-screenwalk:2611200743-001@13:50-15:20")
  assert.throws(() => addPurposeList(r, unfinished), (e) => e.code === "conflict")
  assert.equal(uncheckedCount(r), 2 + 1 + 1 + 2, "the two segments, the source and the question of first(), and the two purpose segments")
  assert.deepEqual(toScreenwalkRegistration(JSON.parse(JSON.stringify(r))).purposes, r.purposes)
})

test("a purpose segment is sent on its own: delegated, opened in a circle, cited; each route is kept", () => {
  let r = addPurposeList(first(), unfinished)
  r = routePurposeSegment(r, { list: "unfinished", segment: "u1", route: { kind: "delegated", ref: "run_request:abc", by: "Guillaume", at } })
  r = routePurposeSegment(r, { list: "unfinished", segment: "u1", route: { kind: "circle", ref: "miadi-ceremony://fc30f260-f634-4e9b-bfbf-dcb2fd661b5c", by: "Guillaume", at, note: "open it with Jerry" } })
  assert.deepEqual(r.purposes[0].segments[0].routes.map((x) => x.kind), ["delegated", "circle"])
  assert.throws(() => routePurposeSegment(r, { list: "unfinished", segment: "nope", route: { kind: "work", ref: "x", by: "G", at } }), (e) => e.code === "invalid")
  assert.throws(() => routePurposeSegment(r, { list: "unfinished", segment: "u1", route: { kind: "sideways", ref: "x", by: "G", at } }), (e) => e.code === "invalid")
  r = verifyPurposeSegment(r, { list: "unfinished", segment: "u1", by: "Guillaume", at, against: "the video, watched in the page" })
  assert.equal(r.purposes[0].segments[0].verification, "verified")
  r = addPurposeSegment(r, "unfinished", { id: "u2", start: "18:00", end: "18:40", label: "Names a next step and leaves it", unfinished: true })
  assert.equal(r.purposes[0].segments.length, 2)
  const brief = registrationBrief(r, { purpose: "unfinished" })
  assert.match(brief, /## For a purpose: What Guillaume starts preparing and does not finish \(Started and not finished, eng domain, Guillaume's own follow-through\)/)
  assert.match(brief, /13:50–15:20 Starts drafting the evaluation protocol \[unfinished\/u1, miadi-screenwalk:2611200743-001@13:50-15:20\] \(verified, (?:awaiting a routing decision|routed|held), started and not finished\)/)
  assert.match(brief, /Sent: delegated run_request:abc; circle miadi-ceremony:\/\/fc30f260/)
  assert.match(brief, /Read first: Timestamps unchecked against the audio\./)
  assert.equal(r.purposes[0].note, "Timestamps unchecked against the audio.")
})
