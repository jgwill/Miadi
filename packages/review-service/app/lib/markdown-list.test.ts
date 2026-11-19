import { describe, expect, it } from "vitest"
import { exitEmptyMarkdownList } from "./markdown-list"

describe("exitEmptyMarkdownList", () => {
  it.each([
    ["* first\n* ", "* first\n"],
    ["- first\n- ", "- first\n"],
    ["1. first\n2. ", "1. first\n"],
    ["- [ ] first\n- [ ] ", "- [ ] first\n"],
  ])("removes an empty repeated marker from %j", (markdown, expected) => {
    expect(exitEmptyMarkdownList(markdown, markdown.length, markdown.length)).toEqual({
      markdown: expected,
      caret: expected.length,
    })
  })

  it("does not exit a list item containing text", () => {
    const markdown = "* first\n* second"
    expect(exitEmptyMarkdownList(markdown, markdown.length, markdown.length)).toBeNull()
  })

  it("does not alter a selection or a marker with content after the caret", () => {
    expect(exitEmptyMarkdownList("* first\n* ", 8, 10)).toBeNull()
    expect(exitEmptyMarkdownList("* first\n* later", 10, 10)).toBeNull()
  })
})
