import { describe, expect, it } from "vitest"
import { extractMarkdownTitle, isNonEmptyMarkdown } from "./manual-import"

describe("manual import helpers", () => {
  it("extracts the first H1", () => {
    expect(extractMarkdownTitle("intro\n# Review title\n\nBody")).toBe("Review title")
  })

  it("ignores H1-like text inside fenced code", () => {
    const markdown = "```md\n# Not the title\n```\n# Actual title\nBody"
    expect(extractMarkdownTitle(markdown)).toBe("Actual title")
  })

  it("supports tilde fences and closing hashes", () => {
    const markdown = "~~~\n# Hidden\n~~~\n# Visible title ###"
    expect(extractMarkdownTitle(markdown)).toBe("Visible title")
  })

  it("returns null when no H1 exists", () => {
    expect(extractMarkdownTitle("## Secondary heading\nBody")).toBeNull()
  })

  it("requires non-whitespace markdown", () => {
    expect(isNonEmptyMarkdown("\n # Review\n")).toBe(true)
    expect(isNonEmptyMarkdown("  \n\t")).toBe(false)
    expect(isNonEmptyMarkdown(null)).toBe(false)
  })
})
