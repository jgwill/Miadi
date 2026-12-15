import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ transaction: vi.fn(), query: vi.fn() }))
vi.mock("./db", () => ({
  sql: mocks.query,
  getSql: () => Object.assign(
    (strings: TemplateStringsArray, ...values: unknown[]) => ({ strings: [...strings], values }),
    { transaction: mocks.transaction },
  ),
}))
vi.mock("./youtube", () => ({ fetchVideoMeta: vi.fn() }))

const content = "# Exact title\r\n\r\nKeep this page exactly.  \r\n"
const input = {
  type: "music",
  subject: "miadi-music:opus-17",
  subject_revision: 2,
  title: "Exact title",
  video_url: "https://example.test/opus-17",
  data: { type: "music", subject: "miadi-music:opus-17" },
  data_sha256: "b".repeat(64),
  markdown: content,
  template: { type: "music", version: 1 },
  visibility: "link" as const,
  edit_url: "https://example.test/opus-17/edit",
  by: { kind: "agent" as const, name: "Composer" },
}

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
})

describe("typed review persistence", () => {
  it("stores the exact Markdown and reports a created version", async () => {
    const data = { ...input.data, revision: 2, visibility: "link", page_url: input.edit_url, template: input.template, data_sha256: input.data_sha256 }
    const review = { id: "a425d070-fc40-43a1-8a26-024a290e8c95", latest_version: 1 }
    mocks.transaction.mockResolvedValue([[], [{ outcome: "created", review, data }]])
    const { validateTyped } = await import("./typed-review")
    const { publishTyped } = await import("./typed-store")
    const result = await publishTyped(validateTyped("music", "opus-17", input))
    expect(result).toMatchObject({ outcome: "created", review, info: { subject: input.subject, visibility: "link" } })
    const [queries] = mocks.transaction.mock.calls[0]
    expect(queries).toHaveLength(2)
    expect(queries[1].values).toContain(content)
    const statement = queries[1].strings.join("?")
    expect(statement).toContain("?::text IS NOT NULL")
    expect(statement).toMatch(/IS DISTINCT FROM\s+\?::text/)
  })

  it("returns a conflict for stale and already-taken subjects", async () => {
    const { TypedError, validateTyped } = await import("./typed-review")
    const { publishTyped } = await import("./typed-store")
    const review = { id: "a425d070-fc40-43a1-8a26-024a290e8c95", latest_version: 2 }
    for (const outcome of ["stale", "taken"]) {
      mocks.transaction.mockResolvedValueOnce([[], [{ outcome, review, data: input.data }]])
      await expect(publishTyped(validateTyped("music", "opus-17", input)))
        .rejects.toMatchObject({ message: outcome, status: 409 })
      expect(TypedError).toBeDefined()
    }
  })
})
