/**
 * Find the chronicle, ceremony and circle references in a piece of text
 * (jgwill/Miadi#706).
 *
 * A web page folds `{{ … }}` directives into links and lets its markdown
 * parser hand it each href (`app/chronicle/lib/dsl.ts`). A terminal has no
 * such parser, so this module scans the text once and returns every reference
 * with its position, in the forms SPEC.md §3 and §9 allow:
 *
 * - directive: `{{ miadi-chronicle:126 | label="Mila" }}`, `{{ ceremony:cede9d8f }}`,
 *   `{{ circle:1790153219791:zv10r2 }}`, `{{ miadi-circle:… }}`
 * - link: `[text](miadi-chronicle:126)`
 * - autolink: `<miadi-ceremony:…>`
 * - bare: `**Episode:** miadi-chronicle://349`, as ceremony notes are written
 *
 * Code spans and fenced blocks are skipped, and every candidate must parse
 * with `parseMiadiChronicleUri` or `parseWheelRefUri`, so nothing malformed
 * becomes a chip. Short wheel forms expand by syntax alone, as the app does:
 * a ceremony UUID prefix stays a prefix, for the wheel to match or refuse.
 * Pure, no I/O.
 */

import {
  canonicalWheelRef,
  parseMiadiChronicleUri,
  parseWheelRefUri,
  type WheelRefKind,
} from "./chronicle-dsl.js"

export type TextReferenceKind = "chronicle" | WheelRefKind
export type TextReferenceForm = "directive" | "link" | "autolink" | "bare"

export interface TextReference {
  /** Offset of the first character of `raw` in the text. */
  start: number
  /** Offset just past `raw`. */
  end: number
  /** The source text of the whole reference, brackets and braces included. */
  raw: string
  kind: TextReferenceKind
  form: TextReferenceForm
  /** The reference to resolve: a `miadi-chronicle:` URI as written, or a canonical `miadi-ceremony:` / `miadi-circle:` URI. */
  uri: string
  /** The words the author gave it (link text or `label=`), if any. */
  label?: string
  /** Rendering options (`show`, `label`, …) from a directive tail or `mc.*` params. */
  options: Record<string, string>
}

// Directives are single-line, and their option tail is one quantifier (the
// app's review found a cubic backtrack with three: jgwill/Miadi#680, F2).
const CHRONICLE_DIRECTIVE_RE = /\{\{[ \t]*(miadi-chronicle:(?:\/\/)?[^|}\s]+)[ \t]*(?:\|([^}\n]*))?\}\}/gi
const WHEEL_DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-)?(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~:-]+)\/?[ \t]*(?:\|([^}\n]*))?\}\}/gi
const LINK_RE = /\[((?:\\.|[^\]\\\n])*)\]\((miadi-(?:chronicle|ceremony|circle):[^)\s]+)\)/gi
const AUTOLINK_RE = /<(miadi-(?:chronicle|ceremony|circle):[^>\s]+)>/gi
const BARE_RE = /miadi-(?:chronicle|ceremony|circle):(?:\/\/)?[A-Za-z0-9._~:/?=&%#+-]+/gi
const CODE_RE = /```[\s\S]*?(?:```|$(?![\s\S]))|~~~[\s\S]*?(?:~~~|$(?![\s\S]))|`[^`\n]+`/g
const HEX_ID_RE = /^[0-9a-f][0-9a-f-]*$/i
const OPTION_RE = /([A-Za-z0-9._~-]+)\s*=\s*(?:"([^"\n]*)"|([A-Za-z0-9._~/-]+))/g

function parseOptionTail(tail: string | undefined): Record<string, string> {
  const options: Record<string, string> = {}
  if (!tail) return options
  for (const m of tail.matchAll(OPTION_RE)) options[m[1]] = m[2] !== undefined ? m[2] : m[3]
  return options
}

/** The wheel id a short form names: `circle:<rest>`, a ceremony UUID (or prefix), or `ceremony:<rest>`. */
export function expandWheelShortForm(kind: WheelRefKind, rest: string): string {
  if (kind === "circle") return `circle:${rest}`
  return HEX_ID_RE.test(rest) ? rest : `ceremony:${rest}`
}

type Candidate = Omit<TextReference, "start" | "end" | "raw">

/** Parse one href or bare mention into a reference, or null. */
function fromUri(uri: string, form: TextReferenceForm, label?: string): Candidate | null {
  const chronicle = parseMiadiChronicleUri(uri)
  if (chronicle) {
    const authored = label ?? chronicle.options.label
    return { kind: "chronicle", form, uri: chronicle.uri, options: chronicle.options, ...(authored ? { label: authored } : {}) }
  }
  const wheel = parseWheelRefUri(uri)
  if (wheel) {
    const authored = label ?? wheel.options.label
    return { kind: wheel.kind, form, uri: wheel.canonical, options: wheel.options, ...(authored ? { label: authored } : {}) }
  }
  return null
}

function scan(text: string, offset: number, out: TextReference[]): void {
  const taken: Array<[number, number]> = []
  const free = (start: number, end: number) => taken.every(([s, e]) => end <= s || start >= e)
  const add = (start: number, raw: string, candidate: Candidate | null) => {
    const end = start + raw.length
    if (!candidate || !free(start, end)) return
    taken.push([start, end])
    out.push({ start: offset + start, end: offset + end, raw, ...candidate })
  }

  for (const m of text.matchAll(CHRONICLE_DIRECTIVE_RE)) {
    const options = parseOptionTail(m[2])
    const found = fromUri(m[1], "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  for (const m of text.matchAll(WHEEL_DIRECTIVE_RE)) {
    const kind = m[2].toLowerCase() as WheelRefKind
    const id = m[1] ? m[3] : expandWheelShortForm(kind, m[3])
    const options = parseOptionTail(m[4])
    const found = fromUri(canonicalWheelRef(kind, id), "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  for (const m of text.matchAll(LINK_RE)) {
    const label = m[1].replace(/\\([\\[\]])/g, "$1")
    add(m.index!, m[0], fromUri(m[2], "link", label || undefined))
  }
  for (const m of text.matchAll(AUTOLINK_RE)) add(m.index!, m[0], fromUri(m[1], "autolink"))
  for (const m of text.matchAll(BARE_RE)) {
    // Sentence punctuation after a bare mention is not part of it.
    const raw = m[0].replace(/[.,;:!?)\]'"~_-]+$/, "")
    add(m.index!, raw, fromUri(raw, "bare"))
  }
}

/** Every reference in `text`, in reading order. Code spans and fences are skipped. */
export function findTextReferences(text: string): TextReference[] {
  const out: TextReference[] = []
  let at = 0
  for (const m of text.matchAll(CODE_RE)) {
    scan(text.slice(at, m.index!), at, out)
    at = m.index! + m[0].length
  }
  scan(text.slice(at), at, out)
  return out.sort((left, right) => left.start - right.start)
}
