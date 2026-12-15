import { describe, expect, it } from "vitest"
import { TypedError, typedInfo, typedRefusal, validateTyped, withoutLeadingTitle } from "./typed-review"

const body = {
  type: "screenwalk",
  subject: "miadi-screenwalk:2612101406",
  subject_revision: 1,
  title: "A screenwalk",
  video_url: "https://youtu.be/t4Yo8-jUFwo",
  data: {
    type: "screenwalk",
    subject: "miadi-screenwalk:2612101406",
    schema: "miadi.screenwalk-review/1",
  },
  data_sha256: "a".repeat(64),
  markdown: "# A screenwalk\n\nExact page.\n",
  template: { type: "screenwalk", version: 1 },
  visibility: "private",
  edit_url: "https://miadi.sanctuaireagentique.com/screenwalks/2612101406",
  by: { kind: "agent", name: "Miadi Factory" },
}

describe("typed review title rendering", () => {
  it("removes an equal leading H1 after skipping blank lines", () => {
    expect(withoutLeadingTitle("\n  \n# Exact title\n\nBody", "Exact title"))
      .toBe("\n  \n\nBody")
  })

  it("keeps a different H1", () => {
    expect(withoutLeadingTitle("# Other title\n\nBody", "Exact title"))
      .toBe("# Other title\n\nBody")
  })

  it("leaves markdown without a leading H1 unchanged", () => {
    const markdown = "Intro\n\n# Exact title"
    expect(withoutLeadingTitle(markdown, "Exact title")).toBe(markdown)
  })
})

describe("typed review contract", () => {
  it("normalizes server-owned revision and visibility metadata", () => {
    const parsed = validateTyped("screenwalk", "2612101406", body)
    expect(parsed.data).toMatchObject({
      type: "screenwalk",
      subject: body.subject,
      revision: 1,
      visibility: "private",
      page_url: body.edit_url,
      data_sha256: body.data_sha256,
      template: body.template,
    })
    expect(parsed.markdown).toBe(body.markdown)
    expect(parsed.videoId).toBe("t4Yo8-jUFwo")
  })

  it("rejects a path/body type mismatch and a subject belonging to another key", () => {
    expect(() => validateTyped("screenwalk", "2612101406", { ...body, type: "other" }))
      .toThrowError(TypedError)
    expect(() => validateTyped("screenwalk", "2612101406", { ...body, subject: "miadi-screenwalk:2612101407" }))
      .toThrowError("subject")
  })

  it("refuses generated or manual writes to typed reviews with the source link", () => {
    const refusal = typedRefusal({ type: "screenwalk", subject: body.subject, revision: 3, visibility: "link", page_url: body.edit_url })
    expect(refusal).toEqual({
      error: "This review is written by the factory from its subject. Edit it there.",
      edit_url: body.edit_url,
    })
    expect(typedRefusal({ summary: "External review" })).toBeNull()
    expect(typedInfo({ type: "screenwalk", subject: body.subject, revision: 3, visibility: "link" }))
      .toMatchObject({ type: "screenwalk", subject_revision: 3, visibility: "link" })
  })
})
