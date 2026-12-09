// Iggy's Portal, a walk's asset manifest (jgwill/Miadi#1240): every medium a walk holds or owes, with its miadi-media:
// address when its digest is known, its source and version, its consent, and a custody state that is one of verified
// retrievable, asserted (not yet verified) or missing. Only the first may be offered for reuse, and only inside what
// every contributor agreed to. The registration stays the source; the log declares what it does not hold. No asset
// relates to Episode 257, and the manifest never names the episode that keeps the walk.
import assert from "node:assert/strict"
import test from "node:test"
import {
  AssetError,
  assetAct,
  assetManifest,
  assetOf,
  assetsAcross,
  capacityOf,
  custodyChecked,
  declareAsset,
  namesEpisode257,
} from "../dist/index.js"

const mia = { kind: "agent", name: "Mia", id: "node:human:mia" }
const iggy = { kind: "agent", name: "Iggy", id: "node:agent:iggy" }
const ctx = (by, at, extra = {}) => ({ at, by, capacity: capacityOf({ capacity: "Factory-mandated: #1240 build" }), ...extra })
const host = (files = {}) => ({ host: "gaia", now: "2026-12-09T11:00:00Z", files })
const SHA = "a".repeat(64)
const SHA2 = "b".repeat(64)

// The pilot walk's shape: revision 1, its video on YouTube, no transcript, five segments, no testimony, kept by Episode 257.
const pilot = {
  screenwalk: "2612040600",
  reference: "miadi-screenwalk:2612040600",
  episode: "2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks",
  revision: 1,
  registered: { at: "2026-12-04T16:10:17.431Z", by: { kind: "person", name: "Iggy", id: "node:agent:1795577684933:rl99h5" } },
  video: { url: "https://www.youtube.com/watch?v=yKL9ZUISccE", uploaded_title: "December 4, 2026", duration: "46:54", published_at: "2026-12-04" },
  knowledge: {
    transcript: { state: "absent", parts: [] },
    segments: [
      { start: "0:00:03", end: "0:00:45", label: "Registering tasks", verification: "unverified", by: "Gemini, Q2" },
      { start: "0:00:46", end: "0:31:31", label: "The interlocutrice role", verification: "unverified", by: "Gemini, Q2" },
      { start: "0:31:32", end: "0:39:14", label: "The antelutric proposal", verification: "unverified", by: "Gemini, Q2" },
      { start: "0:39:15", end: "0:44:25", label: "The Medicine Wheel and the register", verification: "unverified", by: "Gemini, Q2" },
      { start: "0:44:26", end: "0:46:54", label: "Writing a document", verification: "unverified", by: "Gemini, Q2" },
    ],
  },
  testimonies: [],
  relations: [{ id: "sharedspark-1", kind: "correlates", target: "miadi-chronicle://257" }],
}

// A walk with one recorded testimony and a stored transcript, kept on this host.
const withTestimony = {
  ...pilot,
  screenwalk: "2612050900",
  reference: "miadi-screenwalk:2612050900",
  testimonies: [{ id: "t1", at: "2026-12-05T10:00:00Z", by: { kind: "person", name: "Guillaume" }, round: 1, kind: "audio", file: "captures/screenwalk-2612050900/testimony/x.webm", mime: "audio/webm", bytes: 1200, sha256: SHA, seconds: 40 }],
  knowledge: { ...pilot.knowledge, transcript: { state: "stored", source: "YouTube captions", file: "captures/screenwalk-2612050900/transcript-2612051000.txt", by: "Iggy", at: "2026-12-05T10:00:00Z", parts: [] } },
}
const present = { "testimony-t1": { present: true, bytes: 1200 }, transcript: { present: true, bytes: 5000 } }

const apply = (log, event) => [...log, event]
const byId = (m, id) => m.assets.find((a) => a.id === id)

test("the pilot walk's manifest from its record alone: every asset listed with its custody state, none offered for reuse", () => {
  const m = assetManifest(pilot, [], host())
  assert.equal(m.schema, "miadi.screenwalk-asset-manifest/1")
  assert.deepEqual(m.assets.map((a) => a.id), ["video", "transcript", "segment-map", "spoken-report-r1"])
  const video = byId(m, "video")
  assert.equal(video.custody.state, "missing", "a publication surface is not a custodian")
  assert.equal(video.custody.label, "missing")
  assert.equal(video.address, null)
  assert.deepEqual(video.publication, { surface: "youtube", id: "yKL9ZUISccE", url: "https://www.youtube.com/watch?v=yKL9ZUISccE", read_back: { state: "published", at: "2026-12-04" } })
  assert.equal(video.retrieval.via, "none")
  assert.equal(byId(m, "transcript").custody.state, "missing")
  assert.match(byId(m, "transcript").custody.reason, /state absent/)
  const map = byId(m, "segment-map")
  assert.equal(map.custody.state, "verified-retrievable", "held inside the record the factory read")
  assert.equal(map.custody.holds[0].within_record, true)
  assert.deepEqual(map.retrieval, { via: "factory", door: "/api/screenwalks/registrations/2612040600", part: "knowledge.segments", rights: map.retrieval.rights })
  assert.deepEqual(map.words, { verification: "unverified", verified: 0, total: 5 })
  assert.equal(map.version.generation.by, "Gemini, Q2")
  const report = byId(m, "spoken-report-r1")
  assert.equal(report.origin, "expected")
  assert.equal(report.custody.state, "missing")
  assert.match(report.custody.reason, /agent upload door \(jgwill\/Miadi#1220\), which is held/)
  assert.deepEqual(report.contributors, [{ name: "Iggy", seat: "registering agent", agreement: "not-recorded" }])
  assert.deepEqual(m.counts, { total: 4, by_custody: { "verified-retrievable": 1, asserted: 0, missing: 3 }, reuse_offered: 0 })
  assert.ok(map.reuse.refused_because.includes("No consent is recorded for it."))
  assert.ok(map.reuse.refused_because.some((r) => /No contributor is named/.test(r)))
})

test("the manifest never names Episode 257, although the walk is kept there and correlates with it", () => {
  let log = []
  log = apply(log, declareAsset(log, pilot, { kind: "short", label: "Who I am in the T8 seat", publication: { id: "dL4SFhhxSo0" }, source: { start: "0:01:28", end: "0:01:55", parent: "video", cited: "rispecs/shorts-registration/SPEC.md §7, S1" } }, ctx(mia, "2026-12-09T10:00:00Z"), assetManifest(pilot, log, host())))
  const json = JSON.stringify(assetManifest(pilot, log, host()))
  assert.doesNotMatch(json, /episode-257|miadi-chronicle:(\/\/)?257/)
  for (const name of ["miadi-chronicle://257", "miadi-chronicle:257", "2026-11-14-episode-257-shared-spark", "257", "Episode 257"]) assert.equal(namesEpisode257(name), true, name)
  for (const name of ["miadi-chronicle://2570", "miadi-chronicle://590", "episode-2575", "a-257x"]) assert.equal(namesEpisode257(name), false, name)
})

test("declaring what the record does not hold: Shorts by their video id, a data sheet held on Iggy's side", () => {
  let log = []
  const m0 = assetManifest(pilot, log, host())
  const s1 = declareAsset(log, pilot, { kind: "short", label: "Who I am in the T8 seat", publication: { id: "dL4SFhhxSo0", read_back: { state: "public, playable", at: "2026-12-05T17:00:00Z", by: "Iggy" } }, source: { start: "0:01:28", end: "0:01:55", parent: "video", cited: "rispecs/shorts-registration/SPEC.md §7, S1" }, version: { derived_from: "video" } }, ctx(mia, "2026-12-09T10:00:00Z"), m0)
  assert.equal(s1.asset, "a-1")
  assert.equal(s1.data.ref, "miadi-short:dL4SFhhxSo0")
  log = apply(log, s1)
  const sheet = declareAsset(log, pilot, { kind: "data-sheet", label: "screenwalk-2612040600-data-sheet.md", source: { cited: "the registration's round 1 basis names it" }, custody: { provider: "host", holder: "Iggy's workspace" }, asserted_by: { name: "Iggy", kind: "agent" } }, ctx(mia, "2026-12-09T10:01:00Z"), assetManifest(pilot, log, host()))
  log = apply(log, sheet)
  const m = assetManifest(pilot, log, host())
  const short = byId(m, "a-1")
  assert.equal(short.kind, "short")
  assert.equal(short.publication.url, "https://youtube.com/shorts/dL4SFhhxSo0", "derived, never stored")
  assert.equal(log[0].data.publication.url, undefined)
  assert.equal(short.custody.state, "missing")
  assert.deepEqual(short.source, { screenwalk: "2612040600", revision: 1, start: "0:01:28", end: "0:01:55", parent: "video", cited: "rispecs/shorts-registration/SPEC.md §7, S1" })
  assert.equal(short.version.derived_from, "video")
  const ds = byId(m, "a-2")
  assert.equal(ds.custody.state, "asserted")
  assert.equal(ds.custody.label, "asserted, not yet verified")
  assert.deepEqual(ds.custody.holds, [{ provider: "host", holder: "Iggy's workspace", state: "asserted", asserted: { at: "2026-12-09T10:01:00Z", by: "Mia", asserted_by: "Iggy" } }])
  assert.equal(ds.custody.last_custody, true)
  assert.deepEqual(ds.declared.asserted_by, { name: "Iggy", kind: "agent" })
  assert.equal(ds.reuse.offered, false)
  assert.match(ds.reuse.refused_because[0], /asserted, not yet verified: only verified retrievable media may be offered for reuse/)
  // refusals
  const mm = assetManifest(pilot, log, host())
  const c = ctx(mia, "2026-12-09T10:02:00Z")
  assert.throws(() => declareAsset(log, pilot, { kind: "short", label: "again", publication: { id: "dL4SFhhxSo0" }, source: { cited: "x" } }, c, mm), (e) => e instanceof AssetError && e.code === "conflict" && /already in this walk's manifest as a-1/.test(e.message))
  assert.throws(() => declareAsset(log, pilot, { kind: "video", label: "v", source: { cited: "x" } }, c, mm), /rendered from its registration, never declared/)
  assert.throws(() => declareAsset(log, pilot, { kind: "narration", label: "n" }, c, mm), /source.cited/)
  assert.throws(() => declareAsset(log, pilot, { kind: "narration", label: "n", ref: "miadi-chronicle://257", source: { cited: "x" } }, c, mm), (e) => e.code === "conflict" && /Episode 257/.test(e.message))
  assert.throws(() => declareAsset(log, pilot, { kind: "narration", label: "n", source: { cited: "x" }, custody: { provider: "dropbox", holder: "Guillaume", url: "https://dl.dropbox.com/x" } }, c, mm), /never a URL or a path/)
  assert.throws(() => declareAsset(log, pilot, { kind: "narration", label: "n", source: { cited: "x", revision: 2 } }, c, mm), /source.revision is a revision of this registration, 1 to 1/)
  assert.throws(() => declareAsset(log, pilot, { kind: "narration", label: "n", source: { cited: "x" } }, ctx(mia, "2026-12-09T10:02:00Z", { expected_seq: 1 }), mm), /The log moved since it was read/)
})

test("a testimony the factory digested at arrival is verified retrievable while its file is there, and missing when it is not", () => {
  const m = assetManifest(withTestimony, [], host(present))
  const t = byId(m, "testimony-t1")
  assert.equal(t.address, "miadi-media:" + SHA)
  assert.equal(t.digest_state, "verified")
  assert.equal(t.custody.state, "verified-retrievable")
  assert.deepEqual(t.custody.holds[0].verified, { at: "2026-12-05T10:00:00Z", by: "the factory", method: "digest at arrival" })
  assert.deepEqual(t.retrieval, { via: "factory", door: "/api/screenwalks/registrations/2612050900/testimony/t1", rights: "a steward or a reviewer of the walk", ranges: true })
  assert.deepEqual(t.contributors, [{ name: "Guillaume", kind: "person", seat: "speaker", agreement: "not-recorded" }])
  assert.doesNotMatch(JSON.stringify(t), /captures\//, "no host path is emitted")
  const gone = byId(assetManifest(withTestimony, [], host({})), "testimony-t1")
  assert.equal(gone.custody.state, "missing")
  assert.match(gone.custody.reason, /not on gaia/)
  assert.equal(gone.retrieval.via, "none")
  const other = byId(assetManifest(withTestimony, [], host({ "testimony-t1": { present: true, bytes: 999 } })), "testimony-t1")
  assert.equal(other.custody.state, "missing")
  assert.match(other.custody.reason, /not the same recording/)
})

test("consent and reuse: refused without an agreement, offered inside it, refused outside it, held by a takedown, gone with a withdrawal", () => {
  let log = []
  const at = (n) => `2026-12-09T12:${String(n).padStart(2, "0")}:00Z`
  const m = () => assetManifest(withTestimony, log, host(present))
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "reuse", use: "episode-reuse", into: "miadi-chronicle://600" }, ctx(iggy, at(1))), (e) => e.code === "conflict" && /discoverable and not reusable for episode-reuse/.test(e.message) && /No consent is recorded/.test(e.message))
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "consent", scopes: ["episode-reuse"] }, ctx(mia, at(2))), /agreed_by/)
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "consent", agreed_by: "Guillaume", scopes: ["episode-reuse"] }, ctx(mia, at(2))), /evidence/)
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "consent", agreed_by: "Guillaume", scopes: [], evidence: "x" }, ctx(mia, at(2))), /at least one use/)
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "consent", agreed_by: { name: "Guillaume", kind: "person" }, scopes: ["portal-listening", "episode-reuse"], audiences: ["B", "C"], evidence: "ceremony turn 216699b9 in Episode 592's circle" }, ctx(mia, at(3))))
  let t = byId(m(), "testimony-t1")
  assert.equal(t.consent.state, "recorded")
  assert.equal(t.contributors[0].agreement, "recorded")
  assert.deepEqual(t.reuse, { offered: true, scopes: ["portal-listening", "episode-reuse"], audiences: ["B", "C"], refused_because: [], reuses: [] })
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "reuse", use: "short-form", into: "miadi-short:abcdefghijk" }, ctx(iggy, at(4))), /does not cover short-form/)
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "reuse", use: "episode-reuse", audience: "A", into: "miadi-chronicle://600" }, ctx(iggy, at(4))), /Audience A is not cleared/)
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "reuse", use: "episode-reuse", into: "miadi-chronicle://257" }, ctx(iggy, at(4))), /Episode 257/)
  const reused = assetAct(log, m(), "testimony-t1", { act: "reuse", use: "episode-reuse", audience: "B", into: "miadi-chronicle://600" }, ctx(iggy, at(5)))
  assert.deepEqual(reused.data, { relation: "reuses", into: "miadi-chronicle://600", use: "episode-reuse", audience: "B", screenwalk: "2612050900", revision: 1, address: "miadi-media:" + SHA })
  log = apply(log, reused)
  assert.equal(byId(m(), "testimony-t1").reuse.reuses[0].into, "miadi-chronicle://600")
  // a named contributor without an agreement holds the reuse
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "contributor", name: "Mia", kind: "agent", seat: "interviewer" }, ctx(mia, at(6))))
  t = byId(m(), "testimony-t1")
  assert.equal(t.reuse.offered, false)
  assert.ok(t.reuse.refused_because.includes("No agreement is recorded for Mia."))
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "consent", agreed_by: { name: "Mia", kind: "agent" }, scopes: ["episode-reuse"], audiences: ["B"], evidence: "Mia's turn in Episode 592's circle" }, ctx(mia, at(7))))
  t = byId(m(), "testimony-t1")
  assert.deepEqual([t.reuse.offered, t.reuse.scopes, t.reuse.audiences], [true, ["episode-reuse"], ["B"]], "what every contributor cleared")
  // a takedown request holds it; declining one needs a reason
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "request", kind: "takedown", requested_by: { name: "Guillaume", kind: "person" }, reason: "Wants to hear it again first" }, ctx(mia, at(8))))
  t = byId(m(), "testimony-t1")
  assert.equal(t.reuse.offered, false)
  assert.ok(t.reuse.refused_because.includes("A takedown is requested (r-1, by Guillaume)."))
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "settle-request", request: "r-1", outcome: "declined" }, ctx(mia, at(9))), /why it is declined/)
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "settle-request", request: "r-1", outcome: "declined", note: "He heard it and withdrew the request" }, ctx(mia, at(9))))
  assert.equal(byId(m(), "testimony-t1").reuse.offered, true)
  assert.throws(() => assetAct(log, m(), "testimony-t1", { act: "settle-request", request: "r-1", outcome: "honoured" }, ctx(mia, at(10))), /already declined/)
  // a withdrawal takes the person's agreements away
  log = apply(log, assetAct(log, m(), "testimony-t1", { act: "withdraw-consent", agreed_by: "Guillaume", reason: "Asked on 2026-12-09" }, ctx(mia, at(11))))
  t = byId(m(), "testimony-t1")
  assert.equal(t.contributors.find((c) => c.name === "Guillaume").agreement, "withdrawn")
  assert.equal(t.reuse.offered, false)
  const one = assetOf(m(), log, "testimony-t1")
  assert.deepEqual(one.history.map((e) => e.event), ["consent-recorded", "reused", "contributor-named", "consent-recorded", "requested", "request-settled", "consent-withdrawn"])
})

test("custody checks: the factory's digest verifies a stored transcript, a changed file asks for a new check, other bytes are lost", () => {
  let log = []
  const files = { ...present }
  const m = () => assetManifest(withTestimony, log, host(files))
  assert.equal(byId(m(), "transcript").custody.state, "asserted", "named by the record, not checked yet")
  assert.equal(byId(m(), "transcript").retrieval.via, "none")
  log = apply(log, custodyChecked(log, m(), "transcript", { provider: "host", holder: "gaia", found: true, sha256: SHA2, bytes: 5000 }, ctx(mia, "2026-12-09T13:00:00Z")))
  let tr = byId(m(), "transcript")
  assert.equal(tr.custody.state, "verified-retrievable")
  assert.equal(tr.address, "miadi-media:" + SHA2)
  assert.equal(tr.custody.holds[0].verified.method, "digest check")
  assert.equal(tr.retrieval.via, "factory")
  files.transcript = { present: true, bytes: 5100 }
  tr = byId(m(), "transcript")
  assert.equal(tr.custody.state, "asserted")
  assert.match(tr.custody.holds[0].note, /changed since the factory checked it \(5000 bytes then, 5100 now\)/)
  assert.equal(tr.address, null, "the old digest no longer names what is there")
  files.transcript = { present: true, bytes: 5000 }
  const lost = custodyChecked(log, m(), "transcript", { provider: "host", holder: "gaia", found: true, sha256: SHA, bytes: 5000 }, ctx(mia, "2026-12-09T13:05:00Z"))
  assert.equal(lost.event, "custody-lost")
  assert.match(lost.data.note, /are not this asset/)
  const gone = custodyChecked(log, m(), "transcript", { provider: "host", holder: "gaia", found: false }, ctx(mia, "2026-12-09T13:06:00Z"))
  assert.equal(gone.event, "custody-lost")
  // a testimony whose bytes are other bytes of the same size: the digest check outranks the size
  const other = custodyChecked(log, m(), "testimony-t1", { provider: "host", holder: "gaia", found: true, sha256: SHA2, bytes: 1200 }, ctx(mia, "2026-12-09T13:07:00Z"))
  assert.equal(other.data.found_digest, SHA2)
  log = apply(log, other)
  const t = byId(m(), "testimony-t1")
  assert.equal(t.custody.state, "missing")
  assert.match(t.custody.reason, /are not this asset/)
  assert.equal(t.address, "miadi-media:" + SHA, "its identity stays the digest it arrived with")
  log = apply(log, custodyChecked(log, m(), "testimony-t1", { provider: "host", holder: "gaia", found: true, sha256: SHA, bytes: 1200 }, ctx(mia, "2026-12-09T13:08:00Z")))
  assert.equal(byId(m(), "testimony-t1").custody.state, "verified-retrievable", "restored and checked again")
})

test("a declared asset's custody is asserted until a custodian loses it; the last custody is flagged", () => {
  let log = []
  const m = () => assetManifest(pilot, log, host())
  log = apply(log, declareAsset(log, pilot, { kind: "narration", label: "Eva Eight narration", digest: "miadi-media:" + SHA, source: { cited: "Episode 590" }, custody: [{ provider: "dropbox", holder: "Guillaume's Dropbox" }, { provider: "host", holder: "Iggy's workspace" }] }, ctx(iggy, "2026-12-09T14:00:00Z"), m()))
  let a = byId(m(), "a-1")
  assert.equal(a.address, "miadi-media:" + SHA)
  assert.equal(a.digest_state, "asserted")
  assert.deepEqual([a.custody.state, a.custody.count, a.custody.last_custody], ["asserted", 2, false])
  assert.throws(() => assetAct(log, m(), "a-1", { act: "custody-lost", provider: "r2", holder: "factory", note: "x" }, ctx(mia, "2026-12-09T14:01:00Z")), /no custody by r2 factory/)
  log = apply(log, assetAct(log, m(), "a-1", { act: "custody-lost", provider: "host", holder: "Iggy's workspace", note: "Iggy cleared her workspace" }, ctx(iggy, "2026-12-09T14:02:00Z")))
  a = byId(m(), "a-1")
  assert.deepEqual([a.custody.state, a.custody.count, a.custody.last_custody], ["asserted", 1, true])
  assert.throws(() => assetAct(log, m(), "a-1", { act: "assert-custody", provider: "r2", holder: "factory", digest: SHA2 }, ctx(mia, "2026-12-09T14:03:00Z")), /another media object/)
  assert.throws(() => assetAct(log, m(), "spoken-report-r1", { act: "consent", agreed_by: "Iggy", scopes: ["portal-listening"], evidence: "x" }, ctx(mia, "2026-12-09T14:04:00Z")), /owed and does not exist yet: declare it first/)
})

test("one spoken report per revision: declared, it fills the owed slot; a new revision owes its own and keeps the old", () => {
  let log = []
  log = apply(log, declareAsset(log, pilot, { kind: "spoken-report", label: "Iggy on revision 1", seconds: 45, source: { cited: "Episode 592's circle" }, custody: { provider: "dropbox", holder: "Iggy's Dropbox" } }, ctx(iggy, "2026-12-09T15:00:00Z"), assetManifest(pilot, log, host())))
  let m = assetManifest(pilot, log, host())
  assert.deepEqual(m.assets.filter((a) => a.kind === "spoken-report").map((a) => [a.id, a.origin, a.version.current]), [["a-1", "declared", true]])
  assert.throws(() => declareAsset(log, pilot, { kind: "spoken-report", label: "again", source: { cited: "x" } }, ctx(iggy, "2026-12-09T15:01:00Z"), m), /already has its spoken report, a-1: a new one supersedes it/)
  const rev2 = { ...pilot, revision: 2 }
  m = assetManifest(rev2, log, host())
  assert.deepEqual(m.assets.filter((a) => a.kind === "spoken-report").map((a) => [a.id, a.origin, a.version.current]), [["a-1", "declared", false], ["spoken-report-r2", "expected", true]])
})

test("discovering across walks: by kind, by custody state, reusable only", () => {
  let log = []
  log = apply(log, assetAct(log, assetManifest(withTestimony, log, host(present)), "testimony-t1", { act: "consent", agreed_by: "Guillaume", scopes: ["portal-listening"], audiences: ["B"], evidence: "his take" }, ctx(mia, "2026-12-09T16:00:00Z")))
  const manifests = [assetManifest(pilot, [], host()), assetManifest(withTestimony, log, host(present))]
  const all = assetsAcross(manifests)
  assert.equal(all.walks, 2)
  assert.equal(all.total, 9)
  assert.deepEqual(all.by_custody, { "verified-retrievable": 3, asserted: 1, missing: 5 })
  const reusable = assetsAcross(manifests, { reusable: true })
  assert.deepEqual(reusable.items.map((i) => [i.screenwalk, i.id, i.scopes]), [["2612050900", "testimony-t1", ["portal-listening"]]])
  assert.equal(assetsAcross(manifests, { audience: "A" }).total, 0)
  assert.equal(assetsAcross(manifests, { kind: "segment-map" }).total, 2)
  assert.ok(assetsAcross(manifests, { custody: "missing" }).items.every((i) => i.refused_because.length > 0))
})
