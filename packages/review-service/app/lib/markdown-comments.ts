const HTML_COMMENT_PATTERN = /<!--[\s\S]*?-->/g

export function stripMarkdownComments(markdown: string) {
  return markdown.replace(HTML_COMMENT_PATTERN, "")
}
