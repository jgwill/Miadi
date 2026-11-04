/**
 * What a shelf report is, read from its own Markdown, for a shelf a person can look through: its
 * title, its opening, how long it is, what is inside, how many sources it cites. Everything here is
 * computed from the file; nothing is summarised or invented. jgwill/Miadi#879.
 */

export interface ReportDigest {
  title: string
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

/** `jacqueline-m-quinless-…-261029-0e1f…` → `jacqueline m quinless …`: the date and uuid a folder name ends in are not its name. */
export function folderTitle(name: string): string {
  const bare = name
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

export function digestReport(markdown: string, folder: string): ReportDigest {
  // Code fences are not prose and their lines are not headings.
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n/, "").replace(/^(```|~~~)[\s\S]*?^\1\s*$/gm, "")
  const lines = body.split("\n")
  const h1 = lines.find((l) => /^#\s+\S/.test(l))
  const headings = lines.filter((l) => /^#{2,3}\s+\S/.test(l)).map((l) => plain(l.replace(/^#+\s+/, "")))
  let excerpt: string | undefined
  for (const block of body.split(/\n\s*\n/)) {
    const t = block.trim()
    if (!t || /^(#|\||>|[-*+]\s|\d+\.\s|!\[|<|---|===)/.test(t)) continue
    const p = plain(t)
    if (p.split(" ").length < 8) continue
    // A provenance line carrying an id is not what the report is about.
    if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(p)) continue
    excerpt = p.length > MAX_EXCERPT ? `${p.slice(0, MAX_EXCERPT).replace(/\s+\S*$/, "")}…` : p
    break
  }
  const words = plain(body.replace(/^#+\s+/gm, "")).split(" ").filter(Boolean).length
  return {
    title: h1 ? plain(h1.replace(/^#\s+/, "")) : folderTitle(folder),
    ...(excerpt ? { excerpt } : {}),
    words,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    headings: headings.slice(0, MAX_HEADINGS),
    sections: headings.length,
    sources: new Set(markdown.match(/https?:\/\/[^\s)\]>"']+/g) ?? []).size,
  }
}
