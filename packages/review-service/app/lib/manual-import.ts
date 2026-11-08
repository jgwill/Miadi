export const MANUAL_IMPORT_MODEL = "manual-import"

/** Extracts the first ATX H1 outside fenced code blocks without changing input. */
export function extractMarkdownTitle(markdown: string): string | null {
  let fence: "`" | "~" | null = null

  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      const marker = fenceMatch[1][0] as "`" | "~"
      if (fence === marker) fence = null
      else if (!fence) fence = marker
      continue
    }

    if (fence) continue

    const heading = line.match(/^#\s+(.+?)\s*#*\s*$/)
    if (heading?.[1]) return heading[1].trim()
  }

  return null
}

/**
 * Title convention for manually-entered reviews: the FIRST non-empty line is
 * the title. Strips any leading Markdown heading markers (`#`) and trailing
 * closing hashes so both "# My title" and "My title" yield "My title".
 */
export function extractFirstLineTitle(markdown: string): string | null {
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const cleaned = line
      .replace(/^#{1,6}\s*/, "")
      .replace(/\s*#*\s*$/, "")
      .trim()
    return cleaned || null
  }
  return null
}

export function isNonEmptyMarkdown(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}
