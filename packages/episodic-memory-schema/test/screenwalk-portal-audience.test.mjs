// Iggy's Portal, audience projections (jgwill/Miadi#1243): Type A public, Type B witness, Type C contributor, each a
// view built by allow-list over one registration record. Tested with walk 2612040600 « Naming the Interlocutrice »
// itself, a walk that has a discovery and unsettled names, read from the chronicle on the host
// (MIADI_CHRONICLE_ROOT, default /srv/miadi/episodes/miadi-chronicle). The walk is never copied into this public
// repository: a host without it skips the walk's tests and runs the shape tests below them.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import {
  AUDIENCE_HELD,
  DEFAULT_AUDIENCE_LABELS,
  OUTCOME_OF,
  FOLLOWUP_STATES,
  audienceLabels,
  contributorView,
  discoveriesOf,
  followUpsOf,
  nameForms,
  parseEventLog,
  publicView,
  unsettledNamesIn,
  witnessManifest,
  witnessView,
  assetManifest,
} from "../dist/index.js"

const WALK = "2612040600"
const root = process.env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle"

function findWalk() {
  let folders = []
  try {
    folders = fs.readdirSync(root)
  } catch {
    return null
  }
  for (const f of folders) {
    const dir = path.join(root, f, "captures", "screenwalk-" + WALK)
    const file = path.join(dir, "registration.json")
    if (fs.existsSync(file)) {
      const log = (name) => (fs.existsSync(path.join(dir, name)) ? parseEventLog(fs.readFileSync(path.join(dir, name), "utf8"), name) : [])
      return { record: JSON.parse(fs.readFileSync(file, "utf8")), followupEvents: log("followups.jsonl"), discoveryEvents: log("discoveries.jsonl") }
    }
  }
  return null
}

const pilot = findWalk()
const onHost = pilot ? {} : { skip: "walk " + WALK + " is not in " + root + " on this host" }

const clone = (x) => JSON.parse(JSON.stringify(x))
const json = (x) => JSON.stringify(x)
const keysDeep = (x, out = new Set()) => {
  if (Array.isArray(x)) x.forEach((v) => keysDeep(v, out))
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) (out.add(k), keysDeep(v, out))
  return out
}

/** The gates of Type A, all open: used to show what Type A still never shows when everything else allows it. */
const OPEN = {
  a_hold: { in_effect: false, lifted: { by: "test", at: "2026-12-09T00:00:00Z" } },
  audience: { types: ["A", "B"], by: "test", at: "2026-12-09T00:00:00Z" },
  rendering: { screenwalk: WALK, by: "test", at: "2026-12-09T00:00:00Z" },
}

/** The walk as if its first round were approved: its names decided, its names still unsettled. */
function decided(record) {
  const r = clone(record)
  r.rounds[0].state = "approved"
  r.decisions = [{ id: "t", at: "2026-12-09T00:00:00Z", round: r.rounds[0].round, by: { kind: "person", name: "test" }, decision: "approve" }]
  return r
}

// ── walk 2612040600 itself ──────────────────────────────────────────────────────────────────────────────────

test("2612040600 has what the projections must keep apart: a discovery, unsettled names, SharedSpark hunting notes", onHost, () => {
  const discoveries = discoveriesOf(pilot.discoveryEvents, WALK)
  assert.ok(discoveries.length >= 1, "a discovery")
  assert.ok(pilot.record.names.some((n) => n.state === "unconfirmed"), "an unsettled name")
  assert.ok(pilot.record.relations.some((r) => /sharedspark/i.test(r.id + r.label)), "a SharedSpark hunting note")
})

test("Type A of 2612040600 publishes nothing while A-HOLD stands, the audience is unassigned, or no rendering is decided", onHost, () => {
  const r = pilot.record
  const none = publicView(r)
  assert.equal(none.published, false)
  assert.match(none.withheld[0], /A-HOLD/)
  assert.deepEqual(Object.keys(none).sort(), ["label", "projection", "published", "screenwalk", "withheld"])

  const unassigned = publicView(r, { a_hold: OPEN.a_hold })
  assert.equal(unassigned.published, false)
  assert.match(unassigned.withheld[0], /unassigned: do not publish/)

  const notA = publicView(r, { a_hold: OPEN.a_hold, audience: { types: ["B"], by: "t", at: "t" } })
  assert.equal(notA.published, false)

  const noDecision = publicView(r, { a_hold: OPEN.a_hold, audience: OPEN.audience })
  assert.equal(noDecision.published, false)
  assert.match(noDecision.withheld[0], /Guillaume's decision/)

  const otherWalk = publicView(r, { ...OPEN, rendering: { screenwalk: "2612040700", by: "t", at: "t" } })
  assert.equal(otherWalk.published, false, "a decision for another walk opens nothing here")

  const heldInEffect = publicView(r, { ...OPEN, a_hold: { in_effect: true, lifted: OPEN.a_hold.lifted } })
  assert.equal(heldInEffect.published, false, "A-HOLD in effect wins over a lift")
})

test("Type A of 2612040600, every gate open, never shows questioning, discoveries, follow-ups, unsettled names or SharedSpark notes", onHost, () => {
  const discoveries = discoveriesOf(pilot.discoveryEvents, WALK)
  for (const record of [pilot.record, decided(pilot.record)]) {
    const view = publicView(record, OPEN)
    assert.equal(view.published, true)
    const s = json(view).toLowerCase()
    for (const n of record.names.filter((x) => x.state === "unconfirmed")) {
      for (const f of nameForms(n)) assert.ok(!s.includes(f), "unsettled name form " + f + " is shown")
    }
    assert.ok(!s.includes("sharedspark") && !s.includes("hunting"), "SharedSpark hunting notes")
    assert.ok(!s.includes("miadi-prompt:") && !s.includes("gemini"), "questioning internals")
    for (const p of record.knowledge.prompts) assert.ok(!s.includes(p.asks.toLowerCase()), "a question set's words")
    for (const d of discoveries) {
      assert.ok(!s.includes(d.id + '"') && !s.includes(d.wanted_action.toLowerCase()) && !s.includes(d.tried.toLowerCase()), "a discovery")
    }
    for (const list of record.purposes.filter((l) => l.purpose !== "stated-purpose")) {
      for (const seg of list.segments) assert.ok(!s.includes(seg.label.toLowerCase()), "a non-public purpose segment: " + seg.id)
    }
    const keys = keysDeep(view)
    for (const k of ["state", "claimed_by", "routed_to", "blocked_by", "relations", "names", "knowledge", "followups", "discoveries", "coverage"]) {
      assert.ok(!keys.has(k), "key " + k)
    }
    assert.ok(!s.includes("node:"), "a wheel id")
    assert.ok(!s.includes("iggy") && !s.includes('"mia"'), "a maker's name")
    assert.deepEqual(view.purposes, [], "the stated purposes are unverified: none publishes")
  }
})

test("Type A of 2612040600 with its names decided withholds the title and description: they present an unsettled hearing", onHost, () => {
  const view = publicView(decided(pilot.record), OPEN)
  assert.equal(view.walk.title, undefined)
  assert.equal(view.walk.description, undefined)
  assert.ok(view.withheld.some((w) => /title presents a name not settled/.test(w)))
  assert.ok(view.walk.video && view.walk.video.url, "the published walk")
  assert.ok(unsettledNamesIn(pilot.record.rounds[0].proposal.title, pilot.record).length >= 1)

  const settled = decided(pilot.record)
  for (const n of settled.names) n.state = "confirmed"
  const after = publicView(settled, OPEN)
  assert.equal(after.walk.title, pilot.record.rounds[0].proposal.title, "once a person settles the names, the decided title shows")
})

test("Type B of 2612040600 is the checkable record: names with their state, verification on every item, Blue results", onHost, () => {
  const followups = followUpsOf(pilot.followupEvents, WALK)
  const view = witnessView(pilot.record, { followups })
  assert.equal(view.projection, "B")
  assert.equal(view.walk.screenwalk, WALK)
  assert.equal(view.walk.revision, pilot.record.revision)
  assert.deepEqual(view.naming.names.map((n) => n.state), pilot.record.names.map((n) => n.state), "unsettled names shown as unsettled")
  assert.equal(view.blue.stages.length, pilot.record.stages.length)
  assert.equal(view.blue.coverage.level, pilot.record.coverage.level)
  assert.equal(view.blue.questioning.length, pilot.record.knowledge.prompts.length)
  for (const s of view.knowledge.segments) assert.ok(s.verification === "verified" || s.verification === "unverified")
  for (const l of view.purposes) for (const s of l.segments) assert.ok(["routed", "held", "awaiting"].includes(s.routing))
  assert.equal(view.followups.items.length, followups.filter((f) => f.state !== "candidate").length)
  assert.equal(view.manifest.state, "held")
})

test("Type B of 2612040600 never shows its discovery, follow-up working state, routing references, wheel ids or file paths", onHost, () => {
  const followups = followUpsOf(pilot.followupEvents, WALK)
  const discoveries = discoveriesOf(pilot.discoveryEvents, WALK)
  const view = witnessView(pilot.record, { followups })
  const s = json(view)
  for (const d of discoveries) {
    assert.ok(!s.includes('"' + d.id + '"'), "discovery id " + d.id)
    assert.ok(!s.includes(d.tried) && !s.includes(d.answered), "discovery words")
  }
  const keys = keysDeep(view)
  for (const k of ["claimed_by", "routed_to", "blocked_by", "notes", "history", "capacity", "routes", "file", "sha256", "seat", "session", "extensions", "schema_history", "discoveries"]) {
    assert.ok(!keys.has(k), "key " + k)
  }
  assert.ok(!/node:(human|agent):/.test(s), "a wheel id")
  const blocked = followups.filter((f) => f.state === "blocked")
  for (const f of blocked) assert.equal(view.followups.items.find((x) => x.id === f.id).outcome, "waiting", "blocked reads waiting")
})

test("Type C of 2612040600: unconfirmed, it is Type B; confirmed, it adds the follow-ups' working form and the contributor's own part", onHost, () => {
  const followups = followUpsOf(pilot.followupEvents, WALK)
  const discoveries = discoveriesOf(pilot.discoveryEvents, WALK)
  const who = { name: "A contributor" }
  const unconfirmed = contributorView(pilot.record, { followups, contributor: who })
  assert.equal(unconfirmed.projection, "C")
  assert.equal(unconfirmed.working, null)
  assert.equal(unconfirmed.confirmed_for_walk, null)
  assert.equal(unconfirmed.capacity.token, "not asserted")
  const b = witnessView(pilot.record, { followups })
  assert.equal(json(unconfirmed.followups), json(b.followups))

  const confirmed = contributorView(pilot.record, { followups, contributor: who, confirmed: { by: "test", at: "2026-12-09T00:00:00Z" } })
  assert.equal(confirmed.working.followups.length, followups.length)
  const blocked = confirmed.working.followups.find((f) => f.state === "blocked")
  if (blocked) assert.ok(blocked.blocked_by.length >= 1, "working form keeps the block")
  const s = json(confirmed)
  for (const d of discoveries) assert.ok(!s.includes(d.tried) && !s.includes(d.answered), "discoveries stay out of Type C")
  assert.ok(!keysDeep(confirmed).has("history"), "the event log itself")
  assert.deepEqual(confirmed.own.followups, [], "nothing of this walk is theirs")
  assert.equal(confirmed.own.contributions.state, "held")
})

// ── shapes, on records made here ─────────────────────────────────────────────────────────────────────────────

const actor = (name, id) => ({ kind: "agent", name, ...(id ? { id } : {}) })
const fu = (id, state, extra = {}) => ({
  id, screenwalk: "w", text: "follow-up " + id, kind: "action", source: { kind: "segment", revision: 1, purpose: "follow-ups", segment: id },
  named_in_walk: null, state, born: { at: "t", by: actor("Mia"), capacity: { capacity: "x" } }, confirmed: null, claimed_by: null,
  routed_to: [], evidence: [], blocked_by: [], contributed: null, verification: null, done: null, declined: null, superseded: null,
  reopened: 0, notes: [], last_event_at: "t", history: [{ seq: 1 }], ...extra,
})

test("every follow-up state has a witness outcome; a candidate has none; contributed reads unverified", () => {
  for (const s of FOLLOWUP_STATES) assert.ok(s in OUTCOME_OF, s)
  assert.equal(OUTCOME_OF.candidate, null)
  assert.equal(OUTCOME_OF.contributed, "unverified")
  for (const s of ["open", "claimed", "in_progress", "blocked", "reopened"]) assert.equal(OUTCOME_OF[s], "waiting")
})

test("a follow-up born from a discovery shows neither the discovery's id nor its words to a witness or a contributor", () => {
  const f = fu("f-1", "open", { source: { kind: "discovery", revision: 1, ref: "d-7", cited: "the secret wanted action" }, blocked_by: ["d-7"] })
  const record = { screenwalk: "w", reference: "miadi-screenwalk:w", revision: 1, status: "proposed", registered: { at: "t", by: actor("Iggy", "node:agent:1") }, video: { url: "u" }, stages: [], rounds: [], decisions: [], testimonies: [], knowledge: { transcript: { state: "absent", parts: [] }, segments: [], aspects: [], sources: [], questions: [], prompts: [] }, purposes: [], notices: [], relations: [], names: [], topics: [], resupply: [], editing: { cuts: [] } }
  const b = json(witnessView(record, { followups: [f] }))
  assert.ok(!b.includes("d-7") && !b.includes("secret wanted action"))
  const c = json(contributorView(record, { followups: [f], contributor: { name: "x" } }))
  assert.ok(!c.includes("secret wanted action"))
})

test("a contributor's own part: the follow-ups they claimed, contributed or verified, matched by wheel id before name", () => {
  const record = { screenwalk: "w", knowledge: {}, purposes: [] }
  const them = actor("Ana", "node:human:ana")
  const someoneElse = actor("Ana", "node:human:other")
  const followups = [
    fu("f-1", "claimed", { claimed_by: { actor: them, at: "t", capacity: { capacity: "x" } } }),
    fu("f-2", "contributed", { contributed: { by: them, at: "t" } }),
    fu("f-3", "claimed", { claimed_by: { actor: someoneElse, at: "t", capacity: { capacity: "x" } } }),
  ]
  const view = contributorView(record, { followups, contributor: { id: "node:human:ana", name: "Ana" } })
  assert.deepEqual(view.own.followups.map((f) => [f.id, f.roles]), [["f-1", ["claimed"]], ["f-2", ["contributed"]]])
  assert.ok(!json(view.own).includes("node:"), "the contributor's own view carries no wheel id")
})

test("type labels are configurable: keys stay A, B, C, the words come from the host", () => {
  assert.deepEqual(audienceLabels(), DEFAULT_AUDIENCE_LABELS)
  const l = audienceLabels(JSON.stringify({ B: "Witnesses", Z: "ignored" }))
  assert.equal(l.B, "Witnesses")
  assert.equal(l.A, DEFAULT_AUDIENCE_LABELS.A)
  assert.equal(audienceLabels("not json").B, DEFAULT_AUDIENCE_LABELS.B)
  const record = { screenwalk: "w", knowledge: {}, purposes: [] }
  assert.equal(witnessView(record, { labels: l }).label, "Witnesses")
  assert.equal(witnessView(record, { labels: l }).projection, "B")
})

test("Type A publishes only public Shorts cleared for A, online or registered", () => {
  const record = { screenwalk: "w", video: { url: "u" }, rounds: [], decisions: [], purposes: [], names: [] }
  const shorts = [
    { id: "s1", title: "one", visibility: "public", state: "online", audience: ["A"] },
    { id: "s2", title: "two", visibility: "unlisted", state: "online", audience: ["A"] },
    { id: "s3", title: "three", visibility: "public", state: "approved", audience: ["A"] },
    { id: "s4", title: "four", visibility: "public", state: "online" },
  ]
  const view = publicView(record, { ...OPEN, rendering: { screenwalk: "w", by: "t", at: "t" }, shorts })
  assert.deepEqual(view.shorts.map((s) => s.id), ["s1"])
})

test("what waits is named with who lifts it, and nothing names a decision taken", () => {
  const ids = AUDIENCE_HELD.map((h) => h.id)
  for (const id of ["audience-questions", "membership", "public-rendering", "a-hold", "automatic-publishing", "c1-token"]) assert.ok(ids.includes(id), id)
  assert.equal(AUDIENCE_HELD.find((h) => h.id === "a-hold").lifted_by.includes("never the factory"), true)
})

test("the manifest as a witness reads it: custody, consent, clearance and requests; no seat, holder path, retrieval door or notes", () => {
  const manifest = {
    screenwalk: "w",
    revision: 1,
    assets: [
      {
        id: "video", kind: "video", kind_label: "Video", label: "the walk", origin: "registration", address: null, digest: null, digest_state: "none",
        source: { screenwalk: "w", revision: 1, cited: "video" }, version: { revision: 1, current: true },
        contributors: [{ name: "Guillaume", kind: "person", seat: "miadi-tmux://mia@gaia:secret", capacity: "speaker", agreement: "recorded" }],
        consent: { state: "recorded", agreements: [{ agreed_by: { name: "Guillaume", kind: "person" }, scopes: ["portal-listening"], audiences: ["B"], evidence: "turn x", at: "t", recorded_by: actor("Mia", "node:human:mia") }], requests: [{ id: "r1", kind: "takedown", requested_by: { name: "x" }, reason: "private reason", at: "t", recorded_by: actor("Mia"), state: "requested" }] },
        custody: { state: "asserted", label: "Asserted, not yet verified", holds: [{ provider: "host", holder: "/srv/secret/path", state: "asserted" }], count: 1, last_custody: true, reason: "r" },
        retrieval: { via: "factory", door: "/api/secret-door", rights: "x" },
        reuse: { offered: false, scopes: [], audiences: [], refused_because: ["custody is asserted"], reuses: [] },
        notes: [{ text: "a working note", at: "t", by: actor("Mia") }],
        last_seq: 3,
      },
    ],
  }
  const part = witnessManifest(manifest)
  assert.equal(part.state, "present")
  const a = part.assets[0]
  assert.equal(a.custody.state, "asserted")
  assert.equal(a.cleared_for.B, true)
  assert.equal(a.cleared_for.C, false)
  assert.equal(a.consent.requests[0].state, "requested")
  const s = json(part)
  for (const hidden of ["secret", "private reason", "a working note", "node:", "/api/"]) assert.ok(!s.includes(hidden), hidden)
  const record = { screenwalk: "w", knowledge: {}, purposes: [] }
  assert.equal(witnessView(record, { manifest: part }).manifest.state, "present")
  assert.equal(witnessView(record).manifest.state, "held")
})

test("an asset is cleared for a type only when every contributor's agreement includes it, nobody withdrew and no takedown was honoured", () => {
  const asset = (contributors, agreements, requests = []) => ({ id: "a", kind: "video", contributors, consent: { state: agreements.length ? "recorded" : "not-recorded", agreements, requests }, custody: {}, reuse: {} })
  const g = (name, audiences) => ({ agreed_by: { name }, scopes: ["portal-listening"], audiences, at: "t" })
  const two = [{ name: "Ana", agreement: "recorded" }, { name: "Ben", agreement: "recorded" }]
  assert.equal(witnessManifest({ assets: [asset(two, [g("Ana", ["B"]), g("Ben", ["B", "C"])])] }).assets[0].cleared_for.B, true)
  assert.equal(witnessManifest({ assets: [asset(two, [g("Ana", ["B"]), g("Ben", ["B", "C"])])] }).assets[0].cleared_for.C, false)
  assert.equal(witnessManifest({ assets: [asset(two, [g("Ana", ["B"])])] }).assets[0].cleared_for.B, false, "Ben has no agreement")
  assert.equal(witnessManifest({ assets: [asset([{ name: "Ana", agreement: "withdrawn" }], [g("Ana", ["B"])])] }).assets[0].cleared_for.B, false)
  assert.equal(witnessManifest({ assets: [asset([{ name: "Ana", agreement: "recorded" }], [g("Ana", ["B"])], [{ id: "r", kind: "takedown", state: "honoured", at: "t" }])] }).assets[0].cleared_for.B, false)
  assert.equal(witnessManifest({ assets: [asset([], [])] }).assets[0].cleared_for.B, false)
})

test("Type B of 2612040600 with its asset manifest: custody and clearance shown, holder paths, seats and doors not", onHost, () => {
  const manifest = assetManifest(pilot.record, [], { host: "test", now: "2026-12-09T00:00:00Z", files: {} })
  const part = witnessManifest(manifest)
  assert.equal(part.state, "present")
  assert.equal(part.assets.length, manifest.assets.length)
  for (const a of part.assets) {
    assert.ok(["verified-retrievable", "asserted", "missing"].includes(a.custody.state), a.id)
    assert.equal(a.cleared_for.B, false, "no agreement is recorded on the pilot yet: nothing is cleared")
  }
  const view = witnessView(pilot.record, { followups: followUpsOf(pilot.followupEvents, WALK), manifest: part })
  const keys = keysDeep(view.manifest)
  for (const k of ["seat", "holder", "door", "retrieval", "notes", "declared", "evidence", "recorded_by", "digest"]) assert.ok(!keys.has(k), "key " + k)
  assert.ok(!/node:(human|agent):/.test(json(view.manifest)), "a wheel id")
})
