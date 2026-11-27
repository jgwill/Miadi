import { beforeEach, describe, expect, it, vi } from "vitest"
const mocks = vi.hoisted(() => ({ sql: vi.fn(), send: vi.fn() }))
vi.mock("@/lib/db", () => ({ sql: mocks.sql }))
vi.mock("@/lib/factory-webhook", () => ({ sendFactoryWebhook: mocks.send }))
const id = "a425d070-fc40-43a1-8a26-024a290e8c95"
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); vi.stubEnv("MIADI_FACTORY_WEBHOOK_URL", "https://factory.example/api/diver"); vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ kinds: [
  { kind: "ui-screenwalk", label: "Interface screenwalk", description: "Walkthrough" },
  { kind: "research-inquiry", label: "Research inquiry screenwalk", description: "An academic inquiry walked on screen: its questions, methods, sources and relations, surveyed into a proposed second version. It asks for no interface change." },
] }))) })
describe("workflow recovery", () => {
  it("clears a suggestion without a confidence or name", async () => {
    const { setKindSuggestion } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([{ id, kind_suggestion: null }])
    await setKindSuggestion(id, null, undefined, undefined)
    expect(mocks.sql.mock.calls[1].slice(1, 5)).toEqual([null, null, null, null])
  })
  it("refuses a suggested kind without confidence", async () => {
    const { setKindSuggestion } = await import("./workflow")
    await expect(setKindSuggestion(id, "ui-screenwalk", undefined, "Jev")).rejects.toThrow("Confidence must be between 0 and 1.")
    expect(mocks.sql).not.toHaveBeenCalled()
  })
  it("keeps plain owner names and falls back for email usernames", async () => {
    const { ownerName } = await import("./workflow")
    vi.stubEnv("PORTAL_USER", "miadi")
    expect(ownerName()).toBe("miadi")
    vi.stubEnv("PORTAL_USER", "jgi@jgwill.com")
    expect(ownerName()).toBe("Guillaume")
  })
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
  it("saves custom status independently of a pending factory request", async () => {
    const { saveReviewStatusSelection } = await import("./workflow")
    await expect(saveReviewStatusSelection(id, "x".repeat(81))).resolves.toMatchObject({ ok: false })
    expect(mocks.sql).not.toHaveBeenCalled()
    for (const value of ["To study", "Awaiting music", ""]) {
      mocks.sql.mockResolvedValueOnce([{ id, workflow_version: 2 }]).mockResolvedValueOnce([{ review_status: value || null }])
      await expect(saveReviewStatusSelection(id, ` ${value} `)).resolves.toEqual({ ok: true, status: value || null })
      expect(mocks.sql.mock.lastCall?.slice(1)).toEqual([value || null, id])
    }
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it("falls back to the local kinds on unavailable factory", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))
    const { fallbackKinds, getReviewKinds } = await import("./workflow")
    const catalog = await getReviewKinds()
    expect(catalog.fallback).toBe(true)
    expect(catalog.kinds.map(item => item.kind)).toEqual(expect.arrayContaining(["inspiration", "production-brief"]))
    expect(fallbackKinds[4]).toEqual({ kind: "research-inquiry", label: "Research inquiry screenwalk", description: "An academic inquiry walked on screen: its questions, methods, sources and relations, surveyed into a proposed second version. It asks for no interface change." })
    expect(fallbackKinds[5]).toEqual({ kind: "software-factory-pattern-review", label: "Software Factory pattern review", description: "A review of the software factory pipeline itself: recurring patterns, weak spots, better ways of working, and prompt or process changes that should improve future implementation." })
  })
  it("uses the factory research-inquiry catalog without fallback", async () => {
    const factoryKind = { kind: "research-inquiry", label: "Research inquiry screenwalk", description: "An academic inquiry walked on screen: its questions, methods, sources and relations, surveyed into a proposed second version. It asks for no interface change." }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ kinds: [factoryKind] })))
    const { getReviewKinds } = await import("./workflow")
    const catalog = await getReviewKinds()
    expect(catalog.fallback).toBe(false)
    expect(catalog.kinds).toContainEqual(factoryKind)
    expect(catalog.kinds).toContainEqual({ kind: "software-factory-pattern-review", label: "Software Factory pattern review", description: "A review of the software factory pipeline itself: recurring patterns, weak spots, better ways of working, and prompt or process changes that should improve future implementation." })
  })
  it("saves research-inquiry without starting a workflow", async () => {
    const { setReviewKind } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([{ id, kind: "research-inquiry" }])
    await setReviewKind(id, "research-inquiry")
    expect(mocks.send).not.toHaveBeenCalled()
    expect(mocks.sql).toHaveBeenCalledTimes(2)
  })
  it("starts research-inquiry with one workflow request", async () => {
    const { setReviewWorkflow } = await import("./workflow")
    const review = { id, kind: "research-inquiry", latest_version: 2, workflow_version: null, workflow_at: null }
    mocks.sql.mockResolvedValueOnce([review]).mockResolvedValueOnce([{ title: "Inquiry" }]).mockResolvedValueOnce([{ ...review, workflow_version: 2 }])
    mocks.send.mockResolvedValue("queued")
    await setReviewWorkflow(id, { start: true, by: "Owner", kind: "person" })
    expect(mocks.send).toHaveBeenCalledTimes(1)
    expect(JSON.parse(mocks.send.mock.calls[0][2])).toMatchObject({ event: "review.workflow_requested", kind: "research-inquiry", review: { id, version: 2 } })
  })
  it("confirms the selected kind returned by the database without starting a workflow", async () => {
    const { saveReviewKindSelection } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id, kind: null }]).mockResolvedValueOnce([{ id, kind: "research-inquiry" }])
    await expect(saveReviewKindSelection(id, "research-inquiry")).resolves.toEqual({ ok: true, kind: "research-inquiry" })
    expect(mocks.sql.mock.calls[1].slice(1)).toEqual(["research-inquiry", id])
    expect(mocks.send).not.toHaveBeenCalled()
  })
  it("only clears the kind for an explicit None selection", async () => {
    const { saveReviewKindSelection } = await import("./workflow")
    await expect(saveReviewKindSelection(id, null)).resolves.toMatchObject({ ok: false })
    expect(mocks.sql).not.toHaveBeenCalled()
    mocks.sql.mockResolvedValueOnce([{ id, kind: "deep-diver" }]).mockResolvedValueOnce([{ id, kind: null }])
    await expect(saveReviewKindSelection(id, "")).resolves.toEqual({ ok: true, kind: null })
    expect(mocks.sql.mock.calls[1].slice(1)).toEqual([null, id])
  })
  it("reports a concurrent kind lock without confirming a save", async () => {
    const { saveReviewKindSelection } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([])
    await expect(saveReviewKindSelection(id, "ui-screenwalk")).resolves.toEqual({ ok: false, message: "Withdraw first to change the kind." })
  })
  it("rejects a pending kind change", async () => {
    const { setReviewKind } = await import("./workflow")
    mocks.sql.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([])
    await expect(setReviewKind(id, "ui-screenwalk")).rejects.toMatchObject({ status: 409 })
  })
})
