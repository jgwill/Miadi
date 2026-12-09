// Iggy's Portal, its event feed (jgwill/Miadi#1244): the registration, its follow-ups and its discoveries as one
// stream of typed events with stable ids, read with an opaque cursor that misses nothing and repeats nothing, and the
// Atom rendering of the same events with the same ids.
import assert from "node:assert/strict"
import test from "node:test"
import {
  FEED_EVENT_TYPES,
  FEED_TYPES_WAITING,
  FeedError,
  capacityOf,
  captureDiscovery,
  bornFollowUp,
  decodeFeedCursor,
  discoveryAct,
  feedLimit,
  feedTypes,
  followUpAct,
  portalAtom,
  portalFeed,
  seedFollowUps,
} from "../dist/index.js"

const iggy = { kind: "agent", name: "Iggy", id: "node:agent:iggy" }
const mia = { kind: "agent", name: "Mia", id: "node:human:mia" }
const guillaume = { kind: "person", name: "Guillaume", id: "node:human:guillaume" }
const ctx = (by, at, capacity = { capacity: "registering agent", mandate_source: "Blue responsibility" }) => ({ at, by, capacity: capacityOf(capacity) })

function registration(extra = {}) {
  return {
    schema: "miadi.screenwalk-registration/2",
    screenwalk: "2612040600",
    reference: "miadi-screenwalk:2612040600",
    episode: "2026-11-14-episode-257-shared-spark",
    revision: 1,
    status: "needs_review",
    registered: { at: "2026-12-04T16:10:17.431Z", by: iggy },
    rounds: [{ round: 1, at: "2026-12-04T16:10:17.431Z", by: iggy, proposal: { title: "Naming the Interlocutrice" }, submitted: true, state: "open" }],
    decisions: [],
    testimonies: [],
    knowledge: { questions: [{ text: "Who speaks on behalf of whom?" }] },
    purposes: [
      {
        id: "follow-ups",
        purpose: "follow-up",
        segments: [
          { id: "fu-1", label: "Write the interlocutrice document", start: "0:44:26", end: "0:46:54", owner: { name: "Mia" } },
          { id: "fu-2", label: "Send the walk to Jerry", owner: { name: "JGWill" } },
        ],
      },
    ],
    ...extra,
  }
}

/** A walk with its two logs, built through the portal's own acts. */
function pilotWalk() {
  const reg = registration()
  const f = seedFollowUps([], reg, "follow-ups", ctx(mia, "2026-12-09T02:42:17Z"))
  const d1 = captureDiscovery([], reg, { wanted_action: "launch the spec-update session", tried: "prepared it", answered: "held: awaiting Guillaume's word", kind: "cannot-do", discovered_by: { name: "Iggy", kind: "agent" } }, ctx(mia, "2026-12-09T02:42:20Z"))
  const block = followUpAct(f, "fu-2", { act: "block", discoveries: ["d-1"] }, ctx(mia, "2026-12-09T02:42:23Z"), { discoveries: [d1] })
  const followups = [...f, ...block.events]
  const discoveries = [d1, ...block.discoveryEvents]
  const claim = followUpAct(followups, "fu-1", { act: "claim" }, ctx(mia, "2026-12-09T03:00:00Z", { capacity: "Factory-mandated agent", mandate_source: "jgwill/Miadi#1244" }))
  followups.push(...claim.events)
  return { registration: reg, title: "Naming the Interlocutrice", followups, discoveries }
}

test("every source becomes a typed event with an id under the walk's reference, the same id on every read", () => {
  const walk = pilotWalk()
  const feed = portalFeed([walk])
  const ids = feed.events.map((e) => e.id)
  assert.deepEqual(ids, [
    "miadi-screenwalk:2612040600@r1",
    "miadi-screenwalk:2612040600/followup/fu-1@1",
    "miadi-screenwalk:2612040600/followup/fu-2@2",
    "miadi-screenwalk:2612040600/discovery/d-1@1",
    "miadi-screenwalk:2612040600/discovery/d-1@2",
    "miadi-screenwalk:2612040600/followup/fu-2@3",
    "miadi-screenwalk:2612040600/followup/fu-1@4",
  ])
  assert.deepEqual(feed.events.map((e) => e.type), ["registration.created", "followup.born", "followup.born", "discovery.filed", "discovery.linked", "followup.blocked", "followup.claimed"])
  for (const e of feed.events) assert.ok(FEED_EVENT_TYPES.includes(e.type), e.type)
  assert.deepEqual(portalFeed([walk]).events.map((e) => e.id), ids, "a second read gives the same ids")
  const created = feed.events[0]
  assert.equal(created.revision, 1)
  assert.deepEqual(created.by, iggy)
  assert.equal(created.data.round.proposal.title, "Naming the Interlocutrice")
  const filed = feed.events[3]
  assert.equal(filed.revision, 1)
  assert.match(filed.summary, /^d-1 filed \(cannot-do\) by Mia, discovered by Iggy; wanted: launch the spec-update session/)
  assert.equal(feed.walks[0].id, "miadi-screenwalk:2612040600@r1")
  assert.equal(feed.walks[0].updated, "2026-12-09T03:00:00Z")
})

test("an agent can answer from the feed alone: who registered, who claims, in which capacity, what evidence closed it", () => {
  const walk = pilotWalk()
  let f = walk.followups
  const push = (r) => {
    f = [...f, ...r.events]
  }
  push(followUpAct(f, "fu-1", { act: "contribute", evidence: [{ kind: "pr", ref: "jgwill/Miadi#1251" }] }, ctx(mia, "2026-12-09T04:00:00Z")))
  push(followUpAct(f, "fu-1", { act: "verify", method: "registry-read-back" }, ctx(guillaume, "2026-12-09T05:00:00Z", null)))
  push(followUpAct(f, "fu-1", { act: "done", evidence: [{ kind: "commit", ref: "abc1234" }] }, ctx(guillaume, "2026-12-09T05:01:00Z", null)))
  const feed = portalFeed([{ ...walk, followups: f }])
  const byType = (t) => feed.events.filter((e) => e.type === t)
  assert.equal(byType("registration.created")[0].by.name, "Iggy")
  const claimed = byType("followup.claimed")[0]
  assert.equal(claimed.by.name, "Mia")
  assert.deepEqual(claimed.capacity, { capacity: "Factory-mandated agent", mandate_source: "jgwill/Miadi#1244" })
  assert.match(byType("followup.contributed")[0].summary, /waiting for a verifier; evidence: pr jgwill\/Miadi#1251/)
  const verified = byType("followup.verified")[0]
  assert.equal(verified.by.name, "Guillaume")
  assert.deepEqual(verified.capacity, { capacity: "unstated" }, "a label not given stays unstated, visibly")
  assert.deepEqual(byType("followup.done")[0].data.evidence, [{ kind: "commit", ref: "abc1234" }])
  assert.equal(byType("registration.created")[0].capacity, null, "the registry records no capacity for its own acts")
})

test("the cursor gives what came after it and nothing twice; an event written late with an earlier time is still given", () => {
  const walk = pilotWalk()
  const first = portalFeed([walk])
  assert.equal(first.more, false)
  assert.equal(portalFeed([walk], { since: first.cursor }).count, 0)
  // A discovery event written after the claim, but stamped before it (another clock, another process).
  const late = discoveryAct(walk.discoveries, "d-1", { act: "note", text: "Guillaume asked to wait" }, ctx(iggy, "2026-12-09T02:50:00Z"))
  const next = portalFeed([{ ...walk, discoveries: [...walk.discoveries, late] }], { since: first.cursor })
  assert.deepEqual(next.events.map((e) => e.id), ["miadi-screenwalk:2612040600/discovery/d-1@3"])
  assert.equal(next.events[0].type, "discovery.noted")
  assert.equal(portalFeed([{ ...walk, discoveries: [...walk.discoveries, late] }], { since: next.cursor }).count, 0)
})

test("pages of a limit add up to the whole stream, in order, with no event twice", () => {
  const walk = pilotWalk()
  const other = { registration: registration({ screenwalk: "2612050900", reference: "miadi-screenwalk:2612050900", registered: { at: "2026-12-05T09:00:00Z", by: iggy }, rounds: [{ round: 1, at: "2026-12-05T09:00:00Z", by: iggy, proposal: {}, submitted: true, state: "open" }] }), followups: [], discoveries: [] }
  const whole = portalFeed([walk, other]).events.map((e) => e.id)
  assert.equal(whole.length, 8)
  assert.equal(whole[1], "miadi-screenwalk:2612050900@r1", "two walks merge by time")
  const paged = []
  let since = null
  for (let i = 0; i < 10; i++) {
    const page = portalFeed([walk, other], { since, limit: 3 })
    paged.push(...page.events.map((e) => e.id))
    since = page.cursor
    if (!page.more) break
  }
  assert.deepEqual(paged, whole)
})

test("a type filter gives only those types and the cursor passes over the rest", () => {
  const walk = pilotWalk()
  const only = portalFeed([walk], { types: ["followup.*"] })
  assert.deepEqual([...new Set(only.events.map((e) => e.type))], ["followup.born", "followup.blocked", "followup.claimed"])
  assert.equal(portalFeed([walk], { since: only.cursor }).count, 0, "the events passed over count as read")
  assert.deepEqual(portalFeed([walk], { types: ["discovery.filed", "registration.created"] }).events.map((e) => e.type), ["registration.created", "discovery.filed"])
  assert.deepEqual(feedTypes("followup.*, discovery.filed"), ["followup.*", "discovery.filed"])
  assert.equal(feedTypes(""), null)
  assert.throws(() => feedTypes("followup"), FeedError)
  assert.throws(() => feedLimit("0"), FeedError)
  assert.throws(() => feedLimit("5000"), FeedError)
  assert.equal(feedLimit(null), 200)
})

test("a cursor the feed did not give is refused", () => {
  assert.throws(() => decodeFeedCursor("hello"), FeedError)
  assert.throws(() => decodeFeedCursor("c1.!!"), FeedError)
  assert.throws(() => portalFeed([pilotWalk()], { since: "c1.eyJ3IjpbXX0" }), FeedError)
  assert.equal(decodeFeedCursor(null).size, 0)
})

test("rounds, decisions, testimonies and entry-door amendments are events of the record; an amendment is a new revision id", () => {
  const reg = registration({
    revision: 4,
    rounds: [
      { round: 1, at: "2026-12-04T16:10:17Z", by: iggy, proposal: { title: "First" }, submitted: true, state: "rejected" },
      { round: 2, at: "2026-12-05T10:00:00Z", by: iggy, proposal: { title: "Second" }, submitted: true, state: "approved" },
    ],
    decisions: [
      { id: "dec-1", at: "2026-12-05T09:00:00Z", round: 1, by: guillaume, decision: "reject", note: "Say who speaks" },
      { id: "dec-2", at: "2026-12-05T11:00:00Z", round: 2, by: guillaume, decision: "approve" },
    ],
    testimonies: [{ id: "tes-1", at: "2026-12-05T08:59:00Z", by: guillaume, round: 1, kind: "audio", file: "captures/screenwalk-2612040600/testimony/tes-1.m4a", mime: "audio/mp4", bytes: 10, sha256: "x", seconds: 44.6 }],
    amendments: [{ at: "2026-12-06T12:00:00Z", by: "Iggy", note: "stages corrected", revision: 4, parts: ["stages"] }],
  })
  const feed = portalFeed([{ registration: reg, followups: [], discoveries: [] }])
  assert.deepEqual(feed.events.map((e) => [e.type, e.id]), [
    ["registration.created", "miadi-screenwalk:2612040600@r1"],
    ["testimony.added", "miadi-screenwalk:2612040600/testimony/tes-1"],
    ["registration.decided", "miadi-screenwalk:2612040600/decision/dec-1"],
    ["registration.proposed", "miadi-screenwalk:2612040600/round/2"],
    ["registration.decided", "miadi-screenwalk:2612040600/decision/dec-2"],
    ["registration.amended", "miadi-screenwalk:2612040600@r4"],
  ])
  assert.equal(feed.events[1].summary, "Guillaume recorded audio (45 s) about round 1")
  assert.equal(feed.events[2].summary, "Round 1 rejected by Guillaume: Say who speaks")
  assert.deepEqual(feed.events[5].by, { name: "Iggy" }, "the record keeps an amendment's author as a name only, and so does the feed")
  assert.equal(feed.walks[0].id, "miadi-screenwalk:2612040600@r4")
})

test("the types the issue names whose source is not on main are listed as waiting, not left out silently", () => {
  const feed = portalFeed([])
  assert.deepEqual(feed.waiting.map((w) => w.type), ["spoken-report.added", "short.registered"])
  assert.equal(FEED_TYPES_WAITING[0].waits_on, "jgwill/Miadi#1240")
  assert.equal(feed.count, 0)
})

test("Atom carries the same ids newest first, the record as it stands as its own entry, and escapes what it quotes", () => {
  const walk = pilotWalk()
  walk.discoveries = [...walk.discoveries, discoveryAct(walk.discoveries, "d-1", { act: "note", text: "a <b> & \"c\"" }, ctx(iggy, "2026-12-09T03:30:00Z"))]
  walk.registration = { ...walk.registration, revision: 2 }
  const xml = portalAtom(
    { id: "miadi-screenwalk:2612040600/feed", title: "Screenwalk 2612040600", self: "https://example.test/screenwalks/2612040600/feed.atom", page: "https://example.test/screenwalks/2612040600", events: "https://example.test/api/screenwalks/registrations/2612040600/events", now: "2026-12-09T10:00:00Z" },
    [walk],
    { base: "https://example.test" },
  )
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">'))
  const ids = [...xml.matchAll(/<entry>\n    <id>([^<]+)<\/id>/g)].map((m) => m[1])
  const json = portalFeed([walk]).events.map((e) => e.id)
  assert.deepEqual(new Set(ids), new Set([...json, "miadi-screenwalk:2612040600@r2"]))
  assert.equal(ids.length, new Set(ids).size, "no id twice")
  assert.equal(ids[0], "miadi-screenwalk:2612040600/discovery/d-1@3", "newest first")
  assert.match(xml, /<updated>2026-12-09T03:30:00Z<\/updated>\n  <author>/)
  assert.ok(xml.includes("a &lt;b&gt; &amp; &quot;c&quot;"))
  assert.ok(!xml.includes("a <b>"))
  assert.ok(xml.includes('<category term="followup.claimed" scheme="miadi-screenwalk:feed/type"/>'))
  assert.ok(xml.includes("capacity: Factory-mandated agent; mandate: jgwill/Miadi#1244"))
  assert.ok(xml.includes('<link rel="related" type="application/json" href="https://example.test/api/screenwalks/registrations/2612040600/followups/fu-1"/>'))
  assert.equal((xml.match(/<entry>/g) ?? []).length, (xml.match(/<\/entry>/g) ?? []).length)
  const r1 = portalAtom({ id: "x", title: "x", self: "s", page: "p", events: "e", now: "2026-12-09T10:00:00Z" }, [{ ...walk, registration: { ...walk.registration, revision: 1 } }], { base: "https://example.test" })
  assert.equal((r1.match(/<id>miadi-screenwalk:2612040600@r1<\/id>/g) ?? []).length, 1, "the record at r1 is the created event's entry, not a second one")
})
