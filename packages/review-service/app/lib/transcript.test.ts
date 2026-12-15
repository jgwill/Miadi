import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ReviewRow } from "./db"
import { DIGEST_MISMATCH, parseTranscriptProvenance, transcriptDigest, transcriptMetadata, transcriptProvenanceLine } from "./transcript-metadata"

const mocks = vi.hoisted(() => ({ sql: vi.fn(), getReview: vi.fn(), generateText: vi.fn(), checkToken: vi.fn() }))
vi.mock("./db", () => ({ sql: mocks.sql }))
vi.mock("./reviews-store", () => ({ getReview: mocks.getReview, getLatestVersion: vi.fn(async () => null), getVersions: vi.fn(async () => []), getVersion: vi.fn(async () => ({ version: 1 })), deleteReview: vi.fn() }))
vi.mock("./review-visibility", () => ({ mayReadReview: async () => true }))
vi.mock("./review", () => ({ googleProvider: () => () => ({}), REVIEW_MODEL: "existing-model" }))
vi.mock("ai", () => ({ generateText: mocks.generateText }))
vi.mock("./auth-token", () => ({ checkToken: mocks.checkToken }))
vi.mock("./diver", () => ({ getDiverReview: mocks.getReview, serializeDiverFields: () => ({}) }))
vi.mock("./workflow", () => ({ serializeWorkflowFields: () => ({}) }))
vi.mock("./review-events", () => ({ ensureReviewEventsSchema: async () => {}, serializeCreatedEventFields: () => ({ created_event_status: null, created_event_at: null }) }))
vi.mock("./public-url", () => ({ getOrigin: () => "https://example.test", reviewPath: (id: string) => `/review/${id}` }))

import { storeTranscript, attachTranscript } from "./transcript"
import { GET, POST } from "../app/api/reviews/[id]/transcript/route"
import { GET as getDetail } from "../app/api/reviews/[id]/route"
import { GET as getPublicTranscript } from "../app/review/[id]/transcript/route"

const id = "a425d070-fc40-43a1-8a26-024a290e8c95"
const params = { params: Promise.resolve({ id }) }
const url = `https://example.test/api/reviews/${id}/transcript`
const text = "[00:00] Hello, bonjour — বাংলা."
const digest = transcriptDigest(text)
const provenance = { method: "youtube_captions" as const, language: "en", track: "original", covers: "full", sha256: digest }
let review: ReviewRow

beforeEach(() => {
  vi.resetAllMocks()
  review = { id, video_id: "abcdefghijk", video_url: "https://youtu.be/abcdefghijk", title: "Review", channel: null, latest_version: 3, created_at: "2026-11-01", updated_at: "2026-11-02", transcript: null }
  mocks.getReview.mockImplementation(async () => ({ ...review }))
  mocks.sql.mockImplementation(async (_query, stored, source, hash, metadata) => {
    review = { ...review, transcript: stored, transcript_source: source, transcript_sha256: hash, transcript_provenance: metadata ? JSON.parse(metadata) : null, transcript_updated_at: "2026-11-11" }
    return [{ ...review }]
  })
  mocks.generateText.mockResolvedValue({ text: `  ${text}  ` })
})

function post(body: unknown) {
  return POST(new Request(url, { method: "POST", body: JSON.stringify(body) }), params)
}

describe("transcript provenance", () => {
  it("sanitizes optional fields and limits methods", () => {
    expect(parseTranscriptProvenance({ ...provenance, language: " en ", fetched_at: " now ", by: 4, extra: "secret" })).toEqual({ ...provenance, fetched_at: "now" })
    expect(parseTranscriptProvenance({ method: "made-up", language: " ", track: "x".repeat(201) })).toBeNull()
    for (const value of [null, undefined, [], "invalid"]) expect(parseTranscriptProvenance(value)).toBeNull()
    expect(parseTranscriptProvenance({ by: "x".repeat(200) })).toEqual({ by: "x".repeat(200) })
  })

  it("stores a matching digest of trimmed text and returns all metadata", async () => {
    const response = await post({ transcript: ` \n${text}\n `, provenance })
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ transcript: text, transcript_source: "provided", transcript_sha256: digest, transcript_chars: text.length, transcript_provenance: provenance })
    expect(review.latest_version).toBe(3)
    expect(review.updated_at).toBe("2026-11-02")
    expect(mocks.generateText).not.toHaveBeenCalled()
    const query = mocks.sql.mock.calls[0][0].join("?")
    expect(query).not.toMatch(/latest_version|review_versions|visibility/)
    expect(query).toContain("OR transcript IS NULL")
  })

  it.each(["wrong", digest.toUpperCase()])("rejects mismatched sha256 %s without writes", async (sha256) => {
    const response = await post({ transcript: text, provenance: { ...provenance, sha256 } })
    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: DIGEST_MISMATCH })
    expect(mocks.sql).not.toHaveBeenCalled()
    expect(review.transcript).toBeNull()
  })

  it("validates direct stores too", async () => {
    await expect(storeTranscript(id, text, "provided", { sha256: "wrong" })).rejects.toThrow(DIGEST_MISMATCH)
    expect(mocks.sql).not.toHaveBeenCalled()
  })

  it("exposes metadata on both API reads without leaking text in review detail", async () => {
    await post({ transcript: text, provenance })
    const transcriptResponse = await GET(new Request(url), params)
    expect(await transcriptResponse.json()).toMatchObject({ transcript: text, transcript_sha256: digest, transcript_provenance: provenance, transcript_chars: text.length })
    for (const suffix of ["", "?version=1"]) {
      const detail = await getDetail(new Request(`https://example.test/api/reviews/${id}${suffix}`), params)
      const body = await detail.json()
      expect(body).toMatchObject({ has_transcript: true, transcript_sha256: digest, transcript_provenance: provenance, transcript_chars: text.length })
      expect(body).not.toHaveProperty("transcript")
    }
  })

  it("keeps existing transcripts with 409 unless overwrite is true", async () => {
    await post({ transcript: text, provenance })
    mocks.sql.mockClear()
    const conflict = await post({ transcript: "replacement" })
    expect(conflict.status).toBe(409)
    expect(mocks.sql).not.toHaveBeenCalled()
    expect(review.transcript).toBe(text)
    const replaced = await post({ transcript: " replacement ", overwrite: true })
    expect(replaced.status).toBe(200)
    expect(await replaced.json()).toMatchObject({ transcript: "replacement", transcript_provenance: null, transcript_sha256: transcriptDigest("replacement") })
  })

  it("does not replace an existing transcript on a bad digest even with overwrite", async () => {
    await post({ transcript: text, provenance })
    mocks.sql.mockClear()
    expect((await post({ transcript: "replacement", overwrite: true, provenance: { sha256: "wrong" } })).status).toBe(422)
    expect(review.transcript).toBe(text)
    expect(mocks.sql).not.toHaveBeenCalled()
  })

  it("computes old transcript digests on read without backfilling or changing text", async () => {
    review.transcript = ` ${text} `
    const expected = { transcript_sha256: transcriptDigest(review.transcript), transcript_chars: review.transcript.length, transcript_provenance: null }
    for (const response of [await GET(new Request(url), params), await getDetail(new Request(url.replace("/transcript", "")), params), await getPublicTranscript(new Request(`${url}?format=json`), params)]) {
      expect(await response.json()).toMatchObject(expected)
    }
    const raw = await getPublicTranscript(new Request(url), params)
    expect(await raw.text()).toBe(` ${text} `)
    expect(mocks.sql).not.toHaveBeenCalled()
  })

  it("preserves empty-body Gemini transcription and stores its digest", async () => {
    const response = await POST(new Request(url, { method: "POST" }), params)
    expect(response.status).toBe(201)
    expect(mocks.generateText).toHaveBeenCalledOnce()
    expect(await response.json()).toMatchObject({ transcript: text, transcript_source: "existing-model", transcript_sha256: digest, transcript_provenance: null })
  })

  it("keeps concurrent no-overwrite writes safe", async () => {
    mocks.sql.mockImplementationOnce(async () => {
      review.transcript = "concurrent winner"
      return []
    })
    const result = await attachTranscript(id, { transcript: text })
    expect(result).toMatchObject({ ok: false, status: 409 })
    expect(review.transcript).toBe("concurrent winner")
  })

  it("formats only supplied provenance fields and stays absent for old reviews", () => {
    expect(transcriptProvenanceLine(provenance)).toBe("Transcript: youtube_captions · en · original · full")
    expect(transcriptProvenanceLine({ language: "en" })).toBe("Transcript: en")
    expect(transcriptProvenanceLine(null)).toBeNull()
    expect(transcriptMetadata({})).toEqual({ transcript_sha256: null, transcript_chars: 0, transcript_provenance: null })
  })

  it("keeps authentication enforced", async () => {
    mocks.checkToken.mockReturnValue("Unauthorized")
    expect((await post({ transcript: text, provenance })).status).toBe(401)
    expect((await GET(new Request(url), params)).status).toBe(401)
    expect(mocks.getReview).not.toHaveBeenCalled()
  })
})
