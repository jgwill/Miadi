import { beforeEach, expect, it, vi } from "vitest"
import { parseTranscript, transcriptLabels } from "./transcript-parser"
const mocks = vi.hoisted(() => ({ sql: vi.fn(), cookie: vi.fn() }))
vi.mock("@/lib/db", () => ({ sql: mocks.sql }))
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.cookie }), headers: async () => new Headers() }))
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("PORTAL_USER", "Owner"); vi.stubEnv("PORTAL_PASSWORD", "test-only-password"); mocks.cookie.mockReturnValue(undefined) })
it("parses named speakers and preserves continuation lines", () => {
  const text = "[00:12] Speaker 1: Hello\ncontinued\n[1:02:03] Speaker 2: World\nSpeaker 1: Again"
  expect(transcriptLabels(text)).toEqual(["Speaker 1", "Speaker 2"])
  expect(parseTranscript(text, { "Speaker 1": { name: "William", by: "Owner", at: "now" } })).toEqual([
    { at: "00:12", label: "Speaker 1", speaker: "William", text: "Hello\ncontinued" },
    { at: "1:02:03", label: "Speaker 2", speaker: null, text: "World" },
    { at: null, label: "Speaker 1", speaker: "William", text: "Again" },
  ])
})
it("rejects forged editor cookies", async () => {
  const { createEditorToken, editorIdFromToken } = await import("./review-editors")
  const token = createEditorToken("00000000-0000-4000-8000-000000000001")
  expect(editorIdFromToken(token)).toBe("00000000-0000-4000-8000-000000000001")
  expect(editorIdFromToken(token + "x")).toBeNull()
})
it("checks scoped ability and revocation on every request", async () => {
  const { createEditorToken, canChange } = await import("./review-editors")
  const token = createEditorToken("00000000-0000-4000-8000-000000000001")
  mocks.cookie.mockImplementation((key) => key === "miadi_review_editor" ? { value: token } : undefined)
  mocks.sql.mockResolvedValueOnce([{ name: "Editor", abilities: ["edit"] }]).mockResolvedValueOnce([{ name: "Editor", abilities: ["edit"] }]).mockResolvedValueOnce([])
  expect(await canChange("review-a", "edit")).toMatchObject({ name: "Editor" })
  expect(await canChange("review-a", "workflow")).toBeNull()
  expect(await canChange("review-a", "edit")).toBeNull()
  expect(mocks.sql.mock.calls[0].at(-1)).toBe("review-a")
})
