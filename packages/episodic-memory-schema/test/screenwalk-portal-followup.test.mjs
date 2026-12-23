// Iggy's Portal, the FollowUp lifecycle (jgwill/Miadi#1241): a FollowUp is born from a cited source; an inference is a
// candidate until a named confirmation; claiming is a timestamped, releasable act distinct from the name in the walk;
// contributed is not completion; verified names a verifier distinct from the contributor (or says it is the same) and a
// method; done rests on an evidence link; a block links a Discovery and resolving it unblocks, on both histories;
// declined needs a reason, superseded a link, reopened keeps the history; the stale flag reads its interval from the
// server's setting. From Guillaume's decision of 2026-12-21 on (jgwill/Miadi#1323), a walk's follow-ups are born with
// its registration, all candidates, and a person promotes one with `confirm`. The take-up model's answer and a person's
// ruling on it are two events of the log that change no state.
import assert from "node:assert/strict"
import test from "node:test"
import {
  FOLLOWUPS_BORN_AT_REGISTRATION,
  FOLLOWUP_STALE,
  bearAtRegistration,
  bornAtRegistration,
  bornFollowUp,
  capacityOf,
  captureDiscovery,
  discoveriesOf,
  discoveryAct,
  followUpAct,
  followUpsOf,
  groupFollowUps,
  seedFollowUps,
  takeUpCounts,
  takeUpRead,
  unblockOnResolve,
  unbornSegments,
} from "../dist/index.js"

const mia = { kind: "agent", name: "Mia", id: "node:human:mia" }
const iggy = { kind: "agent", name: "Iggy", id: "node:human:iggy" }
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:g" }
const ctx = (by, at, extra = {}) => ({ at, by, capacity: capacityOf({ capacity: "Factory-mandated: #1241 build" }), ...extra })

const registration = {
  screenwalk: "2612040600",
  revision: 1,
  purposes: [
    {
      id: "follow-ups",
      purpose: "follow-up",
      segments: [
        { id: "fu-1", start: "0:44:26", end: "0:46:54", label: "Write the document defining the interlocutrice", owner: { name: "Mia" } },
        { id: "fu-2", start: "0:31:32", end: "0:39:14", label: "Define the 'antelutric' role further", owner: { name: "JGWill" } },
      ],
    },
    { id: "unfinished", purpose: "unfinished", segments: [{ id: "un-1", start: "0:00:46", end: "0:31:31", label: "The potential applications of the interlocutrice" }] },
  ],
  knowledge: { questions: [{ text: "What is the role of an interlocutrice?" }] },
}

const apply = (log, step) => [...log, ...(Array.isArray(step) ? step : step.events ?? [step])]

test("seeding a follow-up purpose list: each segment born open, its owner kept as named in the walk, nobody claimed", () => {
  const born = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  assert.deepEqual(born.map((e) => e.followup), ["fu-1", "fu-2"])
  assert.deepEqual(born.map((e) => e.seq), [1, 2])
  const [f1] = followUpsOf(born, "2612040600")
  assert.equal(f1.state, "open")
  assert.deepEqual(f1.named_in_walk, { name: "Mia" })
  assert.equal(f1.claimed_by, null)
  assert.deepEqual(f1.source, { kind: "segment", revision: 1, purpose: "follow-ups", segment: "fu-1", start: "0:44:26", end: "0:46:54", cited: "Write the document defining the interlocutrice" })
  assert.equal(f1.kind, "action")
  assert.equal(seedFollowUps(born, registration, "follow-ups", ctx(mia, "2026-12-08T23:01:00Z")).length, 0, "a second seed adds nothing")
  assert.throws(() => seedFollowUps([], registration, "nope", ctx(mia, "2026-12-08T23:00:00Z")), /No purpose list nope/)
})

test("no citation, not a FollowUp; an inference is a candidate until a named confirmation; a person's named addition is open", () => {
  assert.throws(() => bornFollowUp([], registration, { source: { kind: "segment", purpose: "follow-ups", segment: "fu-9" } }, ctx(mia, "2026-12-08T23:00:00Z")), /no citation/)
  assert.throws(() => bornFollowUp([], registration, { text: "something" }, ctx(mia, "2026-12-08T23:00:00Z")), /source.kind/)
  const un = bornFollowUp([], registration, { source: { kind: "segment", purpose: "unfinished", segment: "un-1" } }, ctx(mia, "2026-12-08T23:00:00Z"))
  assert.equal(un.data.state, "candidate")
  const q = bornFollowUp([un], registration, { source: { kind: "question", question: 1 } }, ctx(mia, "2026-12-08T23:00:00Z"))
  assert.equal(q.followup, "f-1")
  assert.equal(q.data.state, "candidate")
  assert.equal(q.data.kind, "research-question")
  assert.throws(() => followUpAct([un, q], "un-1", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z")), (e) => e.code === "conflict")
  const confirmed = followUpAct([un, q], "un-1", { act: "confirm" }, ctx(guillaume, "2026-12-08T23:02:00Z"))
  const after = followUpsOf(apply([un, q], confirmed)).find((f) => f.id === "un-1")
  assert.equal(after.state, "open")
  assert.equal(after.confirmed.by.name, "Guillaume")
  assert.throws(() => bornFollowUp([], registration, { source: { kind: "addition", said_by: "Guillaume" }, text: "x" }, ctx(mia, "2026-12-08T23:00:00Z")), /where/)
  const add = bornFollowUp([], registration, { source: { kind: "addition", said_by: "Guillaume", where: "Episode 592's circle, 2026-12-08" }, text: "Mark fu-1 done when the document exists" }, ctx(mia, "2026-12-08T23:00:00Z"))
  assert.equal(add.data.state, "open")
  assert.throws(() => bornFollowUp(seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z")), registration, { source: { kind: "segment", purpose: "follow-ups", segment: "fu-1" } }, ctx(mia, "2026-12-08T23:00:00Z")), (e) => e.code === "conflict")
})

test("claim, start, contribute with evidence: contributed is not completion; verify names a method and a verifier distinct from the contributor; done rests on evidence", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(iggy, "2026-12-08T23:00:00Z"))
  log = apply(log, followUpAct(log, "fu-1", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z")))
  assert.throws(() => followUpAct(log, "fu-1", { act: "start" }, ctx(iggy, "2026-12-08T23:02:00Z")), /claimed by Mia/)
  log = apply(log, followUpAct(log, "fu-1", { act: "start" }, ctx(mia, "2026-12-08T23:02:00Z")))
  assert.throws(() => followUpAct(log, "fu-1", { act: "contribute" }, ctx(mia, "2026-12-08T23:03:00Z")), /evidence/)
  assert.throws(() => followUpAct(log, "fu-1", { act: "contribute", evidence: [{ kind: "youtube", ref: "https://youtu.be/x" }] }, ctx(mia, "2026-12-08T23:03:00Z")), /read_back/)
  log = apply(log, followUpAct(log, "fu-1", { act: "contribute", evidence: [{ kind: "file", ref: "workspace/interlocutrice-definition.md" }] }, ctx(mia, "2026-12-08T23:03:00Z")))
  let f = followUpsOf(log).find((x) => x.id === "fu-1")
  assert.equal(f.state, "contributed")
  assert.equal(f.done, null)
  assert.throws(() => followUpAct(log, "fu-1", { act: "done" }, ctx(iggy, "2026-12-08T23:04:00Z")), /verified/)
  assert.throws(() => followUpAct(log, "fu-1", { act: "verify", method: "file-check" }, ctx(mia, "2026-12-08T23:04:00Z")), /same_as_contributor/)
  assert.throws(() => followUpAct(log, "fu-1", { act: "verify", method: "vibes" }, ctx(iggy, "2026-12-08T23:04:00Z")), /method/)
  log = apply(log, followUpAct(log, "fu-1", { act: "verify", method: "file-check", note: "read whole" }, ctx(iggy, "2026-12-08T23:04:00Z")))
  log = apply(log, followUpAct(log, "fu-1", { act: "done" }, ctx(iggy, "2026-12-08T23:05:00Z")))
  f = followUpsOf(log).find((x) => x.id === "fu-1")
  assert.equal(f.state, "done")
  assert.equal(f.verification.verifier.name, "Iggy")
  assert.equal(f.verification.same_as_contributor, false)
  assert.equal(f.done.by.name, "Iggy")
  assert.equal(f.done.at, "2026-12-08T23:05:00Z")
  assert.equal(f.done.evidence[0].ref, "workspace/interlocutrice-definition.md")
  assert.deepEqual(f.history.map((e) => e.event), ["born", "claimed", "started", "contributed", "verified", "done"])
})

test("a verifier who is the contributor says so", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  log = apply(log, followUpAct(log, "fu-2", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z")))
  log = apply(log, followUpAct(log, "fu-2", { act: "contribute", evidence: { kind: "issue", ref: "jgwill/Miadi#1241" } }, ctx(mia, "2026-12-08T23:02:00Z")))
  log = apply(log, followUpAct(log, "fu-2", { act: "verify", method: "registry-read-back", same_as_contributor: true }, ctx(mia, "2026-12-08T23:03:00Z")))
  assert.equal(followUpsOf(log).find((x) => x.id === "fu-2").verification.same_as_contributor, true)
})

test("release returns the claim; another agent cannot release it, a steward can", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  log = apply(log, followUpAct(log, "fu-2", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z")))
  assert.throws(() => followUpAct(log, "fu-2", { act: "claim" }, ctx(iggy, "2026-12-08T23:02:00Z")), (e) => e.code === "conflict")
  assert.throws(() => followUpAct(log, "fu-2", { act: "release" }, ctx(iggy, "2026-12-08T23:02:00Z")), /claimed by Mia/)
  log = apply(log, followUpAct(log, "fu-2", { act: "release", reason: "handing over" }, ctx(iggy, "2026-12-08T23:02:00Z"), { steward: true }))
  const f = followUpsOf(log).find((x) => x.id === "fu-2")
  assert.equal(f.state, "open")
  assert.equal(f.claimed_by, null)
})

test("blocked links a Discovery, on both histories; resolving the discovery unblocks it back to where it was", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  log = apply(log, followUpAct(log, "fu-2", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z")))
  let dlog = [captureDiscovery([], registration, { kind: "name-unsettled", wanted_action: "settle 'antelutric'", tried: "the transcript", answered: "heard, not settled" }, ctx(iggy, "2026-12-04T16:10:00Z"))]
  assert.throws(() => followUpAct(log, "fu-2", { act: "block" }, ctx(mia, "2026-12-08T23:02:00Z"), { discoveries: dlog }), /links the Discovery/)
  assert.throws(() => followUpAct(log, "fu-2", { act: "block", discoveries: ["d-7"] }, ctx(mia, "2026-12-08T23:02:00Z"), { discoveries: dlog }), /No discovery d-7/)
  const blocked = followUpAct(log, "fu-2", { act: "block", discoveries: ["d-1"] }, ctx(mia, "2026-12-08T23:02:00Z"), { discoveries: dlog })
  log = apply(log, blocked.events)
  dlog = [...dlog, ...blocked.discoveryEvents]
  assert.equal(followUpsOf(log).find((x) => x.id === "fu-2").state, "blocked")
  assert.deepEqual(followUpsOf(log).find((x) => x.id === "fu-2").blocked_by, ["d-1"])
  assert.deepEqual(discoveriesOf(dlog)[0].blocks, ["fu-2"])

  const resolved = discoveryAct(dlog, "d-1", { act: "resolve", link: "Guillaume named it in Episode 592's circle" }, ctx(guillaume, "2026-12-09T10:00:00Z"))
  dlog = [...dlog, resolved]
  const cascade = unblockOnResolve(log, dlog, "d-1", ctx(guillaume, "2026-12-09T10:00:00Z"))
  log = apply(log, cascade.events)
  dlog = [...dlog, ...cascade.discoveryEvents]
  const f = followUpsOf(log).find((x) => x.id === "fu-2")
  assert.equal(f.state, "claimed", "back to where it was before the block")
  assert.deepEqual(f.blocked_by, [])
  assert.equal(f.history.at(-1).event, "unblocked")
  assert.deepEqual(discoveriesOf(dlog)[0].unblocked, ["fu-2"])
  assert.equal(discoveriesOf(dlog)[0].history.at(-1).event, "unblocked")
  assert.throws(() => followUpAct(log, "fu-2", { act: "block", discoveries: ["d-1"] }, ctx(mia, "2026-12-09T10:01:00Z"), { discoveries: dlog }), /resolved/)
})

test("declined needs a reason and a decider, superseded a link, reopened keeps the history", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  assert.throws(() => followUpAct(log, "fu-1", { act: "decline" }, ctx(guillaume, "2026-12-08T23:01:00Z")), /reason/)
  log = apply(log, followUpAct(log, "fu-1", { act: "decline", reason: "covered by the spec update" }, ctx(guillaume, "2026-12-08T23:01:00Z")))
  assert.equal(followUpsOf(log)[0].declined.decider.name, "Guillaume")
  assert.throws(() => followUpAct(log, "fu-2", { act: "supersede" }, ctx(guillaume, "2026-12-08T23:02:00Z")), /link/)
  log = apply(log, followUpAct(log, "fu-2", { act: "supersede", link: "fu-1" }, ctx(guillaume, "2026-12-08T23:02:00Z")))
  log = apply(log, followUpAct(log, "fu-1", { act: "reopen", reason: "the spec update did not cover it" }, ctx(guillaume, "2026-12-08T23:03:00Z")))
  const f = followUpsOf(log)[0]
  assert.equal(f.state, "reopened")
  assert.equal(f.reopened, 1)
  assert.equal(f.declined, null)
  assert.deepEqual(f.history.map((e) => e.event), ["born", "declined", "reopened"])
  log = apply(log, followUpAct(log, "fu-1", { act: "claim" }, ctx(mia, "2026-12-08T23:04:00Z")))
  assert.equal(followUpsOf(log)[0].state, "claimed")
})

test("grouped as the Portal presents them; the stale flag reads the server's interval, 14 days as confirmed", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-11-01T00:00:00Z"))
  log = apply(log, followUpAct(log, "fu-2", { act: "claim" }, ctx(mia, "2026-11-01T00:01:00Z")))
  const list = followUpsOf(log)
  const unset = groupFollowUps(list, { now: "2026-12-08T00:00:00Z", staleDays: null })
  assert.deepEqual(unset.stale, { ...FOLLOWUP_STALE })
  assert.equal(unset.stale.state, "unset")
  assert.equal(unset.stale.confirmed_days, 14)
  assert.deepEqual(unset.groups.map((g) => [g.key, g.items.map((f) => f.id)]), [["needs-attention", ["fu-1"]], ["in-hand", ["fu-2"]], ["blocked", []], ["done", []], ["closed", []]])
  assert.equal("stale" in unset.groups[0].items[0], false, "no flag shown where the setting is absent")
  const confirmed = groupFollowUps(list, { now: "2026-12-08T00:00:00Z", staleDays: 14 })
  assert.equal(confirmed.stale.state, "in-effect")
  assert.equal(confirmed.groups[0].items[0].stale, true)
  assert.equal(confirmed.groups[1].items[0].stale, false, "a claimed follow-up is never stale")
  const at = (now) => groupFollowUps(list, { now, staleDays: 14 }).groups[0].items[0].stale
  assert.equal(at("2026-11-15T00:00:00Z"), false, "fourteen days to the minute is not past the interval")
  assert.equal(at("2026-11-15T00:00:01Z"), true)
})

const since = { ...registration, registered: { at: "2026-12-22T03:00:00.000Z" } }

test("a walk registered from the decision on: every follow-up and unfinished segment is born with it, all candidates, nobody claimed", () => {
  const born = bearAtRegistration([], since, ctx(iggy, "2026-12-22T03:00:00Z"), "registration")
  assert.deepEqual(born.map((e) => [e.seq, e.followup, e.data.state, e.data.brought_by]), [[1, "fu-1", "candidate", "registration"], [2, "fu-2", "candidate", "registration"], [3, "un-1", "candidate", "registration"]])
  const [f1] = followUpsOf(born)
  assert.deepEqual(f1.named_in_walk, { name: "Mia" })
  assert.equal(f1.claimed_by, null)
  assert.equal(f1.source.cited, "Write the document defining the interlocutrice")
  assert.deepEqual(unbornSegments(born, since), [], "nothing waits for a birth by an act")
  assert.equal(bearAtRegistration(born, since, ctx(iggy, "2026-12-22T03:01:00Z"), "amendment").length, 0, "a second pass adds nothing")
  assert.throws(() => followUpAct(born, "fu-1", { act: "claim" }, ctx(mia, "2026-12-22T03:02:00Z")), (e) => e.code === "conflict", "a candidate is not claimed")
})

test("one act promotes a candidate to an open follow-up, and names who promoted it", () => {
  let log = bearAtRegistration([], since, ctx(iggy, "2026-12-22T03:00:00Z"), "registration")
  log = apply(log, followUpAct(log, "fu-1", { act: "confirm" }, ctx(guillaume, "2026-12-22T09:00:00Z")))
  const f = followUpsOf(log)
  assert.deepEqual(f.map((x) => [x.id, x.state]), [["fu-1", "open"], ["fu-2", "candidate"], ["un-1", "candidate"]])
  assert.equal(f[0].confirmed.by.name, "Guillaume")
  assert.throws(() => followUpAct(log, "fu-1", { act: "confirm" }, ctx(iggy, "2026-12-22T09:01:00Z")), (e) => e.code === "conflict")
})

test("a segment an amendment adds is born a candidate too; one born already, or taken by another list, keeps nothing out", () => {
  const born = bearAtRegistration([], since, ctx(iggy, "2026-12-22T03:00:00Z"), "registration")
  const amended = { ...since, revision: 2, purposes: [{ ...since.purposes[0], segments: [...since.purposes[0].segments, { id: "fu-3", label: "Added later" }] }, since.purposes[1], { id: "unfinished-2", purpose: "unfinished", segments: [{ id: "un-1", label: "The same id in another list" }] }] }
  const more = bearAtRegistration(born, amended, ctx(iggy, "2026-12-23T03:00:00Z"), "amendment")
  assert.deepEqual(more.map((e) => [e.seq, e.followup, e.data.state, e.data.source.revision, e.data.brought_by]), [[4, "fu-3", "candidate", 2, "amendment"], [5, "f-1", "candidate", 2, "amendment"]])
  assert.equal(more[1].data.source.segment, "un-1", "the citation stays the segment's own")
})

test("a list that repeats another whole bears nothing of its own; an owed birth by an act is a candidate too", () => {
  const repeated = { ...since, purposes: [...since.purposes, { id: "again", purpose: "follow-up", duplicate_of: { of: "follow-ups", extent: "identical" }, segments: [{ id: "a-1", label: "Repeated" }] }] }
  assert.deepEqual(bearAtRegistration([], repeated, ctx(iggy, "2026-12-22T03:00:00Z"), "registration").map((e) => e.followup), ["fu-1", "fu-2", "un-1"])
  assert.deepEqual(seedFollowUps([], since, "follow-ups", ctx(iggy, "2026-12-22T03:00:00Z")).map((e) => e.data.state), ["candidate", "candidate"])
})

test("a walk registered before the decision is left as it is: nothing is born by itself, and its stated follow-ups are born open by an act", () => {
  for (const at of ["2026-12-17T19:39:00.000Z", "2026-12-21T19:32:58.842Z", undefined]) {
    const before = { ...registration, ...(at ? { registered: { at } } : {}) }
    assert.equal(bornAtRegistration(before), false)
    assert.deepEqual(bearAtRegistration([], before, ctx(iggy, "2026-12-23T03:00:00Z"), "amendment"), [])
    assert.equal(unbornSegments([], before).length, 2, "they are still offered to a birth by an act")
    assert.deepEqual(seedFollowUps([], before, "follow-ups", ctx(iggy, "2026-12-23T03:00:00Z")).map((e) => e.data.state), ["open", "open"])
  }
  assert.equal(bornAtRegistration({ registered: { at: FOLLOWUPS_BORN_AT_REGISTRATION.since } }), true)
})

test("an act on a log that moved since it was read is a conflict", () => {
  const log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-08T23:00:00Z"))
  assert.throws(() => followUpAct(log, "fu-1", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z", { expected_seq: 1 })), (e) => e.code === "conflict")
  assert.equal(followUpAct(log, "fu-1", { act: "claim" }, ctx(mia, "2026-12-08T23:01:00Z", { expected_seq: 2 })).events[0].seq, 3)
})

const answer = (outcome, decision_id, extra = {}) => ({ outcome, rule: 5, because: "the result is clear", decision_id, model: { name: "FollowUpTakeUp", version: "0.1.0", sha256: "a".repeat(64) }, ...extra })
const machine = { kind: "agent", name: "Miadi Factory" }

test("the take-up model's answer is kept on a candidate, changes no state, and a second run hides nothing", () => {
  let log = bearAtRegistration([], since, ctx(iggy, "2026-12-23T07:00:00Z"), "registration")
  assert.deepEqual(followUpsOf(log)[0].take_up, { standing: null, readings: [], rulings: [] })
  assert.deepEqual(takeUpCounts(followUpsOf(log)), { read: [], unread: ["fu-1", "fu-2", "un-1"] })
  log = apply(log, takeUpRead(log, "fu-1", answer("agent_now", "futu-1", { records: ["jgwill/Miadi#1185"] }), ctx(machine, "2026-12-23T07:00:10Z")))
  log = apply(log, takeUpRead(log, "un-1", answer("not_a_task", "futu-2"), ctx(machine, "2026-12-23T07:00:11Z")))
  let f = followUpsOf(log)
  assert.deepEqual(f.map((x) => x.state), ["candidate", "candidate", "candidate"])
  assert.deepEqual(f[0].take_up.standing, { outcome: "agent_now", from: "reading" })
  assert.equal(f[0].take_up.readings[0].model.version, "0.1.0")
  assert.deepEqual(f.map((x) => x.take_up.readings[0]?.records), [["jgwill/Miadi#1185"], undefined, undefined])
  assert.deepEqual(takeUpCounts(f), { read: [{ outcome: "agent_now", n: 1 }, { outcome: "not_a_task", n: 1 }], unread: ["fu-2"] })
  log = apply(log, takeUpRead(log, "fu-1", answer("person_first", "futu-3"), ctx(machine, "2026-12-23T08:00:00Z")))
  f = followUpsOf(log)
  assert.deepEqual(f[0].take_up.readings.map((r) => r.outcome), ["agent_now", "person_first"])
  assert.equal(f[0].take_up.standing.outcome, "person_first")
  assert.throws(() => takeUpRead(log, "fu-1", answer("agent_now", "futu-3"), ctx(machine, "2026-12-23T08:01:00Z")), (e) => e.code === "conflict")
  assert.throws(() => takeUpRead(log, "fu-1", answer("maybe", "futu-4"), ctx(machine, "2026-12-23T08:01:00Z")), (e) => e.code === "invalid")
  assert.throws(() => takeUpRead([], "fu-1", answer("agent_now", "futu-4"), ctx(machine, "2026-12-23T08:01:00Z")), (e) => e.code === "not_found", "a walk removed while the model read takes no answer")
})

test("a person says the answer is wrong, in their words: the ruling stands over it and over a later run", () => {
  let log = bearAtRegistration([], since, ctx(iggy, "2026-12-23T07:00:00Z"), "registration")
  const rule = { act: "rule", outcome: "person_first", words: "The pages belong to a published book." }
  assert.throws(() => followUpAct(log, "fu-1", rule, ctx(guillaume, "2026-12-23T07:00:05Z")), (e) => e.code === "conflict", "no answer yet, nothing to correct")
  log = apply(log, takeUpRead(log, "fu-1", answer("agent_now", "futu-1"), ctx(machine, "2026-12-23T07:00:10Z")))
  assert.throws(() => followUpAct(log, "fu-1", rule, ctx(mia, "2026-12-23T07:01:00Z")), (e) => e.code === "conflict", "a ruling is a person's")
  assert.throws(() => followUpAct(log, "fu-1", { ...rule, words: " " }, ctx(guillaume, "2026-12-23T07:01:00Z")), (e) => e.code === "invalid")
  assert.throws(() => followUpAct(log, "fu-1", { ...rule, decision_id: "futu-9" }, ctx(guillaume, "2026-12-23T07:01:00Z")), (e) => e.code === "invalid")
  log = apply(log, followUpAct(log, "fu-1", rule, ctx(guillaume, "2026-12-23T07:01:00Z")))
  log = apply(log, takeUpRead(log, "fu-1", answer("agent_now", "futu-2"), ctx(machine, "2026-12-23T08:00:00Z")))
  const [f] = followUpsOf(log)
  assert.equal(f.state, "candidate")
  assert.deepEqual(f.take_up.standing, { outcome: "person_first", from: "ruling" })
  assert.deepEqual([f.take_up.rulings[0].words, f.take_up.rulings[0].decision_id, f.take_up.rulings[0].by.name], ["The pages belong to a published book.", "futu-1", "Guillaume"])
  assert.equal(f.take_up.readings.length, 2)
})

test("where the model reads a walk's candidates, an agent promotes only what an agent can take; a person promotes any", () => {
  let log = bearAtRegistration([], since, ctx(iggy, "2026-12-23T07:00:00Z"), "registration")
  const at = (by) => ctx(by, "2026-12-23T07:02:00Z")
  const decides = { takeUpDecides: true }
  assert.throws(() => followUpAct(log, "fu-1", { act: "confirm" }, at(mia), decides), (e) => e.code === "conflict" && /not read it yet/.test(e.message))
  log = apply(log, takeUpRead(log, "fu-1", answer("agent_now", "futu-1"), ctx(machine, "2026-12-23T07:00:10Z")))
  log = apply(log, takeUpRead(log, "fu-2", answer("person_first", "futu-2"), ctx(machine, "2026-12-23T07:00:11Z")))
  assert.throws(() => followUpAct(log, "fu-2", { act: "confirm" }, at(mia), decides), (e) => e.code === "conflict" && /A person comes first/.test(e.message))
  assert.equal(followUpAct(log, "fu-1", { act: "confirm" }, at(mia), decides).events[0].event, "confirmed")
  assert.equal(followUpAct(log, "fu-2", { act: "confirm" }, at(guillaume), decides).events[0].event, "confirmed")
  assert.equal(followUpAct(log, "fu-2", { act: "confirm" }, at(mia)).events[0].event, "confirmed", "a walk the model does not read stays as it was")
})

test("the model's own answer is no event of the work: it does not clear a stale flag", () => {
  let log = seedFollowUps([], registration, "follow-ups", ctx(mia, "2026-12-01T00:00:00Z"))
  log = apply(log, takeUpRead(log, "fu-1", answer("agent_now", "futu-1"), ctx(machine, "2026-12-20T00:00:00Z")))
  const g = groupFollowUps(followUpsOf(log), { now: "2026-12-23T00:00:00Z", staleDays: 14 })
  assert.deepEqual(g.groups[0].items.map((f) => f.stale), [true, true])
})
