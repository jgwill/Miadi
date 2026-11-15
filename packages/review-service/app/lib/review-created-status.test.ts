import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { ReviewRow } from "./db"

vi.mock("@/app/review/[id]/actions", () => ({ resendCreatedEventFromPortal: async () => {} }))
import { ReviewCreatedStatus } from "@/components/review-created-status"

const review: ReviewRow = {
  id: "a425d070-fc40-43a1-8a26-024a290e8c95", video_id: "dQw4w9WgXcQ", video_url: "https://youtu.be/dQw4w9WgXcQ",
  title: "Review", channel: null, latest_version: 1, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-02T00:00:00Z",
}
beforeEach(() => vi.stubGlobal("React", React))
afterEach(() => vi.unstubAllGlobals())

function render(status: string | null) {
  return renderToStaticMarkup(React.createElement(ReviewCreatedStatus, { review: { ...review, created_event_status: status, created_event_at: "2026-11-11T02:40:00Z" } }))
}

describe("owner announcement line", () => {
  it.each(["accepted", "duplicate"])("renders %s with the attempt time", status => {
    const html = render(status)
    expect(html).toContain("Announced to the factory")
    expect(html).toContain("11 Nov")
    expect(html).toContain("02:40 UTC")
    expect(html).not.toContain("Send again")
  })
  it("explains missing configuration", () => {
    expect(render("not configured")).toContain("Not announced: the factory webhook is not configured")
    expect(render("not configured")).not.toContain("Send again")
  })
  it.each(["HTTP 503", "unreachable", null])("offers a server-action resend for %s", status => {
    const html = render(status)
    expect(html).toContain(`Not announced (${status ?? "not yet sent"})`)
    expect(html).toContain("Send again")
    expect(html).toContain(`value="${review.id}"`)
    expect(html).toContain("<form")
  })
  it("escapes failure status rather than rendering it as markup", () => {
    expect(render("<script>alert(1)</script>")).toContain("&lt;script&gt;")
  })
})
