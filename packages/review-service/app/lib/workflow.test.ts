import { beforeEach, describe, expect, it, vi } from "vitest"
const mocks = vi.hoisted(() => ({ sql: vi.fn(), send: vi.fn() }))
vi.mock("@/lib/db", () => ({ sql: mocks.sql }))
vi.mock("@/lib/factory-webhook", () => ({ sendFactoryWebhook: mocks.send }))
const id = "a425d070-fc40-43a1-8a26-024a290e8c95"
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); vi.stubEnv("MIADI_FACTORY_WEBHOOK_URL", "https://factory.example/api/diver"); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ kinds: [{ kind: "ui-screenwalk", label: "Interface screenwalk", description: "Walkthrough" }] }))) })
describe("workflow recovery", () => {
  it("retains all pending fields when withdraw fails", async () => {
    const { setReviewWorkflow } = await import("./workflow")
    const review = { id, kind: "ui-screenwalk", latest_version: 3, workflow_kind: "ui-screenwalk", workflow_version: 2, workflow_requested_at: "2026-10-26T10:00:00Z", workflow_requested_by: "Owner", workflow_at: null }
    mocks.sql.mockResolvedValueOnce([review]).mockResolvedValueOnce([{ title: "Review" }]).mockResolvedValueOnce([{ ...review, workflow_status: "withdraw · HTTP 503" }])
    mocks.send.mockResolvedValue("HTTP 503")
    const result = await setReviewWorkflow(id, { start: false, by: "Owner", kind: "person" })
    expect(result.workflow_version).toBe(2)
    expect(mocks.sql.mock.calls[2].slice(1, 5)).toEqual(["ui-screenwalk", 2, review.workflow_requested_at, "Owner"])
    expect(JSON.parse(mocks.send.mock.calls[0][2])).toMatchObject({ event: "review.workflow_withdrawn", kind: "ui-screenwalk", review: { id, version: 2 } })
  })
  it("preserves older pending version when a newer send fails", async () => {
    const { setReviewWorkflow } = await import("./workflow")
    const review = { id, kind: "ui-screenwalk", latest_version: 3, workflow_kind: "ui-screenwalk", workflow_version: 2, workflow_requested_at: "2026-10-26T10:00:00Z", workflow_requested_by: "Owner", workflow_at: null }
    mocks.sql.mockResolvedValueOnce([review]).mockResolvedValueOnce([{ title: "New" }]).mockResolvedValueOnce([review])
    mocks.send.mockResolvedValue("unreachable")
    await setReviewWorkflow(id, { start: true, by: "Owner", kind: "person" })
    expect(mocks.sql.mock.calls[2][2]).toBe(2)
    expect(JSON.parse(mocks.send.mock.calls[0][2]).review.version).toBe(3)
  })
  it("clears pending fields only on acknowledged withdrawal", async () => {
    const { setReviewWorkflow } = await import("./workflow")
    const review = { id, kind: "ui-screenwalk", latest_version: 2, workflow_kind: "ui-screenwalk", workflow_version: 2 }
    mocks.sql.mockResolvedValueOnce([review]).mockResolvedValueOnce([{ title: "Review" }]).mockResolvedValueOnce([{}])
    mocks.send.mockResolvedValue("cancelled")
    await setReviewWorkflow(id, { start: false, by: "Owner", kind: "person" })
    expect(mocks.sql.mock.calls[2].slice(1, 5)).toEqual([null, null, null, null])
  })
  it("rejects cross-origin endpoints", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ kinds: [{ kind: "ui-screenwalk", label: "Test", description: "Test", endpoint: "https://evil.example/receive" }] })))
    const { endpointFor } = await import("./workflow")
    await expect(endpointFor("ui-screenwalk")).rejects.toThrow("endpoint outside the factory")
  })
  it("falls back to four kinds on unavailable factory", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))
    const { getReviewKinds } = await import("./workflow")
    const catalog = await getReviewKinds()
    expect(catalog.fallback).toBe(true)
    expect(catalog.kinds).toHaveLength(4)
  })
  it("rejects a pending kind change", async () => {
    const { setReviewKind } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([])
    await expect(setReviewKind(id, "ui-screenwalk")).rejects.toMatchObject({ status: 409 })
  })
})
describe("v3 corrections (lane K7a2)", () => {
  it("clears a suggestion with null, without a confidence or a name", async () => {
    const { setKindSuggestion } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([{ id, kind_suggestion: null }])
    const result = await setKindSuggestion(id, null, undefined, undefined)
    expect(result.kind_suggestion).toBeNull()
    expect(mocks.sql.mock.calls[1].slice(1, 5)).toEqual([null, null, null, null])
  })
  it("still refuses a suggested kind without a confidence", async () => {
    const { setKindSuggestion } = await import("./workflow")
    await expect(setKindSuggestion(id, "ui-screenwalk", undefined, "Jev")).rejects.toThrow("Confidence must be between 0 and 1.")
  })
  it("names the owner by PORTAL_USER only when the factory accepts that name", async () => {
    const { ownerName } = await import("./workflow")
    vi.stubEnv("PORTAL_USER", "miadi")
    expect(ownerName()).toBe("miadi")
    vi.stubEnv("PORTAL_USER", "jgi@jgwill.com")
    expect(ownerName()).toBe("Guillaume")
  })
})
