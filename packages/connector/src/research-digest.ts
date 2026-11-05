/**
 * What a shelf report is, read from its own Markdown, for a shelf a person can look through: its
 * title, its opening, how long it is, what is inside, how many sources it cites. Everything here is
 * computed from the file; nothing is summarised or invented. jgwill/Miadi#879.
 */

export interface ReportDigest {
  title: string
  /** The document names itself; otherwise the title is its folder's name. */
  titled: boolean
  /** The report's first paragraph of prose, without Markdown marks. */
  excerpt?: string
  words: number
  minutes: number
  /** Its `##` and `###` headings, in order. */
  headings: string[]
  sections: number
  /** Distinct web addresses it cites. */
  sources: number
}

const WORDS_PER_MINUTE = 230
const MAX_HEADINGS = 6
const MAX_EXCERPT = 280
/** A stray fence must not swallow a report: a block longer than this is not treated as code. */
const MAX_FENCE_LINES = 60
const MAX_TITLE = 100

/** `jacqueline-m-quinless-…-261029-0e1f…` → `jacqueline m quinless …`: the date and uuid a folder name ends in are not its name. */
export function folderTitle(name: string): string {
  const bare = name
    .replace(/^ep\d+[-_]/i, "")
    .replace(/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "")
    .replace(/-\d{6,10}(-[0-9a-f]{6,})?$/i, "")
    .replace(/[-_]+/g, " ")
    .trim()
  return bare ? bare[0].toUpperCase() + bare.slice(1) : name
}

function plain(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`*_~]+/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** The lines outside fenced code, with a fence left alone when no close comes within reach. */
function outsideFences(lines: string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const open = /^(```|~~~)/.exec(lines[i]!)
    if (!open) {
      out.push(lines[i]!)
      continue
    }
    const close = lines.slice(i + 1, i + 1 + MAX_FENCE_LINES).findIndex((l) => l.trimEnd() === open[1])
    if (close < 0) continue
    i += close + 1
  }
  return out
}

/** A heading that is a prompt, a command or a chat fragment is not the document's name. */
const nameable = (t: string) => t.length > 0 && t.length <= MAX_TITLE && !/^@/.test(t) && !/\s--[a-z]/.test(t) && !/^(hey|hi|ok|okay|so|please|can you|could you)\b/i.test(t)
/** How a document was made is not what it is about. */
const PROVENANCE = /^(parent vessel|inquiry vessel|author role|mission|seed for|for the author's review|rendered from|status:|date:|woven to|generated)\b|\/(srv|workspace|a\/src|home)\/|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

export function digestReport(markdown: string, folder: string): ReportDigest {
  const clean = outsideFences(markdown.replace(/^---\n[\s\S]*?\n---\n/, "").split("\n"))
  const body = clean.join("\n")
  const h1 = clean.find((l) => /^#\s+\S/.test(l))
  const h1Text = h1 ? plain(h1.replace(/^#\s+/, "")) : ""
  const headings = clean.filter((l) => /^#{2,3}\s+\S/.test(l)).map((l) => plain(l.replace(/^#+\s+/, "")))
  let excerpt: string | undefined
  for (const block of body.split(/\n\s*\n/)) {
    const t = block.trim()
    if (!t || /^(#|\||>|[-*+]\s|\d+\.\s|!\[|<|---|===)/.test(t)) continue
    const p = plain(t)
    if (p.split(" ").length < 8 || PROVENANCE.test(p)) continue
    excerpt = p.length > MAX_EXCERPT ? `${p.slice(0, MAX_EXCERPT).replace(/\s+\S*$/, "")}…` : p
    break
  }
  const words = plain(body.replace(/^#+\s+/gm, "")).split(" ").filter(Boolean).length
  const titled = nameable(h1Text)
  return {
    title: titled ? h1Text : folderTitle(folder),
    titled,
    ...(excerpt ? { excerpt } : {}),
    words,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    headings: headings.slice(0, MAX_HEADINGS),
    sections: headings.length,
    sources: new Set(markdown.match(/https?:\/\/[^\s)\]>"']+/g) ?? []).size,
  }
}

/**
 * The text as the page shows it. A stray fence would turn the rest of a report into one code box, so
 * a fence with no close in reach is left out of the display. The file itself is never changed.
 */
export function readableMarkdown(markdown: string): { markdown: string; repaired: boolean } {
  const lines = markdown.split("\n")
  const out: string[] = []
  let repaired = false
  for (let i = 0; i < lines.length; i++) {
    const open = /^(```|~~~)/.exec(lines[i]!)
    if (!open) {
      out.push(lines[i]!)
      continue
    }
    const close = lines.slice(i + 1, i + 1 + MAX_FENCE_LINES).findIndex((l) => l.trimEnd() === open[1])
    if (close < 0) {
      repaired = true
      continue
    }
    out.push(...lines.slice(i, i + close + 2))
    i += close + 1
  }
  return { markdown: out.join("\n"), repaired }
}
