import assert from "node:assert/strict"
import test from "node:test"
import {
  SHORT_STATES,
  episodeMayHoldShort,
  episodeNumberNamed,
  identityChangeProblems,
  parseShortOrdinal,
  shortCoreProblems,
  shortCounts,
  shortDayIndex,
  shortReference,
  shortUrl,
  shortsOfWalk,
  transcriptionGateProblems,
  walkStampOf,
} from "../dist/index.js"

// The pilot of jgwill/Miadi#1222: the four Shorts of walk 2612040600 « Naming the Interlocutrice », SPEC §7.
const walk = { reference: "miadi-screenwalk:2612040600", duration: "46:54", youtube_video_id: "yKL9ZUISccE" }
const readBack = (at = "2026-12-05T17:00:00Z") => ({
  title: { source: "public page", at },
  visibility: { source: "YouTube Studio listing", at },
  duration_seconds: { source: "YouTube Studio listing", at },
  ai_label: { source: "public page", at },
})
const pilot = [
  { ordinal: "2612040600-S1", vid: "dL4SFhhxSo0", start: "1:28", end: "1:55", d: 27, title: "Who I am in the T8 seat", kind: "extracted", ai: { present: false } },
  { ordinal: "2612040600-S2", vid: "j06uC7evrvE", start: "16:16", end: "16:43", d: 28, title: "How human and AI agent roles divide", kind: "extracted", ai: { present: false } },
  { ordinal: "2612040600-S3", vid: "CXgIzbtRjVo", start: "46:13", end: "46:46", d: 34, title: "The lesson behind mistaking the speaker", kind: "extracted", ai: { present: false } },
  { ordinal: "2612040600-S4", vid: "HKPZXnxL1rI", start: "13:15", end: "14:05", d: 51, title: "Inspecting a dirty pull request", kind: "generated", ai: { present: true, label: "Made with AI" } },
].map((p) => ({
  id: shortReference(p.vid),
  youtube_video_id: p.vid,
  ordinal: p.ordinal,
  origin_walk: { relation: p.kind === "generated" ? "generated-from" : "extracted-from", walk: walk.reference, youtube_video_id: walk.youtube_video_id },
  segment_start: p.start,
  segment_end: p.end,
  title: p.title,
  duration_seconds: p.d,
  visibility: "public",
  published_on: "2026-12-05",
  ai_label: p.ai,
  read_back: readBack(),
  transcription: null,
  status: "verified",
  status_history: [{ status: "verified", at: "2026-12-05T17:00:00Z", by: "Iggy" }],
  kind: p.kind,
}))
const now = new Date("2026-12-08T22:00:00Z")

test("identity: the id is derived from the video id, and the URL is derived, never stored", () => {
  assert.equal(shortReference("dL4SFhhxSo0"), "miadi-short:dL4SFhhxSo0")
  assert.equal(shortUrl("dL4SFhhxSo0"), "https://youtube.com/shorts/dL4SFhhxSo0")
  const paths = (entry) => shortCoreProblems(entry, { walk, now }).map((p) => p.path)
  assert.deepEqual(paths({ ...pilot[0], id: "miadi-short:other" }), ["id"])
  assert.deepEqual(paths({ ...pilot[0], youtube_video_id: "short" }), ["youtube_video_id"])
  assert.deepEqual(paths({ ...pilot[0], url: shortUrl("dL4SFhhxSo0") }), ["url"])
  assert.deepEqual(paths({ ...pilot[0], episode: "miadi-chronicle://120" }), ["episode"])
})

test("the four pilot Shorts pass every check no held decision changes, at verified", () => {
  for (const s of pilot) assert.deepEqual(shortCoreProblems(s, { walk, now }), [], s.ordinal)
})

test("origin: exactly one walk, by address, and the ordinal sits on it", () => {
  assert.equal(walkStampOf("miadi-screenwalk:2612040600"), "2612040600")
  assert.equal(walkStampOf("miadi-screenwalk://2611260729-002"), "2611260729-002")
  assert.equal(walkStampOf("captures/screenwalk-2612040600"), null)
  assert.deepEqual(parseShortOrdinal("2612040600-S4"), { walk: "2612040600", n: 4 })
  assert.equal(parseShortOrdinal("2612040600-S0"), null)
  const paths = (entry, context = { walk, now }) => shortCoreProblems(entry, context).map((p) => p.path)
  assert.deepEqual(paths({ ...pilot[0], origin_walk: [pilot[0].origin_walk, pilot[1].origin_walk] }), ["origin_walk"])
  assert.deepEqual(paths({ ...pilot[0], origin_walk: { relation: "cut-from", walk: walk.reference } }), ["origin_walk.relation"])
  assert.deepEqual(paths({ ...pilot[0], origin_walk: { relation: "extracted-from", walk: "miadi-chronicle://120" } }), ["origin_walk.walk", "origin_walk.walk"])
  assert.deepEqual(paths({ ...pilot[0], ordinal: "2611260648-S1" }), ["ordinal"])
  assert.deepEqual(paths(pilot[0], { walk: null, now }), ["origin_walk.walk"])
  assert.deepEqual(paths({ ...pilot[0], origin_walk: { ...pilot[0].origin_walk, youtube_video_id: "aaaaaaaaaaa" } }), ["origin_walk.youtube_video_id"])
})

test("the segment falls inside the origin walk", () => {
  const paths = (entry) => shortCoreProblems(entry, { walk, now }).map((p) => p.path)
  assert.deepEqual(paths({ ...pilot[2], segment_end: "47:10" }), ["segment_end"])
  assert.deepEqual(paths({ ...pilot[0], segment_end: "1:20" }), ["segment_end"])
  assert.deepEqual(paths({ ...pilot[0], segment_start: "about 1:28" }), ["segment_start"])
})

test("every publication field carries where and when it was read back (D4)", () => {
  const { title, ...rest } = readBack()
  const problems = shortCoreProblems({ ...pilot[0], read_back: rest }, { walk, now })
  assert.deepEqual(problems.map((p) => p.path), ["read_back.title"])
  const future = shortCoreProblems({ ...pilot[0], read_back: readBack("2026-12-09T05:00:00Z") }, { walk, now })
  assert.equal(future.length, 4)
  assert.ok(future.every((p) => p.problem.includes("future")))
  assert.deepEqual(shortCoreProblems({ ...pilot[0], ai_label: null }, { walk, now }).map((p) => p.path), ["ai_label"])
  assert.deepEqual(shortCoreProblems({ ...pilot[3], ai_label: { present: true } }, { walk, now }).map((p) => p.path), ["ai_label.label"])
  assert.deepEqual(shortCoreProblems({ ...pilot[0], duration_seconds: 0 }, { walk, now }).map((p) => p.path), ["duration_seconds"])
  assert.deepEqual(shortCoreProblems({ ...pilot[0], visibility: "draft" }, { walk, now }).map((p) => p.path), ["visibility"])
})

test("the transcription gate: no Short reaches registered with its words pending (D3, A8)", () => {
  const registered = { ...pilot[0], status: "registered" }
  assert.deepEqual(shortCoreProblems(registered, { walk, now }).map((p) => p.path), ["transcription"])
  const pending = { text: null, source: null, walk_ref: null, verified: false }
  assert.deepEqual(transcriptionGateProblems(pending).map((p) => p.path), ["transcription.text", "transcription.source", "transcription.walk_ref", "transcription.verified"])
  const words = { text: "…", source: "YouTube Studio transcript of yKL9ZUISccE, cut to 1:28–1:55", walk_ref: "miadi-screenwalk:2612040600#t=1:28,1:55", verified: true, language: "en" }
  assert.deepEqual(shortCoreProblems({ ...registered, transcription: words }, { walk, now }), [])
  // At verified, the words may still be pending.
  assert.deepEqual(shortCoreProblems({ ...pilot[0], transcription: pending }, { walk, now }), [])
})

test("Episode 257: a Short never relates to it, in either direction (A7)", () => {
  for (const target of ["miadi-chronicle://257", "miadi-chronicle:257", "257", "0257", "2026-11-14-episode-257-shared-spark-the-album-of-two-creators-who-share-sparks"]) {
    assert.equal(episodeNumberNamed(target), 257, target)
    const problems = shortCoreProblems({ ...pilot[0], relations: [{ kind: "correlates", target }] }, { walk, now })
    assert.deepEqual(problems.map((p) => p.path), ["relations[0].target"], target)
  }
  assert.deepEqual(shortCoreProblems({ ...pilot[0], relations: [{ kind: "same-segment-as", target: "miadi-short:HKPZXnxL1rI" }] }, { walk, now }), [])
  assert.equal(episodeMayHoldShort("miadi-chronicle://120"), true)
  assert.equal(episodeMayHoldShort("miadi-chronicle://257"), false)
  assert.equal(episodeNumberNamed("miadi-chronicle://2570"), 2570)
})

test("states: a withdrawal records its reason, and the identity never changes", () => {
  const withdrawn = { ...pilot[0], status: "withdrawn", status_history: [...pilot[0].status_history, { status: "withdrawn", at: "2026-12-07T10:00:00Z", by: "Iggy" }] }
  assert.deepEqual(shortCoreProblems(withdrawn, { walk, now }).map((p) => p.path), ["status_history[1].note"])
  assert.deepEqual(shortCoreProblems({ ...pilot[0], status: "live" }, { walk, now }).map((p) => p.path), ["status"])
  assert.deepEqual(identityChangeProblems(pilot[0], { id: pilot[0].id, title: "new" }), [])
  assert.deepEqual(identityChangeProblems(pilot[0], { youtube_video_id: "aaaaaaaaaaa" }).map((p) => p.path), ["youtube_video_id"])
})

test("a walk lists its Shorts from their origin relation, ordered by segment start (A5)", () => {
  const other = { ...pilot[0], ordinal: "2611260648-S1", origin_walk: { relation: "extracted-from", walk: "miadi-screenwalk:2611260648" } }
  const listed = shortsOfWalk([pilot[3], other, pilot[2], pilot[0], pilot[1]], "miadi-screenwalk:2612040600")
  assert.deepEqual(listed.map((s) => s.ordinal), ["2612040600-S1", "2612040600-S4", "2612040600-S2", "2612040600-S3"])
  assert.equal(shortsOfWalk(pilot, "2612040600").length, 4)
})

test("the counts reconcile: every difference between neighbours names its Shorts (A6)", () => {
  const { counts, gaps, withdrawn, total } = shortCounts(pilot)
  assert.equal(total, 4)
  assert.deepEqual(SHORT_STATES.map((s) => counts[s]), [4, 4, 4, 4, 4, 4, 0, 0])
  assert.deepEqual(gaps, [{ state: "verified", next: "registered", shorts: ["2612040600-S1", "2612040600-S2", "2612040600-S3", "2612040600-S4"] }])
  assert.equal(withdrawn.count, 0)
  const mixed = shortCounts([{ ...pilot[0], status: "indexed" }, { ...pilot[1], status: "registered" }, pilot[2], { ...pilot[3], status: "withdrawn" }])
  assert.deepEqual(SHORT_STATES.map((s) => mixed.counts[s]), [3, 3, 3, 3, 3, 3, 2, 1])
  assert.deepEqual(mixed.gaps.map((g) => [g.state, g.shorts]), [["verified", ["2612040600-S3"]], ["registered", ["2612040600-S2"]]])
  assert.deepEqual(mixed.withdrawn, { count: 1, shorts: ["2612040600-S4"] })
})

test("the day index is generated from the records: grouped by walk, kinds and AI disclosure kept (A6)", () => {
  const index = shortDayIndex(pilot, "2026-12-05")
  assert.equal(index.header.total, 4)
  assert.equal(index.walks.length, 1)
  assert.equal(index.walks[0].walk, "miadi-screenwalk:2612040600")
  const rows = index.walks[0].rows
  assert.deepEqual(rows.map((r) => r.ordinal), ["2612040600-S1", "2612040600-S4", "2612040600-S2", "2612040600-S3"])
  const s4 = rows.find((r) => r.ordinal === "2612040600-S4")
  assert.equal(s4.kind, "generated")
  assert.equal(s4.ai_label, true)
  assert.equal(s4.url, "https://youtube.com/shorts/HKPZXnxL1rI")
  assert.equal(rows[0].ai_label, false)
  assert.equal(shortDayIndex(pilot, "2026-12-06").header.total, 0)
})
