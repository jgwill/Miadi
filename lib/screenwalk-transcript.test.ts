/**
 * A registered screenwalk reads the transcript its related review holds, and a steward's script may store one.
 *
 * Run: node --experimental-strip-types --test lib/screenwalk-transcript.test.ts
 *
 * Ref: jgwill/Miadi#1182
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import type { ConnectorRecord } from "@miadi/connector/records"
import { checkDigest, ownTranscriptFacts, readReviewTranscript, relatedReviews, reviewTranscriptOf, transcriptActRefusal, transcriptRecordOf } from "./screenwalk-transcript.ts"

const REVIEW = "367818bc-cc52-49c3-9ba0-4a1c99b62fbb"
const OTHER = "e98004f1-1172-463b-be44-702538bf9aaa"
const WORDS = "(Transcription made on this host.)\n\n[00:01] All right.\n[00:09] The factory holds the walk.\n"
const sha = (s: string) => createHash("sha256").update(s).digest("hex")

const job = (review: string, transcript: Record<string, unknown>): ConnectorRecord =>
  ({ id: "transcript_job:8cc0a017", kind: "transcript_job", created_at: "2026-12-02T15:41:19.305Z", actor: { person_id: "system:review-service", name: "Review service" }, refs: [], evidence_refs: [], body: {}, completion_receipt: { transcript: { review_id: review, ...transcript } } }) as unknown as ConnectorRecord

const stored = job(REVIEW, {
  state: "stored",
  method: "local_transcription",
  source: "local transcription (faster-whisper-base)",
  language: "en",
  words: 9,
  chars: WORDS.length,
  covers: "00:01 to 00:09 of 00:12",
  sha256: sha(WORDS),
  stored_at: "2026-12-02T15:51:09.943Z",
  trigger: "review.created (agent agent)",
})

/** A review service that answers one review's transcript door, and counts what it was asked. */
function service(answers: Record<string, { status: number; body?: unknown } | "down">) {
  const calls: { url: string; method: string; authorization: string | null }[] = []
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    calls.push({ url, method: init?.method ?? "GET", authorization: new Headers(init?.headers).get("authorization") })
    const id = /\/api\/reviews\/([^/]+)\/transcript$/.exec(url)?.[1] ?? ""
    const answer = answers[id]
    if (!answer) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 })
    if (answer === "down") throw new Error("connect ECONNREFUSED")
    return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status })
  }) as typeof fetch
  return { calls, fetchImpl }
}

const held = { status: 200, body: { transcript: WORDS, transcript_source: "provided", transcript_updated_at: "Wed Dec 02 2026 15:51:09 GMT+0000 (Coordinated Universal Time)", transcript_sha256: sha(WORDS), transcript_provenance: { by: "miadi-connector", method: "local_transcription", track: "faster-whisper-base", language: "en", covers: "00:01 to 00:09 of 00:12" } } }
const at = (s: ReturnType<typeof service>, ledger: ConnectorRecord[] = [stored]) => ({ baseUrl: "https://reviews.example/", token: "review-token", ledger, fetchImpl: s.fetchImpl })

test("T1 the reviews a registration names are read from its relations, once each, and nothing else is", () => {
  const record = {
    relations: [
      { id: "episode-257", target: "miadi-chronicle://257" },
      { id: "review-a", target: `miadi-review://${REVIEW}`, by: "Guillaume", at: "2026-12-03T00:47:06.976Z" },
      { id: "walk", target: "miadi-screenwalk:2612021410" },
      { id: "review-a-again", target: `miadi-review:${REVIEW.toUpperCase()}` },
      { id: "review-b", target: `miadi-review://${OTHER}` },
      { id: "issue", target: "jgwill/Miadi#1182" },
    ],
  }
  assert.deepEqual(relatedReviews(record), [
    { review_id: REVIEW, relation: "review-a", by: "Guillaume", at: "2026-12-03T00:47:06.976Z" },
    { review_id: OTHER, relation: "review-b", by: null, at: null },
  ])
  assert.deepEqual(relatedReviews({}), [])
})

test("T2 this host's record of a transcript is its job's receipt, and the digest read back is the one kept", () => {
  assert.equal(transcriptRecordOf([stored], OTHER), null)
  const record = transcriptRecordOf([job(OTHER, { state: "stored", sha256: "0".repeat(64) }), stored], REVIEW)
  assert.deepEqual(record, { job: "transcript_job:8cc0a017", state: "stored", source: "local transcription (faster-whisper-base)", method: "local_transcription", language: "en", words: 9, chars: WORDS.length, covers: "00:01 to 00:09 of 00:12", sha256: sha(WORDS), stored_at: "2026-12-02T15:51:09.943Z", trigger: "review.created (agent agent)" })
  const readBack = transcriptRecordOf([job(REVIEW, { state: "stored", sha256: "a".repeat(64), chars: 3, readback: { ok: true, sha256: "b".repeat(64), chars: 4 } })], REVIEW)
  assert.deepEqual([readBack?.sha256, readBack?.chars], ["b".repeat(64), 4])
  const failed = transcriptRecordOf([job(REVIEW, { state: "failed", failure: { message: "Three transcriptions gave no words.", remedy: "An operator reads the log." }, next_attempt_at: "2026-12-03T04:00:00.000Z" })], REVIEW)
  assert.deepEqual([failed?.state, failed?.reason, failed?.next_attempt_at], ["failed", "Three transcriptions gave no words. An operator reads the log.", "2026-12-03T04:00:00.000Z"])
})

test("T3 a stored transcript is read through with where it came from, and its digest matches this host's record", async () => {
  const s = service({ [REVIEW]: held })
  const read = await readReviewTranscript(REVIEW.toUpperCase(), at(s))
  assert.equal(read.state, "stored")
  if (read.state !== "stored") return
  assert.equal(read.text, WORDS)
  assert.deepEqual(
    { review: read.review_id, url: read.review_url, source: read.source, made_by: read.made_by, method: read.method, language: read.language, covers: read.covers, words: read.words, chars: read.chars, stored_at: read.stored_at },
    { review: REVIEW, url: `https://reviews.example/review/${REVIEW}`, source: "local transcription (faster-whisper-base)", made_by: "miadi-connector", method: "local_transcription", language: "en", covers: "00:01 to 00:09 of 00:12", words: 9, chars: WORDS.length, stored_at: "2026-12-02T15:51:09.943Z" },
  )
  assert.deepEqual(read.check, { verdict: "matches", against: "host_record", read: sha(WORDS), recorded: sha(WORDS) })
  assert.equal(read.record?.job, "transcript_job:8cc0a017")
})

test("T4 the read is one GET of the transcript door with the host's review token, and nothing is written", async () => {
  const s = service({ [REVIEW]: held })
  await readReviewTranscript(REVIEW, at(s))
  assert.deepEqual(s.calls, [{ url: `https://reviews.example/api/reviews/${REVIEW}/transcript`, method: "GET", authorization: "Bearer review-token" }])
})

test("T5 a text that is no longer the one this host stored is said to differ, with the digest recorded", async () => {
  const s = service({ [REVIEW]: { status: 200, body: { ...held.body, transcript: WORDS + "[00:11] A line added later.\n" } } })
  const read = await readReviewTranscript(REVIEW, at(s))
  assert.equal(read.state, "stored")
  if (read.state !== "stored") return
  assert.deepEqual([read.check.verdict, read.check.against, read.check.recorded], ["differs", "host_record", sha(WORDS)])
  assert.notEqual(read.check.read, sha(WORDS))
})

test("T6 without a record on this host the review service's own digest is the comparison, and without either none is claimed", async () => {
  const s = service({ [REVIEW]: held })
  const read = await readReviewTranscript(REVIEW, at(s, []))
  assert.equal(read.state, "stored")
  if (read.state !== "stored") return
  assert.deepEqual([read.check.verdict, read.check.against, read.record], ["matches", "review_service", null])
  // Where the words come from is then read from the review service's provenance, and the date from its own.
  assert.deepEqual([read.source, read.words, read.stored_at], ["local transcription (faster-whisper-base)", null, "2026-12-02T15:51:09.000Z"])
  assert.deepEqual(checkDigest(sha(WORDS), null, null), { verdict: "unrecorded", against: null, read: sha(WORDS), recorded: null })
  // A job that did not end as stored gives no digest to compare with.
  const acquiring = await readReviewTranscript(REVIEW, at(service({ [REVIEW]: { status: 200, body: { transcript: WORDS } } }), [job(REVIEW, { state: "acquiring", sha256: "c".repeat(64) })]))
  assert.equal(acquiring.state === "stored" && acquiring.check.verdict, "unrecorded")
})

test("T7 a review with no transcript is absent, with why its job says so", async () => {
  const s = service({})
  const waiting = [job(REVIEW, { state: "acquiring", failure: { message: "The video lists no captions." }, next_attempt_at: "2026-12-03T04:00:00.000Z" })]
  const read = await readReviewTranscript(REVIEW, at(s, waiting))
  assert.deepEqual([read.state, read.record?.state, read.record?.reason], ["absent", "acquiring", "The video lists no captions."])
  const empty = await readReviewTranscript(REVIEW, at(service({ [REVIEW]: { status: 200, body: { transcript: "  \n" } } })))
  assert.equal(empty.state, "absent")
})

test("T8 a review service that does not answer is unread, never absent, and what this host recorded is still said", async () => {
  const down = await readReviewTranscript(REVIEW, at(service({ [REVIEW]: "down" })))
  assert.equal(down.state, "unread")
  assert.deepEqual(down.state === "unread" && [down.reason, down.detail], ["the review service could not be reached", "connect ECONNREFUSED"])
  assert.equal(down.record?.sha256, sha(WORDS))
  const refused = await readReviewTranscript(REVIEW, at(service({ [REVIEW]: { status: 500 } })))
  assert.deepEqual([refused.state, refused.state === "unread" && refused.reason], ["unread", "the review service answered 500"])
  const s = service({ [REVIEW]: held })
  const noToken = await readReviewTranscript(REVIEW, { ...at(s), token: undefined })
  assert.deepEqual([noToken.state, s.calls.length], ["unread", 0])
})

test("T9 a registration gets the first stored transcript among the reviews it names, and asks two at most", async () => {
  assert.equal(await reviewTranscriptOf({ relations: [{ id: "episode", target: "miadi-chronicle://257" }] }, at(service({}))), null)
  const s = service({ [OTHER]: held })
  const relations = [REVIEW, OTHER, "11111111-1111-4111-8111-111111111111"].map((id, i) => ({ id: `review-${i}`, target: `miadi-review://${id}` }))
  const read = await reviewTranscriptOf({ relations }, at(s, []))
  assert.deepEqual([read?.state, read?.review_id, s.calls.length], ["stored", OTHER, 2])
  const none = await reviewTranscriptOf({ relations }, at(service({}), []))
  assert.deepEqual([none?.state, none?.review_id], ["absent", REVIEW])
})

test("T11 a registration's own transcript is compared with the digest its source records, and a typed source records none", () => {
  const source = `YouTube captions (en-orig), en, covers 00:04 to 20:07 of 32:35, 790 words, sha256 ${sha(WORDS)}, acquired on gaia 2026-12-03 with no review`
  const kept = ownTranscriptFacts(source, WORDS)
  assert.equal(kept.source, "YouTube captions (en-orig), en, covers 00:04 to 20:07 of 32:35, 790 words, acquired on gaia 2026-12-03 with no review")
  assert.deepEqual(kept.check, { verdict: "matches", against: "host_record", read: sha(WORDS), recorded: sha(WORDS) })
  assert.equal(ownTranscriptFacts(source, WORDS + "a line added in the file\n").check.verdict, "differs")
  const typed = ownTranscriptFacts("YouTube captions, copied by hand", WORDS)
  assert.deepEqual([typed.source, typed.check.verdict, typed.check.read], ["YouTube captions, copied by hand", "unrecorded", sha(WORDS)])
})

test("T10 a transcript is stored from the page by a person who stewards or reviews, or by a steward's token", () => {
  const steward = { steward: true, reviewer: true, person: true }
  const reviewer = { steward: false, reviewer: true, person: true }
  const writer = { steward: true, reviewer: false, person: false }
  const nobody = { steward: false, reviewer: false, person: true }
  const page = { byToken: false, fromThePage: true }
  const script = { byToken: true, fromThePage: false }
  assert.equal(transcriptActRefusal(page, steward), null)
  assert.equal(transcriptActRefusal(page, reviewer), null)
  assert.match(transcriptActRefusal(page, writer) ?? "", /signed in as a person/)
  assert.match(transcriptActRefusal(page, nobody) ?? "", /a steward's or a reviewer's/)
  // Another site holding a visitor's cookie is not the page.
  assert.match(transcriptActRefusal({ byToken: false, fromThePage: false }, steward) ?? "", /comes from the page/)
  assert.equal(transcriptActRefusal(script, steward), null)
  assert.equal(transcriptActRefusal(script, writer), null)
  assert.match(transcriptActRefusal(script, reviewer) ?? "", /by token is a steward's/)
  assert.match(transcriptActRefusal(script, nobody) ?? "", /by token is a steward's/)
})
