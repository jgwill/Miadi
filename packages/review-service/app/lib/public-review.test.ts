import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ review: vi.fn(), versions: vi.fn(), readable: vi.fn() }))
vi.mock("./reviews-store", () => ({ getReview: mocks.review, getVersions: mocks.versions }))
vi.mock("./review-visibility", () => ({ mayReadReview: mocks.readable }))

const id = "a425d070-fc40-43a1-8a26-024a290e8c95"
const latest = { version: 2, data: { type: "screenwalk", visibility: "private" } }

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  mocks.review.mockResolvedValue({ id })
  mocks.versions.mockResolvedValue([latest, { version: 1, data: {} }])
})

describe("public review resolver", () => {
  it("returns 404-equivalent null for a private typed review even when an old version is requested", async () => {
    mocks.readable.mockResolvedValue(false)
    const { resolvePublicReview } = await import("./public-review")
    await expect(resolvePublicReview(id, 1)).resolves.toBeNull()
    expect(mocks.readable).toHaveBeenCalledWith(latest.data)
  })

  it("uses the requested historical version only after latest-version visibility passes", async () => {
    mocks.readable.mockResolvedValue(true)
    const { resolvePublicReview } = await import("./public-review")
    await expect(resolvePublicReview(id, 1)).resolves.toMatchObject({ current: { version: 1 } })
  })
})
