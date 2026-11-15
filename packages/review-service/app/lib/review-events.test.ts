import { createHmac } from "node:crypto"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { ReviewRow } from "./db"

const mocks = vi.hoisted(() => ({ sql: vi.fn(), fetch: vi.fn(), getReview: vi.fn(), checkToken: vi.fn() }))
vi.mock("./db", () => ({ sql: mocks.sql }))
vi.mock("./reviews-store", () => ({ getReview: mocks.getReview }))
vi.mock("./auth-token", () => ({ checkToken: mocks.checkToken }))

const review: ReviewRow = {
  id: "a425d070-fc40-43a1-8a26-024a290e8c95", video_id: "dQw4w9WgXcQ", video_url: "https://youtu.be/dQw4w9WgXcQ",
  title: "Review title", channel: null, latest_version: 3, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-02T00:00:00Z",
}
const actor = { by: "agent", kind: "agent" as const }
const params = { params: Promise.resolve({ id: review.id }) }

beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubEnv("MIADI_FACTORY_WEBHOOK_URL", "https://factory.test/old/path?query=discarded")
  vi.stubEnv("MIADI_FACTORY_WEBHOOK_SECRET", "test-only-signing-secret")
  vi.stubEnv("MIADI_FACTORY_DRY_RUN_2", "")
  vi.stubGlobal("fetch", mocks.fetch)
  mocks.fetch.mockResolvedValue(Response.json({ state: "accepted" }))
  mocks.getReview.mockResolvedValue(review)
  mocks.sql.mockImplementation(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    if (parts.join("").includes("information_schema")) return [{ column_name: "created_event_status" }, { column_name: "created_event_at" }]
    return [{ id: values[2], created_event_status: values[0], created_event_at: values[1] }]
  })
})
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks() })

async function send() {
  const { announceReviewCreated } = await import("./review-events")
  return announceReviewCreated(review, actor)
}

describe("review.created announcements", () => {
  it("uses the shared envelope, factory origin, signature and only status writes", async () => {
    const result = await send()
    expect(result).toMatchObject({ id: review.id, created_event_status: "accepted" })
    const [url, request] = mocks.fetch.mock.calls[0]
    expect(url).toBe("https://factory.test/api/factory/review-events")
    expect(request.redirect).toBe("manual")
    expect(request.headers["x-miadi-event"]).toBe("review.created")
    expect(request.headers["x-miadi-signature"]).toBe(`sha256=${createHmac("sha256", "test-only-signing-secret").update(request.body).digest("hex")}`)
    const event = JSON.parse(request.body)
    expect(event.canonical_event).toBe("review.created")
    expect(event.payload.review).toMatchObject({ id: review.id, version: 1, video_id: review.video_id })
    expect(event.payload.created_by).toEqual({ kind: "agent", name: "agent" })
    expect(event.payload.created_at).toBe("2026-11-01T00:00:00.000Z")
    const writes = mocks.sql.mock.calls.filter(([parts]) => parts.join("").includes("UPDATE"))
    expect(writes).toHaveLength(1)
    expect(writes[0][0].join("")).not.toMatch(/transcript|latest_version|diver_|workflow_|title\s*=/)
  })

  it("rebuilds timestamps while keeping the same fact identity on retry", async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-11-11T01:00:00Z"))
    await send()
    vi.setSystemTime(new Date("2026-11-11T02:00:00Z"))
    mocks.fetch.mockResolvedValue(Response.json({ state: "duplicate" }))
    expect((await send()).created_event_status).toBe("duplicate")
    const first = JSON.parse(mocks.fetch.mock.calls[0][1].body)
    const second = JSON.parse(mocks.fetch.mock.calls[1][1].body)
    expect(second.captured_at).not.toBe(first.captured_at)
    expect(second.idempotency_key).toBe(first.idempotency_key)
    expect(mocks.sql.mock.calls.filter(([parts]) => parts.join("").includes("information_schema"))).toHaveLength(1)
  })

  it.each(["MIADI_FACTORY_WEBHOOK_URL", "MIADI_FACTORY_WEBHOOK_SECRET"])("handles absent %s without a request", async (name) => {
    vi.stubEnv(name, "")
    expect((await send()).created_event_status).toBe("not configured")
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("records HTTP failure without throwing", async () => {
    mocks.fetch.mockResolvedValue(Response.json({ error: "offline" }, { status: 503 }))
    expect((await send()).created_event_status).toBe("HTTP 503")
  })

  it("records an unreachable factory without throwing", async () => {
    mocks.fetch.mockRejectedValue(new Error("offline"))
    expect((await send()).created_event_status).toBe("unreachable")
  })

  it("records invalid shared-event input without sending", async () => {
    const { announceReviewCreated } = await import("./review-events")
    const result = await announceReviewCreated({ ...review, video_id: null, video_url: "https://example.test/not-youtube" }, actor)
    expect(result.created_event_status).toMatch(/^not sent · review.created:/)
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("never throws when status persistence fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    mocks.sql.mockRejectedValue(new Error("database down"))
    expect(await send()).toMatchObject({ created_event_status: "not persisted · not configured", created_event_at: null })
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("retries a failed schema check and never silently mutates schema", async () => {
    const { ensureReviewEventsSchema } = await import("./review-events")
    mocks.sql.mockResolvedValueOnce([])
    await expect(ensureReviewEventsSchema()).rejects.toThrow("migration is required")
    await expect(ensureReviewEventsSchema()).resolves.toBeUndefined()
    expect(mocks.sql).toHaveBeenCalledTimes(2)
    expect(mocks.sql.mock.calls.map(([parts]) => parts.join("")).join(" ")).not.toContain("ALTER")
  })

  it("validates plain names and defaults to agent", async () => {
    const { parseCreatedEventBy, serializeCreatedEventFields } = await import("./review-events")
    expect(parseCreatedEventBy(undefined)).toBe("agent")
    expect(parseCreatedEventBy(" Guillaume ")).toBe("Guillaume")
    for (const name of [null, 2, "", "<script>", "x".repeat(41)]) expect(parseCreatedEventBy(name)).toBeNull()
    expect(serializeCreatedEventFields(review)).toEqual({ created_event_status: null, created_event_at: null })
  })
})

describe("created event resend API", () => {
  async function post(body?: string, id = review.id) {
    const { POST } = await import("../app/api/reviews/[id]/events/created/route")
    return POST(new Request("https://review.test/api/reviews/id/events/created", { method: "POST", body }), { params: Promise.resolve({ id }) })
  }

  it("accepts an empty body and returns duplicate as success", async () => {
    mocks.fetch.mockResolvedValue(Response.json({ state: "duplicate" }))
    const response = await post()
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ id: review.id, created_event_status: "duplicate" })
  })

  it.each(["{", "null", "[]", '{"by":"<invalid>"}', '{"by":false}'])("rejects invalid body %s", async (body) => {
    expect((await post(body)).status).toBe(400)
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("requires authentication before any reads or sends", async () => {
    mocks.checkToken.mockReturnValue("Unauthorized")
    expect((await post()).status).toBe(401)
    expect(mocks.getReview).not.toHaveBeenCalled()
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it("handles invalid and missing review IDs", async () => {
    expect((await post(undefined, "bad-id")).status).toBe(400)
    mocks.getReview.mockResolvedValue(null)
    expect((await post()).status).toBe(404)
    expect(mocks.fetch).not.toHaveBeenCalled()
  })
})
