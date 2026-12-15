import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ cookie: null as string | null }))
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: mocks.cookie }) }),
}))
vi.mock("./portal-auth", () => ({
  PORTAL_SESSION_COOKIE: "miadi-portal-session",
  isValidPortalSession: (value: string | undefined) => value === "valid-session",
}))

describe("typed review visibility", () => {
  beforeEach(() => { mocks.cookie = null })

  it("leaves external and link-visible reviews public", async () => {
    const { mayReadReview } = await import("./review-visibility")
    await expect(mayReadReview({ summary: "external" })).resolves.toBe(true)
    await expect(mayReadReview({ type: "screenwalk", visibility: "link" })).resolves.toBe(true)
  })

  it("requires the review manager session for private typed reviews", async () => {
    const { mayReadReview } = await import("./review-visibility")
    await expect(mayReadReview({ type: "screenwalk", visibility: "private" })).resolves.toBe(false)
    mocks.cookie = "valid-session"
    await expect(mayReadReview({ type: "screenwalk", visibility: "private" })).resolves.toBe(true)
  })
})
