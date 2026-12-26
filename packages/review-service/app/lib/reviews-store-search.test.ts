import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ sql: vi.fn() }))

vi.mock("./db", () => ({ sql: mocks.sql }))

import { searchReviewsInDb } from "./reviews-store"

beforeEach(() => {
  mocks.sql.mockReset()
})

describe("searchReviewsInDb video ID matching", () => {
  it("searches partial IDs in both the video ID and stored video URL", async () => {
    mocks.sql.mockResolvedValue([
      {
        id: "review-uuid",
        video_url: "https://youtu.be/AbC123xyz90",
        video_id: null,
        title: "A video review",
        channel: null,
        latest_version: 1,
        created_at: "2026-12-01T00:00:00.000Z",
        updated_at: "2026-12-02T00:00:00.000Z",
        matched_on: "video_id",
      },
    ])

    const results = await searchReviewsInDb("  AbC123  ")
    const [queryParts, ...values] = mocks.sql.mock.calls[0] as [TemplateStringsArray, ...unknown[]]
    const query = queryParts.join(" ")

    expect(query).toContain("COALESCE(r.video_id, '') ILIKE")
    expect(query).toContain("COALESCE(r.video_url, '') ILIKE")
    expect(values).toContain("%AbC123%")
    expect(results).toMatchObject([
      {
        id: "review-uuid",
        matchedOn: "video_id",
        score: 1,
      },
    ])
  })
})
