const EMPTY_LIST_MARKER = /^(?:[-*] |\d+\. |- \[(?: |x|X)\] )$/

export type MarkdownListExit = {
  markdown: string
  caret: number
}

export function exitEmptyMarkdownList(
  markdown: string,
  selectionStart: number,
  selectionEnd: number,
): MarkdownListExit | null {
  if (selectionStart !== selectionEnd) return null

  const lineStart = markdown.lastIndexOf("\n", selectionStart - 1) + 1
  const nextLineBreak = markdown.indexOf("\n", selectionStart)
  const lineEnd = nextLineBreak === -1 ? markdown.length : nextLineBreak
  if (selectionStart !== lineEnd) return null

  const currentLine = markdown.slice(lineStart, selectionStart)
  if (!EMPTY_LIST_MARKER.test(currentLine)) return null

  return {
    markdown: markdown.slice(0, lineStart) + markdown.slice(selectionStart),
    caret: lineStart,
  }
}
