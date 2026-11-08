import { describe, expect, it, vi, beforeEach } from "vitest"
import { parseReviewSource, sourceEvidence } from "./review-source"

const mocks = vi.hoisted(() => ({ generateText: vi.fn() }))
vi.mock("ai", () => ({ generateText: mocks.generateText, Output: { object: vi.fn() } }))
vi.mock("@ai-sdk/google", () => ({ createGoogleGenerativeAI: () => () => ({}) }))

beforeEach(() => {
  vi.stubEnv("GEMINI_API_KEY", "test")
  mocks.generateText.mockReset()
  mocks.generateText.mockResolvedValue({ output: { title: "Model title", videoTitle: "Video title", summary: "Summary", aspects: [], coreAspect: { title: "Core", body: "Proposal" }, results: [] } })
})

describe("review source", () => {
  it("keeps only trimmed permitted fields", () => {
    expect(parseReviewSource({ title: " Title ", description: " Context ", boundaries: " Plans only ", extra: "ignored" })).toEqual({ title: "Title", description: "Context", boundaries: "Plans only" })
  })
  it("ignores malformed and oversized fields without throwing", () => {
    for (const value of [undefined, null, "source", [], { title: "x".repeat(10000) }, { description: "x".repeat(8001), boundaries: "x".repeat(3001) }]) expect(parseReviewSource(value)).toBeUndefined()
    expect(parseReviewSource({ title: 5, description: " usable " })).toEqual({ description: "usable" })
    expect(sourceEvidence()).toBeNull()
  })
  it("uses source before transcript and overrides only the review heading", async () => {
    const { generateReview } = await import("./review")
    const result = await generateReview({ videoUrl: "https://youtu.be/abcdefghijk", videoId: "abcdefghijk", title: "Original video", transcript: "Transcript", source: { title: "Person title", description: "This is proposed", boundaries: "Not implemented" } })
    expect(result.data.title).toBe("Person title")
    expect(result.markdown).toContain("# Person title")
    expect(result.markdown).toContain("> Source: **Original video**")
    expect(result.markdown).not.toContain("DESCRIPTION:")
    const content = mocks.generateText.mock.calls[0][0].messages[0].content
    expect(content[1].text).toContain("WHAT THE PERSON WHO RECORDED THIS WROTE")
    expect(content[1].text).toContain("Not implemented")
    expect(content[2].text).toContain("Analyze this transcript")
  })
  it("preserves generation without source", async () => {
    const { generateReview } = await import("./review")
    const result = await generateReview({ videoUrl: "https://youtu.be/abcdefghijk", videoId: "abcdefghijk" })
    expect(result.data.title).toBe("Model title")
    const content = mocks.generateText.mock.calls[0][0].messages[0].content
    expect(content).toHaveLength(2)
    expect(content[1].type).toBe("file")
  })
})
