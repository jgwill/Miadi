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

export function isNonEmptyMarkdown(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}
