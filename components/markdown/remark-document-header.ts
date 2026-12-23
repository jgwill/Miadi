/**
 * remarkDocumentHeader — lift a document's opening into a real header.
 *
 * Chronicle scripts and chapters open in one of a few written shapes, and
 * rendered as plain markdown each one reads as body text: a `# Title`, then
 * either a `## Metadata` list of `Key: value` items, a paragraph of
 * `Key: value` lines, YAML frontmatter, or an italic standfirst. This plugin
 * reads that opening from the syntax tree and replaces it with one node that
 * renders as:
 *
 *   <header class="md-doc-header">
 *     <p class="md-doc-kicker">Chapter 1</p>
 *     <h1 class="md-doc-title">…</h1>
 *     <div class="md-doc-lede">…</div>
 *     <dl class="md-doc-meta"><div><dt>Born</dt><dd>…</dd></div>…</dl>
 *   </header>
 *
 * Nothing is dropped except what the header already says: a `Title:` row equal
 * to the title, an `Episode:` row equal to the kicker's number, and — when the
 * caller passes `pageTitle` — a title (with its kicker) the page already shows.
 * A row that disagrees with the title stays visible.
 *
 * The custom nodes carry `data.hName`, so remark-rehype turns them into plain
 * elements and any markdown renderer on the unified pipeline can style them.
 * Ref: jgwill/Miadi#506.
 */

import { load as loadYaml } from "js-yaml"
import type { List, Paragraph, PhrasingContent, Root, RootContent } from "mdast"

export interface DocumentHeaderOptions {
  /** A title the surrounding page already shows. A header title equal to it
   *  is omitted together with its kicker, so the page does not say it twice. */
  pageTitle?: string
}

interface MetaRow {
  key: string
  value: PhrasingContent[]
}

/** Parts of a title line that name a place in a series rather than the work. */
const KICKER_RE =
  /^(?:the\s+)?(?:miadi\s+chronicle|chronicle|episode|ep\.?|chapter|ch\.?|part|interlude|act|book|prologue|epilogue|appendix)\b/i
/** `Key: value` at the start of a line. The space after the colon keeps
 *  `https://…` from reading as a key. */
const KEY_RE = /^\s*([A-Za-z][A-Za-z0-9 _'’()/&.-]{0,39}?)\s*:(?:\s+|$)/
const METADATA_HEADING_RE = /^(?:episode\s+|chapter\s+)?(?:metadata|meta|details)$/i
const TITLE_SPLIT_RE = /\s+[—–]\s+|\s+-{1,2}\s+/
/** `Chapter 3. ASGO, from code to package`: a numbered place, then the title after a
 *  point, a colon or a middle dot. Read whole, a short one passed for a kicker and
 *  the title was lost (jgwill/Miadi#1347). */
const NUMBERED_RE = /^((?:episode|ep\.?|chapter|ch\.?|part|interlude|act|book|appendix)\s+\d+)\s*[.:·]\s+(\S.*)$/i

export function remarkDocumentHeader(options: DocumentHeaderOptions = {}) {
  return (tree: Root) => {
    const found = readOpening(tree.children, options)
    if (!found) return
    tree.children.splice(0, found.consumed, ...(found.node ? [found.node] : []))
  }
}

function readOpening(
  children: RootContent[],
  options: DocumentHeaderOptions,
): { consumed: number; node: RootContent | null } | null {
  let i = 0
  const rows: MetaRow[] = []
  const lede: Paragraph[] = []
  let kicker: string[] = []
  let title: PhrasingContent[] | null = null

  const first = children[0] as { type: string; value?: string } | undefined
  if (first?.type === "yaml") {
    rows.push(...yamlRows(first.value ?? ""))
    i++
  }

  const h1 = children[i]
  if (h1?.type === "heading" && h1.depth === 1) {
    ;({ kicker, title } = splitTitle(h1.children))
    i++
  }

  // The opening ends at the first node that is not metadata or a standfirst.
  while (i < children.length) {
    const node = children[i]
    if (node.type === "paragraph") {
      const found = paragraphRows(node, 2)
      if (found) {
        rows.push(...found)
        i++
        continue
      }
      if (isLede(node)) {
        lede.push(node)
        i++
        continue
      }
      break
    }
    if (node.type === "heading" && METADATA_HEADING_RE.test(plainText(node.children).trim())) {
      const next = children[i + 1]
      const found =
        next?.type === "list" ? listRows(next) : next?.type === "paragraph" ? paragraphRows(next, 1) : null
      if (!found) break
      rows.push(...found)
      i += 2
      continue
    }
    break
  }

  if (i === 0) return null
  // A rule drawn under the opening only separated it from the body; the
  // header does that now.
  if (children[i]?.type === "thematicBreak") i++

  // With every kicker part and no title left, the title lives in a row.
  if (!title) {
    const at = rows.findIndex((r) => /^title$/i.test(r.key))
    if (at >= 0) title = rows.splice(at, 1)[0].value
  }
  const titleText = title ? plainText(title) : ""

  const kept = rows.filter((r) => {
    const key = r.key.toLowerCase()
    const value = normalize(plainText(r.value))
    if (key === "title") return value !== normalize(titleText)
    if (key === "episode") return !kicker.some((k) => sameNumber(k, value))
    return true
  })

  const showTitle = title && !(options.pageTitle && normalize(options.pageTitle) === normalize(titleText))

  const parts: RootContent[] = []
  if (showTitle && kicker.length > 0) {
    parts.push(el("p", "md-doc-kicker", [{ type: "text", value: kicker.join(" · ") }]))
  }
  if (showTitle && title) {
    parts.push({ type: "heading", depth: 1, children: title, data: { hProperties: { className: ["md-doc-title"] } } } as RootContent)
  }
  if (lede.length > 0) parts.push(el("div", "md-doc-lede", lede))
  if (kept.length > 0) {
    parts.push(
      el(
        "dl",
        "md-doc-meta",
        kept.map((r) => el("div", "md-doc-row", [el("dt", null, [{ type: "text", value: r.key }]), el("dd", null, r.value)])),
      ),
    )
  }

  return { consumed: i, node: parts.length > 0 ? el("header", "md-doc-header", parts) : null }
}

/** `Episode 345 — A Review Enters…` → kicker `Episode 345`, title `A Review…`. */
function splitTitle(children: PhrasingContent[]): { kicker: string[]; title: PhrasingContent[] | null } {
  if (!children.every((c) => c.type === "text")) return { kicker: [], title: children }
  const parts = plainText(children).trim().split(TITLE_SPLIT_RE)
  const numbered = NUMBERED_RE.exec(parts[0])
  if (numbered) parts.splice(0, 1, numbered[1], numbered[2])
  const kicker: string[] = []
  while (kicker.length < parts.length && parts[kicker.length].length <= 40 && KICKER_RE.test(parts[kicker.length])) {
    kicker.push(parts[kicker.length])
  }
  const rest = parts.slice(kicker.length).join(" — ")
  return { kicker, title: rest ? [{ type: "text", value: rest }] : null }
}

/** Rows from a paragraph whose every line is `Key: value`, or null. */
function paragraphRows(node: Paragraph, minRows: number): MetaRow[] | null {
  const lines = splitLines(node.children)
  if (lines.length < minRows) return null
  const rows: MetaRow[] = []
  for (const line of lines) {
    const row = lineRow(line)
    if (!row) return null
    rows.push(row)
  }
  return rows
}

/** Rows from a list whose every item is a single `Key: value` line, or null. */
function listRows(node: List): MetaRow[] | null {
  const rows: MetaRow[] = []
  for (const item of node.children) {
    const only = item.children.length === 1 ? item.children[0] : null
    const found = only?.type === "paragraph" ? paragraphRows(only, 1) : null
    if (!found || found.length !== 1) return null
    rows.push(found[0])
  }
  return rows.length > 0 ? rows : null
}

/** Split phrasing content at soft line endings and hard breaks. */
function splitLines(children: PhrasingContent[]): PhrasingContent[][] {
  const lines: PhrasingContent[][] = [[]]
  for (const child of children) {
    if (child.type === "break") {
      lines.push([])
    } else if (child.type === "text" && child.value.includes("\n")) {
      child.value.split("\n").forEach((piece, n) => {
        if (n > 0) lines.push([])
        if (piece) lines[lines.length - 1].push({ type: "text", value: piece })
      })
    } else {
      lines[lines.length - 1].push(child)
    }
  }
  return lines.filter((line) => plainText(line).trim() !== "")
}

/** `Key: value` or `**Key:** value` → a row; anything else → null. */
function lineRow(line: PhrasingContent[]): MetaRow | null {
  const [head, ...rest] = line
  if (head?.type === "text") {
    const m = KEY_RE.exec(head.value)
    if (!m || m[1].split(/\s+/).length > 5) return null
    const tail = head.value.slice(m[0].length)
    return { key: m[1].trim(), value: trimStart(tail ? [{ type: "text", value: tail }, ...rest] : rest) }
  }
  if (head?.type === "strong") {
    const label = plainText(head.children).trim()
    const next = rest[0]
    if (label.endsWith(":")) return { key: label.slice(0, -1).trim(), value: trimStart(rest) }
    if (next?.type === "text" && next.value.startsWith(":")) {
      return { key: label, value: trimStart([{ type: "text", value: next.value.slice(1) }, ...rest.slice(1)]) }
    }
  }
  return null
}

/** A paragraph that is one italic span: the author's standfirst. */
function isLede(node: Paragraph): boolean {
  const meaningful = node.children.filter((c) => !(c.type === "text" && c.value.trim() === ""))
  return meaningful.length === 1 && meaningful[0].type === "emphasis"
}

function yamlRows(source: string): MetaRow[] {
  let data: unknown
  try {
    data = loadYaml(source)
  } catch {
    return []
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return []
  const rows: MetaRow[] = []
  for (const [key, raw] of Object.entries(data as Record<string, unknown>)) {
    const value = scalarText(raw)
    if (value === null) continue
    const label = key.replace(/[_-]+/g, " ")
    rows.push({ key: label.charAt(0).toUpperCase() + label.slice(1), value: [{ type: "text", value }] })
  }
  return rows
}

/** Scalars and lists of scalars read as text; nested structure is left out. */
function scalarText(raw: unknown): string | null {
  if (raw instanceof Date) return raw.toISOString().slice(0, 10)
  if (["string", "number", "boolean"].includes(typeof raw)) return String(raw)
  if (Array.isArray(raw) && raw.length > 0 && raw.every((v) => ["string", "number", "boolean"].includes(typeof v))) {
    return raw.join(", ")
  }
  return null
}

function trimStart(nodes: PhrasingContent[]): PhrasingContent[] {
  const [head, ...rest] = nodes
  if (head?.type !== "text") return nodes
  const value = head.value.replace(/^\s+/, "")
  return value ? [{ ...head, value }, ...rest] : rest
}

function plainText(nodes: ReadonlyArray<PhrasingContent | RootContent>): string {
  return nodes
    .map((n) => ("value" in n && typeof n.value === "string" ? n.value : "children" in n ? plainText(n.children as PhrasingContent[]) : ""))
    .join("")
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/[\s.:;,!]+$/, "")
    .trim()
}

/** `Episode 345` and `345`, or `Episode 001` and `1`, name the same number. */
function sameNumber(kicker: string, value: string): boolean {
  const a = /(\d+)\s*$/.exec(kicker)?.[1]
  return a !== undefined && /^\d+$/.test(value) && Number(a) === Number(value)
}

/** An mdast node that remark-rehype turns into `<tag class=…>`. */
function el(tag: string, className: string | null, children: unknown[]): RootContent {
  return {
    type: "documentHeaderPart",
    data: { hName: tag, hProperties: className ? { className: [className] } : {} },
    children,
  } as unknown as RootContent
}
