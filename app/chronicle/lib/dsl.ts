/**
 * miadi-chronicle:// URI + inline-directive parser (v1).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md. Pure and dependency-free so
 * tests can compile this file alone (tests/chronicle-dsl.test.mjs) and so it
 * can travel to other surfaces (embedding pipeline, agents) unchanged.
 *
 * Two entry points:
 *  - parseMiadiChronicleUri: one URI → { segments, query, options, fragment }
 *  - transformDirectives: markdown pre-pass folding `{{ uri | opts }}` into
 *    standard links with options carried as `mc.*` query params, so a single
 *    link renderer serves both the link form and the directive form.
 */

export const MIADI_CHRONICLE_SCHEME = "miadi-chronicle:"

/** Rendering options folded into the URI query under the reserved prefix. */
export const OPTION_PREFIX = "mc."

// `(?:\/\/)?` — the rootless form is canonical and `//` is accepted forever.
// RFC 3986 §3.2 makes `//` the authority marker, so every conformant parser
// reads the first path segment as a host: new URL("miadi-chronicle://126")
// yields host "126" and an EMPTY path. It also made SPEC §8's reserved
// `//root@…/` growth slot unreachable, since episode data already occupied it.
// @miadi/inquiry-weave emits rootless; this surface must accept what it emits.
//
// Numbered groups (repo tsc target is ES6; named groups need ES2018):
// URI_RE      → [1]=path  [2]=query  [3]=fragment
// The scheme is case-insensitive per RFC 3986; the path is not.
//
// The `\/?` after the path tolerates a TRAILING SLASH and normalizes it away —
// group 1 never captures it, so `miadi-chronicle://103/` and
// `miadi-chronicle://103` yield the same segments. RFC 3986 reads a trailing
// slash as an empty final segment, and people type it by reflex; refusing it
// returned null, which degraded the reference to raw `{{ }}` braces on the
// page with nothing to explain why (earned 2026-08-15, episode 103 on the
// film-media article).
const URI_RE =
  /^miadi-chronicle:(?:\/\/)?([A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)\/?(?:\?([^#]*))?(?:#(.*))?$/i

// DIRECTIVE_RE → [1]=uri  [2]=opts. Directives are single-line (SPEC §3):
// letting the option tail cross newlines made an unclosed `{{` swallow every
// following paragraph up to the next `}}` in the document.
//
// The option tail is ONE quantifier, trimmed by parseOptionTail. Three
// overlapping whitespace quantifiers around it made an unclosed
// `{{ … |` followed by a long run of spaces cubic: 2,000 spaces took 5.3 s
// on the thread that serves every page (jgwill/Miadi#680 review, F2).
//
// The URI and the tail are bounded too: an unbroken word in an unbounded tail
// made OPTION_RE below quadratic, 129 s for one 100 KB line on this thread
// (jgwill/Miadi#706 library review, F3).
const DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-chronicle:(?:\/\/)?[^|}\s]{1,512})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi

export interface ParsedChronicleUri {
  /** The full original URI. */
  uri: string
  /** Raw slash-joined episode path, e.g. "092/126". */
  episodePath: string
  /** Path split into segments; last is the target, the rest are waypoints. */
  segments: string[]
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, highlight, …). */
  options: Record<string, string>
  /** In-episode navigation hint, e.g. "scene=river". */
  fragment?: string
}

export function isMiadiChronicleUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-chronicle:/i.test(href)
}

/** decodeURIComponent that shrugs at malformed escapes ("%zz", trailing "%")
 *  instead of throwing — the parse contract is "never throws". */
function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** Parse one URI. Returns null on anything malformed — never throws. */
export function parseMiadiChronicleUri(uri: string): ParsedChronicleUri | null {
  const m = URI_RE.exec(uri.trim())
  if (!m || !m[1]) return null

  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  const rawQuery = m[2]
  if (rawQuery) {
    for (const pair of rawQuery.split("&")) {
      if (!pair) continue
      const eq = pair.indexOf("=")
      const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
      const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
      if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
      else query[key] = value
    }
  }

  return {
    uri: uri.trim(),
    episodePath: m[1],
    segments: m[1].split("/"),
    query,
    options,
    fragment: m[3] || undefined,
  }
}

export interface DirectiveMatch {
  /** The whole `{{ … }}` source text. */
  raw: string
  uri: string
  options: Record<string, string>
}

/** Parse a `| key=value, key="quoted value"` option tail. */
function parseOptionTail(tail: string | undefined): Record<string, string> {
  const options: Record<string, string> = {}
  if (!tail) return options
  // Split on commas outside quotes; values are either "quoted" or bare.
  const OPTION_RE = /([A-Za-z0-9._~-]{1,64})\s*=\s*(?:"([^"\n]{0,500})"|([A-Za-z0-9._~/-]{1,500}))/g
  let m: RegExpExecArray | null
  while ((m = OPTION_RE.exec(tail))) {
    options[m[1]] = m[2] !== undefined ? m[2] : m[3]
  }
  return options
}

/** Find every directive in a text without altering it. */
export function findDirectives(text: string): DirectiveMatch[] {
  const out: DirectiveMatch[] = []
  for (const m of text.matchAll(DIRECTIVE_RE)) {
    out.push({
      raw: m[0],
      uri: m[1],
      options: parseOptionTail(m[2]),
    })
  }
  return out
}

// Fenced blocks and inline code spans are inert territory: directives inside
// them must stay literal (SPEC §3 — Markdown fallback). The capture group
// makes String.split return code parts at odd indices.
const CODE_SPAN_RE = /(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`)/g

/**
 * encodeURIComponent leaves `(` `)` `'` `!` `*` as they are; inside a markdown
 * link destination an unbalanced `)` ends the link early, so `label="a)b"`
 * rendered a chip "a" and a stray "b)" (jgwill/Miadi#680 review, F4).
 */
function encodeQueryPart(value: string): string {
  return encodeURIComponent(value).replace(/[()'!*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
}

function rewriteDirective(raw: string, uriGroup: string, optsGroup?: string): string {
  const parsed = parseMiadiChronicleUri(uriGroup)
  if (!parsed) return raw
  const options = parseOptionTail(optsGroup)
  const label = options.label || parsed.episodePath

  const params: string[] = []
  for (const [k, v] of Object.entries(parsed.query)) {
    params.push(`${encodeQueryPart(k)}=${encodeQueryPart(v)}`)
  }
  // label rides along as mc.label even though it is also the link text, so
  // API consumers resolving the folded URI see the same display intent.
  for (const [k, v] of Object.entries({ ...parsed.options, ...options })) {
    params.push(`${OPTION_PREFIX}${encodeQueryPart(k)}=${encodeQueryPart(v)}`)
  }

  const queryPart = params.length ? `?${params.join("&")}` : ""
  const fragmentPart = parsed.fragment ? `#${parsed.fragment}` : ""
  // Escape link-text metacharacters so a label like `Fig. 2] notes` (or a
  // hostile `x](https://…)`) cannot close the bracket early and forge a link.
  const safeLabel = label.replace(/([\\\[\]])/g, "\\$1")
  return `[${safeLabel}](miadi-chronicle://${parsed.episodePath}${queryPart}${fragmentPart})`
}

/**
 * Markdown pre-pass: rewrite each `{{ uri | opts }}` directive into a
 * standard markdown link, folding options into the URI as mc.* params:
 *   {{ miadi-chronicle://126 | show=card, label="Mila" }}
 *   → [Mila](miadi-chronicle://126?mc.show=card&mc.label=Mila)
 * Invalid URIs, and directives inside code fences or inline code spans, are
 * left as literal text (graceful degradation).
 */
export function transformDirectives(markdown: string): string {
  return markdown
    .split(CODE_SPAN_RE)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(DIRECTIVE_RE, rewriteDirective).replace(WHEEL_DIRECTIVE_RE, rewriteWheelDirective),
    )
    .join("")
}

/**
 * Collect chronicle references for embedding/metadata consumers. Covers the
 * directive form, inline links `[t](uri)`, and autolinks `<uri>`. It is a
 * text-level HINT, not the render path: reference-style links and character
 * references need a real markdown parse, which the articles renderer does —
 * rendering resolves from the AST-provided href, never from this list.
 */
export function extractChronicleUris(markdown: string): string[] {
  const uris = new Set<string>()
  for (const d of findDirectives(markdown)) uris.add(d.uri)
  const LINK_RE = /\]\((miadi-chronicle:(?:\/\/)?[^)\s]+)\)/gi
  for (const m of markdown.matchAll(LINK_RE)) uris.add(m[1])
  const AUTOLINK_RE = /<(miadi-chronicle:(?:\/\/)?[^>\s]+)>/gi
  for (const m of markdown.matchAll(AUTOLINK_RE)) uris.add(m[1])
  return [...uris]
}

// ── Wheel references: ceremonies and circles (SPEC §9, jgwill/Miadi#680) ──
//
// `miadi-ceremony:<id>` and `miadi-circle:<id>` carry the wheel id exactly as
// the wheel stores it: a UUID, `ceremony:<timestamp>:<random>`,
// `ceremony:ep<N>:<slug>:<n>`, or `circle:<timestamp>:<random>`. The rootless
// form is canonical because a circle id cannot live behind `//` at all:
// new URL("miadi-circle://circle:1790153219791:zv10r2") throws, since the
// parser reads `circle` as a host and the rest as a port. `//` is accepted on
// input and never emitted.

export type WheelRefKind = "ceremony" | "circle"

// [1]=kind [2]=id [3]=query [4]=fragment. An id is `:`-joined segments of
// unreserved characters; a trailing slash is tolerated and normalized away.
const WHEEL_URI_RE =
  /^miadi-(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~-]+(?::[A-Za-z0-9._~-]+)*)\/?(?:\?([^#]*))?(?:#(.*))?$/i

// [1]=`miadi-` when the canonical scheme is written [2]=kind [3]=id or short
// form [4]=opts. Single-line, like DIRECTIVE_RE.
const WHEEL_DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-)?(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~:-]{1,512})\/?[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi

/** A UUID or the start of one: only hex digits and hyphens. */
const HEX_ID_RE = /^[0-9a-f][0-9a-f-]*$/i

export interface ParsedWheelRef {
  /** The full original URI. */
  uri: string
  kind: WheelRefKind
  /** The wheel id as written (a full id, or a UUID prefix the resolver matches). */
  id: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label). */
  options: Record<string, string>
  fragment?: string
}

export function isWheelRefUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-(ceremony|circle):/i.test(href)
}

/** The canonical URI for a wheel id: rootless, id verbatim. */
export function canonicalWheelRef(kind: WheelRefKind, id: string): string {
  return `miadi-${kind}:${id}`
}

/** Parse one wheel URI. Returns null on anything malformed — never throws. */
export function parseWheelRefUri(uri: string): ParsedWheelRef | null {
  const m = WHEEL_URI_RE.exec(uri.trim())
  if (!m || !m[2]) return null
  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  if (m[3]) {
    for (const pair of m[3].split("&")) {
      if (!pair) continue
      const eq = pair.indexOf("=")
      const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
      const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
      if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
      else query[key] = value
    }
  }
  return {
    uri: uri.trim(),
    kind: m[1].toLowerCase() as WheelRefKind,
    id: m[2],
    query,
    options,
    fragment: m[4] || undefined,
  }
}

/**
 * The wheel id a directive short form names, decided by syntax alone:
 *   circle:<rest>    → `circle:<rest>` (a circle's wheel id is the short form)
 *   ceremony:<hex>   → `<hex>` (a UUID, or a UUID prefix)
 *   ceremony:<rest>  → `ceremony:<rest>` (the wheel id itself)
 * Matching a prefix to a full id needs the wheel, so the resolver does it.
 */
export function expandWheelShortForm(kind: WheelRefKind, rest: string): string {
  if (kind === "circle") return `circle:${rest}`
  return HEX_ID_RE.test(rest) ? rest : `ceremony:${rest}`
}

function rewriteWheelDirective(raw: string, canonical: string | undefined, kindGroup: string, rest: string, optsGroup?: string): string {
  const kind = kindGroup.toLowerCase() as WheelRefKind
  const id = canonical ? rest : expandWheelShortForm(kind, rest)
  if (!parseWheelRefUri(canonicalWheelRef(kind, id))) return raw
  const options = parseOptionTail(optsGroup)
  const params = Object.entries(options).map(
    ([k, v]) => `${OPTION_PREFIX}${encodeQueryPart(k)}=${encodeQueryPart(v)}`,
  )
  const queryPart = params.length ? `?${params.join("&")}` : ""
  const safeLabel = (options.label || kind).replace(/([\\\[\]])/g, "\\$1")
  return `[${safeLabel}](${canonicalWheelRef(kind, id)}${queryPart})`
}

/**
 * Collect wheel references so a page can load what they name before it
 * renders. Every href the markdown parser can hand the link override contains
 * the scheme and the id as text, so the whole text is scanned rather than
 * link syntax: a title after the destination, a definition inside a
 * blockquote or a destination on the next line all count (jgwill/Miadi#680
 * review, F3). Directives are expanded first so short forms are found. A hint
 * that errs wide: an extra id loads a view no link asks for.
 */
export function extractWheelRefs(markdown: string): ParsedWheelRef[] {
  const found = new Map<string, ParsedWheelRef>()
  for (const m of transformDirectives(markdown).matchAll(/miadi-(?:ceremony|circle):(?:\/\/)?[A-Za-z0-9._~:-]{1,512}/gi)) {
    // Sentence punctuation after a bare mention is not part of an id. A loop,
    // not /[.:~_-]+$/, which is quadratic on a long run of them (#706, F2).
    let end = m[0].length
    while (end > 0 && ".:~_-".includes(m[0][end - 1])) end--
    const parsed = parseWheelRefUri(m[0].slice(0, end))
    if (parsed) found.set(canonicalWheelRef(parsed.kind, parsed.id), parsed)
  }
  return [...found.values()]
}

// What a save must never rewrite: fenced blocks (opened at a line start and
// closed by the same fence, so a ```` fence can hold a ``` example; anchoring
// to the line start keeps a long run of backticks linear), HTML comments,
// inline code, and lines
// indented as code. An indented list continuation is skipped too, which only
// leaves a prefix as written (jgwill/Miadi#680 review, F5).
// An unclosed fence or comment runs to the end of the text, `(?![\s\S])`,
// since under the `m` flag `$` would end it at its own line.
const PROTECTED_RE = /^ {0,3}(`{3,}|~{3,})[^`~\n]*\n[\s\S]*?(?:\n {0,3}\1[`~]*[^\S\n]*(?=\n|$)|(?![\s\S]))|<!--[\s\S]*?(?:-->|(?![\s\S]))|`[^`\n]+`|^(?: {4}|\t)[^\n]*/gm

/**
 * Complete ceremony UUID prefixes to full ids: what the article editor does
 * on save (SPEC §9.2). A prefix that names one ceremony today can match two
 * tomorrow, so the kept text carries the whole id. `resolve` answers a prefix
 * with the one id it names, or null. Only ceremony references outside code
 * are touched; a full UUID never matches (8 to 35 characters only).
 */
export function expandCeremonyPrefixes(
  markdown: string,
  resolve: (prefix: string) => string | null,
): { text: string; expanded: number } {
  let expanded = 0
  const swap = (whole: string, lead: string, prefix: string) => {
    const full = resolve(prefix)
    if (!full || full === prefix) return whole
    expanded++
    return lead + full
  }
  const rewrite = (part: string) =>
    part
      .replace(/(\{\{[ \t]*(?:miadi-)?ceremony:(?:\/\/)?)([0-9a-f][0-9a-f-]{7,34})(?=\/?[ \t]*(?:\||\}\}))/gi, swap)
      .replace(/((?:\]\(|<|\]:[ \t]*<?)miadi-ceremony:(?:\/\/)?)([0-9a-f][0-9a-f-]{7,34})(?=[?#/)>\s]|$)/gi, swap)
  let text = ""
  let at = 0
  for (const m of markdown.matchAll(PROTECTED_RE)) {
    text += rewrite(markdown.slice(at, m.index)) + m[0]
    at = m.index! + m[0].length
  }
  text += rewrite(markdown.slice(at))
  return { text, expanded }
}
