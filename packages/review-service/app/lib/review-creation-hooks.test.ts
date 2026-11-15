import { beforeEach, describe, expect, it, vi } from "vitest"

const m = vi.hoisted(() => ({
  after: vi.fn(), announce: vi.fn(), find: vi.fn(), stub: vi.fn(), generate: vi.fn(), latest: vi.fn(), get: vi.fn(), importMarkdown: vi.fn(), auth: vi.fn(), portalAuth: vi.fn(),
}))
vi.mock("next/server", () => ({ after: m.after }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`redirect:${url}`) } }))
vi.mock("./review-events", () => ({ announceReviewCreated: m.announce }))
vi.mock("./auth-token", () => ({ checkToken: m.auth }))
vi.mock("./portal-auth", () => ({ requirePortalAuthorization: m.portalAuth }))
vi.mock("./public-url", () => ({ getOrigin: () => "https://review.test", reviewPath: (id: string) => `/review/${id}` }))
vi.mock("./transcript", () => ({ attachTranscript: vi.fn(() => { throw new Error("Must not transcribe") }) }))
vi.mock("./diver", () => ({ setDiverReady: vi.fn() }))
vi.mock("./workflow", () => ({ ownerName: () => "Guillaume" }))
vi.mock("./youtube", async importOriginal => ({ ...await importOriginal<object>(), fetchVideoMeta: vi.fn(async () => ({ title: "Video" })) }))
vi.mock("./reviews-store", () => ({
  createReviewRow: vi.fn(), createStubReview: m.stub, findReviewByVideoId: m.find, generateAndStoreVersion: m.generate,
  getLatestVersion: m.latest, getReview: m.get, importMarkdownVersion: m.importMarkdown,
  deleteReview: vi.fn(), storeEditedVersion: vi.fn(), updateReviewVideo: vi.fn(), listReviews: vi.fn(),
}))

import { POST as create } from "../app/api/reviews/route"
import { POST as importReview } from "../app/api/reviews/import/route"
import { POST as newVersion } from "../app/api/reviews/[id]/versions/route"
import { createReview } from "../app/review/manage/actions"
import { resendCreatedEventFromPortal } from "../app/review/[id]/actions"

const review = { id: "a425d070-fc40-43a1-8a26-024a290e8c95", video_id: "dQw4w9WgXcQ", video_url: "https://youtu.be/dQw4w9WgXcQ", title: "Video", latest_version: 0, created_at: "2026-11-01T00:00:00Z" }
const version = { version: 1, title: "Review", model: "existing-model", data: {}, markdown: "# Review", created_at: review.created_at }
const params = { params: Promise.resolve({ id: review.id }) }
const req = (body: unknown) => new Request("https://review.test/api/reviews", { method: "POST", body: JSON.stringify(body) })

beforeEach(() => {
  vi.resetAllMocks()
  m.stub.mockResolvedValue(review)
  m.generate.mockResolvedValue(version)
  m.get.mockResolvedValue(review)
  m.latest.mockResolvedValue(version)
  m.importMarkdown.mockResolvedValue({ review, version })
  m.announce.mockResolvedValue({ id: review.id, created_event_status: "accepted" })
})

async function runAfter() {
  expect(m.after).toHaveBeenCalledTimes(1)
  expect(m.announce).not.toHaveBeenCalled()
  await m.after.mock.calls[0][0]()
}

describe("post-response creation announcements", () => {
  it("keeps the existing 201 response and does not wait for the factory", async () => {
    m.announce.mockImplementation(() => new Promise(() => {}))
    const response = await create(req({ url: review.video_url }))
    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id: review.id, review_url: `/review/${review.id}`, url: `https://review.test/review/${review.id}`, reused: false, ...version })
    expect(m.after).toHaveBeenCalledTimes(1)
    expect(m.announce).not.toHaveBeenCalled()
  })

  it("announces created reviews with the agent actor after response", async () => {
    await create(req({ url: review.video_url }))
    await runAfter()
    expect(m.announce).toHaveBeenCalledWith(expect.objectContaining({ id: review.id }), { by: "agent", kind: "agent" })
  })

  it("does not announce reused reviews", async () => {
    m.find.mockResolvedValue({ ...review, latest_version: 1 })
    const response = await create(req({ url: review.video_url }))
    expect(response.status).toBe(200)
    expect((await response.json()).reused).toBe(true)
    expect(m.after).not.toHaveBeenCalled()
    expect(m.generate).not.toHaveBeenCalled()
  })

  it("does not announce failed generations", async () => {
    m.generate.mockRejectedValue(new Error("generation failed"))
    expect((await create(req({ url: review.video_url }))).status).toBe(502)
    expect(m.after).not.toHaveBeenCalled()
  })

  it("announces first manual imports but not subsequent imports", async () => {
    expect((await importReview(req({ url: review.video_url, markdown: "# Review" }))).status).toBe(201)
    await runAfter()
    m.after.mockClear()
    m.importMarkdown.mockResolvedValue({ review, version: { ...version, version: 2 } })
    expect((await importReview(req({ url: review.video_url, markdown: "# Updated" }))).status).toBe(201)
    expect(m.after).not.toHaveBeenCalled()
  })

  it("announces recovered stubs, not normal new versions", async () => {
    expect((await newVersion(req({}), params)).status).toBe(201)
    await runAfter()
    m.after.mockClear()
    m.get.mockResolvedValue({ ...review, latest_version: 1 })
    m.generate.mockResolvedValue({ ...version, version: 2 })
    expect((await newVersion(req({}), params)).status).toBe(201)
    expect(m.after).not.toHaveBeenCalled()
  })

  it.each([false, true])("announces portal creation after redirect, manual=%s", async manual => {
    const form = new FormData()
    form.set("url", review.video_url)
    if (manual) form.set("markdown", "# Review")
    await expect(createReview(form)).rejects.toThrow("redirect:/review/manage?selected=")
    expect(m.portalAuth).toHaveBeenCalledOnce()
    await runAfter()
    expect(m.announce).toHaveBeenCalledWith(expect.objectContaining({ id: review.id }), { by: "Guillaume", kind: "person" })
  })

  it("does not announce reused portal reviews", async () => {
    m.find.mockResolvedValue({ ...review, latest_version: 1 })
    const form = new FormData()
    form.set("url", review.video_url)
    await expect(createReview(form)).rejects.toThrow("redirect:")
    expect(m.after).not.toHaveBeenCalled()
  })

  it("portal resend checks authorization before reading or sending", async () => {
    const form = new FormData()
    form.set("id", review.id)
    m.portalAuth.mockRejectedValueOnce(new Error("Unauthorized"))
    await expect(resendCreatedEventFromPortal(form)).rejects.toThrow("Unauthorized")
    expect(m.get).not.toHaveBeenCalled()
    expect(m.announce).not.toHaveBeenCalled()
    await resendCreatedEventFromPortal(form)
    expect(m.announce).toHaveBeenCalledWith(review, { by: "Guillaume", kind: "person" })
  })
})
