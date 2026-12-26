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
 *   `{{ circle:1790153219791:zv10r2 }}`, `{{ miadi-circle:… }}`, `{{ miadi-pde:<uuid> }}` and the
 *   other artefact addresses, `{{ rise://… }}`
 * - link: `[text](miadi-chronicle:126)`, with an optional `<…>` destination or
 *   title, and the reference forms `[text][label]`, `[label][]`, `[label]`
 *   resolved against `[label]: miadi-…` definitions
 * - autolink: `<miadi-ceremony:…>`
 * - bare: `**Episode:** miadi-chronicle://349`, as ceremony notes are written
 *
 * Fenced code (of any fence length), inline code (of any backtick count),
 * indented code after a blank line and HTML comments are skipped, as a
 * markdown renderer would show them literally. Every candidate must parse with
 * `parseMiadiChronicleUri` or `parseWheelRefUri`, so nothing malformed becomes
 * a chip, and a `{{ … }}` that is not a valid directive stays literal text.
 *
 * Every pattern is bounded (labels, tokens and option tails have a maximum
 * length), so a hostile line costs linear time: the review of 0.15.0 found
 * three patterns that took a minute on one 100 KB line.
 *
 * Pure, no I/O.
 */

import {
  canonicalWheelRef,
  parseMiadiChronicleUri,
  parseWheelRefUri,
  type WheelRefKind,
} from "./chronicle-dsl.js"
import { parseFoundationUri } from "./foundation-dsl.js"
import { parseArtefactUri } from "./artefact-dsl.js"
import { parseRiseUri } from "./rise-dsl.js"
import { parseCapabilityUri } from "./capability-dsl.js"
import { parseFeatureUri } from "./feature-dsl.js"
import { parseUniverseUri } from "./universe-dsl.js"
import { parseTmuxUri } from "./tmux-dsl.js"
import { parsePersonUri } from "./person-dsl.js"

export type TextReferenceKind = "chronicle" | WheelRefKind | "foundation" | "notebook" | "prototype" | "pde" | "review" | "tracing" | "rise" | "capability" | "feature" | "universe" | "tmux" | "person"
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
  /** The reference to resolve: a `miadi-chronicle:` or `miadi-foundation:` URI as written, or a canonical `miadi-ceremony:` / `miadi-circle:` URI. */
  uri: string
  /** The words the author gave it (link text or `label=`), if any. */
  label?: string
  /** Rendering options (`show`, `label`, …) from a directive tail or `mc.*` params. */
  options: Record<string, string>
  /**
   * The destination exactly as a markdown parser hands it to a link renderer:
   * backslash escapes and character references processed, `//`, query and
   * fragment kept. Set for the link, autolink and bare forms; a directive has
   * no destination until it is folded. A renderer keys what it prepared by
   * this, never by `uri`, which is canonical for a wheel reference.
   */
  href?: string
}

const SCHEMES = "(?:miadi-(?:chronicle|ceremony|circle|foundation|notebook|prototype|pde|review|tracing|trace|prompt|capability|feature|universe|tmux|person)|rise)"
/** A link label: escaped characters, plain characters, or one level of nested brackets. */
const LABEL = "(?:\\\\.|[^\\[\\]\\\\\\n]|\\[[^\\[\\]\\n]{0,200}\\]){0,500}"

// Directives are single-line, with bounded URI and option tail (the app's
// review found a cubic backtrack with an unbounded tail: jgwill/Miadi#680, F2).
const CHRONICLE_DIRECTIVE_RE = /\{\{[ \t]*(miadi-chronicle:(?:\/\/)?[^|}\s]{1,512})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi
const WHEEL_DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-)?(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~:-]{1,512})\/?[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi
// `{{ miadi-foundation:<slug> }}` or the short form `{{ foundation:<slug> }}` (SPEC §10).
const FOUNDATION_DIRECTIVE_RE = /\{\{[ \t]*(?:miadi-)?foundation:([^|}\s]{1,512})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi
// `{{ miadi-pde:<uuid> }}`, `{{ miadi-prototype:<slug> }}`, `{{ miadi-tracing:… }}` and the
// other artefact addresses, `{{ miadi-capability:… }}`, `{{ miadi-feature:… }}` (jgwill/medicine-wheel#195), `{{ miadi-tmux:… }}`, `{{ miadi-person:… }}` (jgwill/Miadi#1058), and `{{ rise://… }}` (jgwill/Miadi#778).
const ARTEFACT_DIRECTIVE_RE = /\{\{[ \t]*((?:miadi-(?:notebook|prototype|pde|review|tracing|trace|prompt|capability|feature|universe|tmux|person)|rise):(?:\/\/)?[^|}\s]{1,600})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi
/** Any brace span, closed or running to the end of its line: never a bare reference inside. */
const BRACES_RE = /\{\{[^}\n]{0,1024}(?:\}\}|$)/gm
const LINK_RE = new RegExp(
  `(?<![!\\\\])\\[(${LABEL})\\]\\(\\s*<?(${SCHEMES}:(?:[^\\s<>()]|\\([^\\s<>()]{0,100}\\)){1,512})>?(?:\\s+(?:"[^"\\n]{0,500}"|'[^'\\n]{0,500}'))?\\s*\\)`,
  "gi",
)
const DEFINITION_RE = new RegExp(`^ {0,3}\\[([^\\[\\]\\n]{1,500})\\]:[ \\t]*<?(${SCHEMES}:[^\\s<>]{1,512})>?`, "gim")
const REFERENCE_LINK_RE = new RegExp(`(?<![!\\\\\\]])\\[(${LABEL})\\](?:\\[([^\\[\\]\\n]{0,500})\\])?(?![(:\\[])`, "g")
const AUTOLINK_RE = new RegExp(`<(${SCHEMES}:[^>\\s]{1,512})>`, "gi")
// A bare reference starts where no URL, word or path continues into it
// (`https://x/?r=miadi-chronicle:1` is not one). A chronicle path may carry
// `/`; a ceremony or circle id ends before one (`…:zv10r2/notes.md`).
const BARE_CHRONICLE_RE = /(?<![\w/?=&%.~+:@#!-])miadi-chronicle:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+-]{1,512}/gi
const BARE_WHEEL_RE = /(?<![\w/?=&%.~+:@#!-])miadi-(?:ceremony|circle):(?:\/\/)?[A-Za-z0-9._~:?=&%#+-]{1,512}/gi
const BARE_FOUNDATION_RE = /(?<![\w/?=&%.~+:@#!-])miadi-foundation:(?:\/\/)?[A-Za-z0-9._~/?=&%#+-]{1,512}/gi
// An artefact address: a notebook, a prototype, a tracing resource (and the trace/prompt aliases).
const BARE_ARTEFACT_RE = /(?<![\w/?=&%.~+:@#!-])miadi-(?:notebook|prototype|pde|review|tracing|trace|prompt):(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,512}/gi
// A capability: miadi-capability:<owner>/<repo>/<kind>/<name>, a scoped package name keeping its `/` and `@`.
// A tmux session: miadi-tmux:<account>@<host>:<session>, its `@` and `:` kept, and the `/` of `//<account>@<host>/<session>`.
const BARE_TMUX_RE = /(?<![\w/?=&%.~+:@#!-])miadi-tmux:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,512}/gi
// A person: miadi-person:<node id>, the wheel's id with its `:` kept (jgwill/Miadi#1058).
const BARE_PERSON_RE = /(?<![\w/?=&%.~+:@#!-])miadi-person:(?:\/\/)?[A-Za-z0-9:?=&%#._~-]{1,512}/gi
const BARE_CAPABILITY_RE = /(?<![\w/?=&%.~+:@#!-])miadi-capability:(?:\/\/)?[A-Za-z0-9._~/?=&%#+@-]{1,512}/gi
// A feature: miadi-feature:<owner>/<repo>/<slug> (jgwill/medicine-wheel#195).
const BARE_FEATURE_RE = /(?<![\w/?=&%.~+:@#!-])miadi-feature:(?:\/\/)?[A-Za-z0-9._~/?=&%#+-]{1,512}/gi
// A universe, a series or an episode in it: miadi-universe://<name>/<series>/<n> (jgwill/Miadi#1264).
const BARE_UNIVERSE_RE = /(?<![\w/?=&%.~+:@#!-])miadi-universe:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+-]{1,512}/gi
// A spec address: rise://<owner>/<repo>/<path>[@<commit>].
const BARE_RISE_RE = /(?<![\w/?=&%.~+:@#!-])rise:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,600}/gi
const HEX_ID_RE = /^[0-9a-f][0-9a-f-]*$/i
const OPTION_RE = /([A-Za-z0-9._~-]{1,64})\s*=\s*(?:"([^"\n]{0,500})"|([A-Za-z0-9._~/-]{1,500}))/g
const TRAILING = new Set(".,;:!?)]'\"~_-")

function parseOptionTail(tail: string | undefined): Record<string, string> {
  const options: Record<string, string> = {}
  if (!tail) return options
  for (const m of tail.matchAll(OPTION_RE)) options[m[1]!] = m[2] !== undefined ? m[2] : m[3]!
  return options
}

/** The wheel id a short form names: `circle:<rest>`, a ceremony UUID (or prefix), or `ceremony:<rest>`. */
export function expandWheelShortForm(kind: WheelRefKind, rest: string): string {
  if (kind === "circle") return `circle:${rest}`
  return HEX_ID_RE.test(rest) ? rest : `ceremony:${rest}`
}

/** Sentence punctuation after a bare mention is not part of it (a loop: linear on any input). */
function trimTrailing(token: string): string {
  let end = token.length
  while (end > 0 && TRAILING.has(token[end - 1]!)) end--
  return token.slice(0, end)
}

const unescapeLabel = (label: string) => label.replace(/\\([\\[\]])/g, "$1")
const normalizeLabel = (label: string) => label.trim().replace(/\s+/g, " ").toLowerCase()

type Candidate = Omit<TextReference, "start" | "end" | "raw">

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }

/**
 * A link destination as CommonMark reads it: `\_` is `_`, `&amp;` is `&`.
 * Parsing the destination as written made `[x](miadi-chronicle:29\_a)` no
 * reference at all while the page linked `29_a` (jgwill/Miadi#713, V7).
 */
export function markdownDestination(raw: string): string {
  return raw
    .replace(/\\([!-/:-@[-`{-~])/g, "$1")
    .replace(/&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z]{2,6});/gi, (whole, name: string) => {
      if (name[0] === "#") {
        const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
      }
      return ENTITIES[name.toLowerCase()] ?? whole
    })
}

const withHref = (candidate: Candidate | null, href: string): Candidate | null => (candidate ? { ...candidate, href } : null)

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
  const rise = parseRiseUri(uri)
  if (rise) {
    const authored = label ?? rise.options.label
    return { kind: "rise", form, uri: rise.uri, options: rise.options, ...(authored ? { label: authored } : {}) }
  }
  const capability = parseCapabilityUri(uri)
  if (capability) {
    const authored = label ?? capability.options.label
    return { kind: "capability", form, uri: capability.uri, options: capability.options, ...(authored ? { label: authored } : {}) }
  }
  const feature = parseFeatureUri(uri)
  if (feature) {
    const authored = label ?? feature.options.label
    return { kind: "feature", form, uri: feature.uri, options: feature.options, ...(authored ? { label: authored } : {}) }
  }
  const universe = parseUniverseUri(uri)
  if (universe) {
    const authored = label ?? universe.options.label
    return { kind: "universe", form, uri: universe.uri, options: universe.options, ...(authored ? { label: authored } : {}) }
  }
  const tmux = parseTmuxUri(uri)
  if (tmux) {
    const authored = label ?? tmux.options.label
    return { kind: "tmux", form, uri: tmux.uri, options: tmux.options, ...(authored ? { label: authored } : {}) }
  }
  const person = parsePersonUri(uri)
  if (person) {
    const authored = label ?? person.options.label
    return { kind: "person", form, uri: person.uri, options: person.options, ...(authored ? { label: authored } : {}) }
  }
  const artefact = parseArtefactUri(uri)
  if (artefact) {
    const authored = label ?? artefact.options.label
    return { kind: artefact.kind, form, uri: artefact.uri, options: artefact.options, ...(authored ? { label: authored } : {}) }
  }
  const foundation = parseFoundationUri(uri)
  if (foundation) {
    const authored = label ?? foundation.options.label
    return { kind: "foundation", form, uri: foundation.uri, options: foundation.options, ...(authored ? { label: authored } : {}) }
  }
  return null
}

type Range = [number, number]

/**
 * Where nothing is a reference: fenced blocks (closed by a fence at least as
 * long, or running to the end), HTML comments, inline code of any backtick
 * count, and indented code that follows a blank line outside a list.
 */
function protectedRanges(text: string): Range[] {
  const ranges: Range[] = []
  const lines = text.split("\n")
  let offset = 0
  let fence: { char: string; length: number } | null = null
  let fenceStart = 0
  let prevBlank = true
  let inIndented = false
  let lastNonBlankIsListItem = false
  for (const line of lines) {
    const lineStart = offset
    const lineEnd = offset + line.length
    offset = lineEnd + 1
    if (fence) {
      const close = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)
      if (close && close[1]![0] === fence.char && close[1]!.length >= fence.length) {
        ranges.push([fenceStart, lineEnd])
        fence = null
      }
      continue
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(line)
    if (open && !(open[1]![0] === "`" && line.slice(open[0].length).includes("`"))) {
      fence = { char: open[1]![0]!, length: open[1]!.length }
      fenceStart = lineStart
      inIndented = false
      prevBlank = false
      continue
    }
    const blank = /^[ \t]*$/.test(line)
    const indented = /^(?: {4}|\t)/.test(line) && !blank
    if (indented && (inIndented || (prevBlank && !lastNonBlankIsListItem))) {
      ranges.push([lineStart, lineEnd])
      inIndented = true
    } else if (!blank) {
      inIndented = false
      lastNonBlankIsListItem = /^\s*(?:[-*+]|\d{1,9}[.)])\s/.test(line) || (lastNonBlankIsListItem && /^\s/.test(line))
    }
    prevBlank = blank
  }
  if (fence) ranges.push([fenceStart, text.length])

  for (const m of text.matchAll(/<!--[\s\S]*?(?:-->|$(?![\s\S]))/g)) ranges.push([m.index!, m.index! + m[0].length])
  // Inline code: a run of n backticks closed by a run of exactly n, on one line.
  for (const m of text.matchAll(/(?<!`)(`{1,8})(?!`)[^\n]{0,2000}?(?<!`)\1(?!`)/g)) ranges.push([m.index!, m.index! + m[0].length])
  return ranges
}

/**
 * Disjoint ranges kept sorted: asking is a binary search, adding merges.
 * `taken.every(...)` over a plain list was quadratic in the number of
 * references, 10 s for one 600 KB line (jgwill/Miadi#713 review, F3).
 */
export class RangeSet {
  private starts: number[] = []
  private ends: number[] = []

  /** Index of the last range starting before `end`, or -1. */
  private lastBefore(end: number): number {
    let lo = 0
    let hi = this.starts.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.starts[mid]! < end) lo = mid + 1
      else hi = mid
    }
    return lo - 1
  }

  free(start: number, end: number): boolean {
    const i = this.lastBefore(end)
    return i < 0 || this.ends[i]! <= start
  }

  /**
   * Merge ranges already sorted by start and disjoint among themselves, in one
   * walk. A scan adds what one pass accepted this way: splicing them in one at
   * a time was quadratic again once two kinds interleaved on a long line
   * (jgwill/Miadi#713, V8).
   */
  addSorted(ranges: Range[]): void {
    if (ranges.length === 0) return
    const starts: number[] = []
    const ends: number[] = []
    let i = 0
    let j = 0
    const push = (s: number, e: number) => {
      const last = ends.length - 1
      if (last >= 0 && s < ends[last]!) ends[last] = Math.max(ends[last]!, e)
      else {
        starts.push(s)
        ends.push(e)
      }
    }
    while (i < this.starts.length || j < ranges.length) {
      if (j >= ranges.length || (i < this.starts.length && this.starts[i]! <= ranges[j]![0])) {
        push(this.starts[i]!, this.ends[i]!)
        i++
      } else {
        push(ranges[j]![0], ranges[j]![1])
        j++
      }
    }
    this.starts = starts
    this.ends = ends
  }

  add(start: number, end: number): void {
    // First range ending after `start`; first range starting at or after `end`.
    let lo = 0
    let hi = this.ends.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.ends[mid]! > start) hi = mid
      else lo = mid + 1
    }
    const first = lo
    const after = this.lastBefore(end) + 1
    const s = first < after ? Math.min(start, this.starts[first]!) : start
    const e = first < after ? Math.max(end, this.ends[after - 1]!) : end
    this.starts.splice(first, after - first, s)
    this.ends.splice(first, after - first, e)
  }
}

/** Sort ranges by start and merge the ones that overlap. */
function mergeSorted(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const merged: Range[] = []
  for (const [s, e] of sorted) {
    const last = merged[merged.length - 1]
    if (last && s < last[1]) last[1] = Math.max(last[1], e)
    else merged.push([s, e])
  }
  return merged
}

export function findTextReferences(text: string): TextReference[] {
  const out: TextReference[] = []
  const taken = new RangeSet()
  taken.addSorted(mergeSorted(protectedRanges(text)))
  // One pass at a time: a regex's matches never overlap one another, so each
  // is checked against what earlier passes took, and the pass is merged in
  // once at its end (linear on a long line, jgwill/Miadi#713 V8).
  let accepted: Range[] = []
  const add = (start: number, raw: string, candidate: Candidate | null) => {
    const end = start + raw.length
    if (!candidate || !taken.free(start, end)) return
    accepted.push([start, end])
    out.push({ start, end, raw, ...candidate })
  }
  const close = () => {
    taken.addSorted(accepted)
    accepted = []
  }

  for (const m of text.matchAll(CHRONICLE_DIRECTIVE_RE)) {
    const options = parseOptionTail(m[2])
    const found = fromUri(m[1]!, "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  close()
  for (const m of text.matchAll(WHEEL_DIRECTIVE_RE)) {
    const kind = m[2]!.toLowerCase() as WheelRefKind
    const id = m[1] ? m[3]! : expandWheelShortForm(kind, m[3]!)
    const options = parseOptionTail(m[4])
    const found = fromUri(canonicalWheelRef(kind, id), "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  close()
  for (const m of text.matchAll(FOUNDATION_DIRECTIVE_RE)) {
    const options = parseOptionTail(m[2])
    const found = fromUri(`miadi-foundation:${m[1]!}`, "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  close()
  for (const m of text.matchAll(ARTEFACT_DIRECTIVE_RE)) {
    const options = parseOptionTail(m[2])
    const found = fromUri(m[1]!, "directive", options.label)
    add(m.index!, m[0], found && { ...found, options: { ...found.options, ...options } })
  }
  close()
  // A {{ … }} the passes above did not accept is literal text, as the app shows it.
  for (const m of text.matchAll(BRACES_RE)) if (taken.free(m.index!, m.index! + m[0].length)) accepted.push([m.index!, m.index! + m[0].length])
  close()

  for (const m of text.matchAll(LINK_RE)) {
    const href = markdownDestination(m[2]!)
    add(m.index!, m[0], withHref(fromUri(href, "link", unescapeLabel(m[1]!) || undefined), href))
  }
  close()

  const definitions = new Map<string, string>()
  const definitionSpans: Range[] = []
  for (const m of text.matchAll(DEFINITION_RE)) {
    const key = normalizeLabel(m[1]!)
    if (!definitions.has(key)) definitions.set(key, markdownDestination(m[2]!))
    definitionSpans.push([m.index!, m.index! + m[0].length])
  }
  if (definitions.size > 0) {
    for (const m of text.matchAll(REFERENCE_LINK_RE)) {
      const label = m[1]!
      const key = normalizeLabel(m[2] ? m[2] : label)
      const href = definitions.get(key)
      if (href) add(m.index!, m[0], withHref(fromUri(href, "link", unescapeLabel(label) || undefined), href))
    }
    close()
  }
  // A definition's URI is the definition, never a bare mention beside it (#713 review, F2).
  for (const [s, e] of definitionSpans) if (taken.free(s, e)) accepted.push([s, e])
  close()

  for (const m of text.matchAll(AUTOLINK_RE)) add(m.index!, m[0], withHref(fromUri(m[1]!, "autolink"), m[1]!))
  close()
  for (const pattern of [BARE_CHRONICLE_RE, BARE_WHEEL_RE, BARE_FOUNDATION_RE, BARE_ARTEFACT_RE, BARE_CAPABILITY_RE, BARE_FEATURE_RE, BARE_UNIVERSE_RE, BARE_TMUX_RE, BARE_PERSON_RE, BARE_RISE_RE]) {
    for (const m of text.matchAll(pattern)) {
      const raw = trimTrailing(m[0])
      add(m.index!, raw, withHref(fromUri(raw, "bare"), raw))
    }
    close()
  }
  return out.sort((left, right) => left.start - right.start)
}
