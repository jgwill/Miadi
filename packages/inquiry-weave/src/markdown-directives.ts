/**
 * The markdown pass every renderer of chronicle text runs before its markdown
 * parser: `{{ … }}` directives become standard links, so one link renderer
 * serves the link form and the directive form alike (SPEC §3, single-channel
 * fold-in). Plus the text-level hints a page uses to load what references
 * name before it renders, and the ceremony-prefix completion an editor runs
 * on save (SPEC §9.2).
 *
 * Moved here from the Miadi app (`app/chronicle/lib/dsl.ts`) so the app and
 * any other host (the review service, a v0 page) run one copy
 * (jgwill/Miadi#713). Every bound and every guard below was earned in a
 * review of the app's copy; the references are kept with them.
 *
 * Pure — no fs, no fetch, no React.
 */

import {
  OPTION_PREFIX,
  canonicalWheelRef,
  parseMiadiChronicleUri,
  parseWheelRefUri,
  type ParsedWheelRef,
  type WheelRefKind,
} from "./chronicle-dsl.js"
import { RangeSet, expandWheelShortForm, findTextReferences } from "./text-references.js"
import { MIADI_FOUNDATION_SCHEME, parseFoundationUri } from "./foundation-dsl.js"
import { canonicalArtefactRef, parseArtefactUri } from "./artefact-dsl.js"
import { canonicalRiseRef, parseRiseUri } from "./rise-dsl.js"
import { canonicalCapabilityRef, parseCapabilityUri } from "./capability-dsl.js"
import { canonicalFeatureRef, parseFeatureUri } from "./feature-dsl.js"
import { canonicalUniverseRef, parseUniverseUri } from "./universe-dsl.js"
import { canonicalTmuxRef, parseTmuxUri } from "./tmux-dsl.js"
import { canonicalPersonRef, parsePersonUri } from "./person-dsl.js"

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
const DIRECTIVE_RE = /\{\{[ \t]*(miadi-chronicle:(?:\/\/)?[^|}\s]{1,512})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi

// [1]=`miadi-` when the canonical scheme is written [2]=kind [3]=id or short
// form [4]=opts. Single-line, like DIRECTIVE_RE.
const WHEEL_DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-)?(ceremony|circle):(?:\/\/)?([A-Za-z0-9._~:-]{1,512})\/?[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi

// [1]=everything after the scheme [2]=opts. `{{ foundation:<slug> }}` is the
// short form of `{{ miadi-foundation:<slug> }}` (SPEC §10).
const FOUNDATION_DIRECTIVE_RE = /\{\{[ \t]*(?:miadi-)?foundation:([^|}\s]{1,512})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi
// [1]=an artefact, capability or spec address [2]=opts: `{{ miadi-pde:<uuid> }}`, `{{ miadi-tracing:… }}`,
// `{{ miadi-capability:… }}`, `{{ miadi-feature:… }}` (jgwill/medicine-wheel#195), `{{ rise://… }}` (jgwill/Miadi#778).
const ARTEFACT_DIRECTIVE_RE = /\{\{[ \t]*((?:miadi-(?:notebook|prototype|pde|review|tracing|trace|prompt|capability|feature|universe|tmux|person)|rise):(?:\/\/)?[^|}\s]{1,600})[ \t]*(?:\|([^}\n]{0,512}))?\}\}/gi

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
  const OPTION_RE = /([A-Za-z0-9._~-]{1,64})\s*=\s*(?:"([^"\n]{0,500})"|([A-Za-z0-9._~/-]{1,500}))/g
  let m: RegExpExecArray | null
  while ((m = OPTION_RE.exec(tail))) {
    options[m[1]!] = m[2] !== undefined ? m[2] : m[3]!
  }
  return options
}

/** Find every chronicle directive in a text without altering it. */
export function findDirectives(text: string): DirectiveMatch[] {
  const out: DirectiveMatch[] = []
  for (const m of text.matchAll(DIRECTIVE_RE)) {
    out.push({ raw: m[0], uri: m[1]!, options: parseOptionTail(m[2]) })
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

/** Escape link-text metacharacters so a label like `Fig. 2] notes` (or a
 *  hostile `x](https://…)`) cannot close the bracket early and forge a link. */
const safeLabelOf = (label: string) => label.replace(/([\\[\]])/g, "\\$1")

function optionQuery(query: Record<string, string>, options: Record<string, string>): string {
  const params: string[] = []
  for (const [k, v] of Object.entries(query)) params.push(`${encodeQueryPart(k)}=${encodeQueryPart(v)}`)
  // label rides along as mc.label even though it is also the link text, so
  // API consumers resolving the folded URI see the same display intent.
  for (const [k, v] of Object.entries(options)) params.push(`${OPTION_PREFIX}${encodeQueryPart(k)}=${encodeQueryPart(v)}`)
  return params.length ? `?${params.join("&")}` : ""
}

function rewriteDirective(raw: string, uriGroup: string, optsGroup?: string): string {
  const parsed = parseMiadiChronicleUri(uriGroup)
  if (!parsed) return raw
  const options = parseOptionTail(optsGroup)
  const label = options.label || parsed.episodePath
  const queryPart = optionQuery(parsed.query, { ...parsed.options, ...options })
  const fragmentPart = parsed.fragment ? `#${parsed.fragment}` : ""
  // Rootless: producers emit `miadi-chronicle:<path>`, the canonical form (SPEC §1).
  return `[${safeLabelOf(label)}](miadi-chronicle:${parsed.episodePath}${queryPart}${fragmentPart})`
}

function rewriteWheelDirective(raw: string, canonical: string | undefined, kindGroup: string, rest: string, optsGroup?: string): string {
  const kind = kindGroup.toLowerCase() as WheelRefKind
  const id = canonical ? rest : expandWheelShortForm(kind, rest)
  if (!parseWheelRefUri(canonicalWheelRef(kind, id))) return raw
  const options = parseOptionTail(optsGroup)
  const queryPart = optionQuery({}, options)
  return `[${safeLabelOf(options.label || kind)}](${canonicalWheelRef(kind, id)}${queryPart})`
}

function rewriteFoundationDirective(raw: string, rest: string, optsGroup?: string): string {
  const parsed = parseFoundationUri(`${MIADI_FOUNDATION_SCHEME}${rest}`)
  if (!parsed) return raw
  const options = parseOptionTail(optsGroup)
  const label = options.label || (parsed.file ? `${parsed.slug}/${parsed.file}` : parsed.slug)
  const queryPart = optionQuery(parsed.query, { ...parsed.options, ...options })
  const fragmentPart = parsed.fragment ? `#${parsed.fragment}` : ""
  const path = parsed.file ? `${parsed.slug}/${parsed.file}` : parsed.slug
  return `[${safeLabelOf(label)}](${MIADI_FOUNDATION_SCHEME}${path}${queryPart}${fragmentPart})`
}

function rewriteArtefactDirective(raw: string, uri: string, optsGroup?: string): string {
  const options = parseOptionTail(optsGroup)
  const artefact = parseArtefactUri(uri)
  if (artefact) {
    const short = artefact.kind === "pde" || artefact.kind === "notebook" || artefact.kind === "review" ? artefact.id.slice(0, 8) : artefact.tracing ? artefact.tracing.id : artefact.id
    const fragmentPart = artefact.fragment ? `#${artefact.fragment}` : ""
    return `[${safeLabelOf(options.label || short)}](${canonicalArtefactRef(artefact.kind, artefact.id)}${optionQuery(artefact.query, { ...artefact.options, ...options })}${fragmentPart})`
  }
  const capability = parseCapabilityUri(uri)
  if (capability) {
    const fragmentPart = capability.fragment ? `#${capability.fragment}` : ""
    return `[${safeLabelOf(options.label || capability.name)}](${canonicalCapabilityRef(capability)}${optionQuery(capability.query, { ...capability.options, ...options })}${fragmentPart})`
  }
  const feature = parseFeatureUri(uri)
  if (feature) {
    const fragmentPart = feature.fragment ? `#${feature.fragment}` : ""
    return `[${safeLabelOf(options.label || feature.slug)}](${canonicalFeatureRef(feature)}${optionQuery(feature.query, { ...feature.options, ...options })}${fragmentPart})`
  }
  const universe = parseUniverseUri(uri)
  if (universe) {
    const fragmentPart = universe.fragment ? `#${universe.fragment}` : ""
    return `[${safeLabelOf(options.label || universe.id)}](${canonicalUniverseRef(universe)}${optionQuery(universe.query, { ...universe.options, ...options })}${fragmentPart})`
  }
  const tmux = parseTmuxUri(uri)
  if (tmux) {
    const fragmentPart = tmux.fragment ? `#${tmux.fragment}` : ""
    return `[${safeLabelOf(options.label || tmux.session)}](${canonicalTmuxRef(tmux)}${optionQuery(tmux.query, { ...tmux.options, ...options })}${fragmentPart})`
  }
  const person = parsePersonUri(uri)
  if (person) {
    const fragmentPart = person.fragment ? `#${person.fragment}` : ""
    return `[${safeLabelOf(options.label || person.id)}](${canonicalPersonRef(person.id)}${optionQuery(person.query, { ...person.options, ...options })}${fragmentPart})`
  }
  const rise = parseRiseUri(uri)
  if (!rise) return raw
  const fragmentPart = rise.fragment ? `#${rise.fragment}` : ""
  return `[${safeLabelOf(options.label || rise.path)}](${canonicalRiseRef(rise.owner, rise.repo, rise.path, rise.commit)}${optionQuery(rise.query, { ...rise.options, ...options })}${fragmentPart})`
}

/**
 * Markdown pre-pass: rewrite each `{{ uri | opts }}` directive into a
 * standard markdown link, folding options into the URI as mc.* params:
 *   {{ miadi-chronicle:126 | show=card, label="Mila" }}
 *   → [Mila](miadi-chronicle:126?mc.show=card&mc.label=Mila)
 *   {{ foundation:lattice }}
 *   → [lattice](miadi-foundation:lattice)
 *   {{ miadi-pde:a9a728ee-… | label="root" }}
 *   → [root](miadi-pde:a9a728ee-…?mc.label=root)
 * Invalid URIs, and directives inside code fences or inline code spans, are
 * left as literal text (graceful degradation).
 */
export function transformDirectives(markdown: string): string {
  return markdown
    .split(CODE_SPAN_RE)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(DIRECTIVE_RE, rewriteDirective)
            .replace(WHEEL_DIRECTIVE_RE, rewriteWheelDirective)
            .replace(FOUNDATION_DIRECTIVE_RE, rewriteFoundationDirective)
            .replace(ARTEFACT_DIRECTIVE_RE, rewriteArtefactDirective),
    )
    .join("")
}

/**
 * Collect chronicle references for embedding/metadata consumers. Covers the
 * directive form, inline links `[t](uri)`, and autolinks `<uri>`. It is a
 * text-level HINT, not the render path: reference-style links and character
 * references need a real markdown parse, which a renderer does — rendering
 * resolves from the AST-provided href, never from this list.
 */
export function extractChronicleUris(markdown: string): string[] {
  const uris = new Set<string>()
  for (const d of findDirectives(markdown)) uris.add(d.uri)
  for (const m of markdown.matchAll(/\]\((miadi-chronicle:(?:\/\/)?[^)\s]+)\)/gi)) uris.add(m[1]!)
  for (const m of markdown.matchAll(/<(miadi-chronicle:(?:\/\/)?[^>\s]+)>/gi)) uris.add(m[1]!)
  return [...uris]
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
    while (end > 0 && ".:~_-".includes(m[0][end - 1]!)) end--
    const parsed = parseWheelRefUri(m[0].slice(0, end))
    if (parsed) found.set(canonicalWheelRef(parsed.kind, parsed.id), parsed)
  }
  return [...found.values()]
}

/**
 * The packet slugs a text names, directives expanded first, so a page can
 * read each packet's title once before it renders. Errs wide, like
 * extractWheelRefs: an extra slug costs one lookup.
 */
export function extractFoundationSlugs(markdown: string): string[] {
  const found = new Set<string>()
  for (const m of transformDirectives(markdown).matchAll(/miadi-foundation:(?:\/\/)?([A-Za-z0-9][A-Za-z0-9._-]{0,127})/gi)) {
    let slug = m[1]!
    let end = slug.length
    while (end > 0 && "._-".includes(slug[end - 1]!)) end--
    slug = slug.slice(0, end)
    if (parseFoundationUri(`${MIADI_FOUNDATION_SCHEME}${slug}`)) found.add(slug)
  }
  return [...found]
}

// What a save must never rewrite: fenced blocks (opened at a line start and
// closed by the same fence, so a ```` fence can hold a ``` example; anchoring
// to the line start keeps a long run of backticks linear), HTML comments,
// inline code, and lines indented as code. An indented list continuation is
// skipped too, which only leaves a prefix as written (jgwill/Miadi#680
// review, F5). An unclosed fence or comment runs to the end of the text,
// `(?![\s\S])`, since under the `m` flag `$` would end it at its own line.
const PROTECTED_RE = /^ {0,3}(`{3,}|~{3,})[^`~\n]*\n[\s\S]*?(?:\n {0,3}\1[`~]*[^\S\n]*(?=\n|$)|(?![\s\S]))|<!--[\s\S]*?(?:-->|(?![\s\S]))|`[^`\n]+`|^(?: {4}|\t)[^\n]*/gm

/**
 * Complete ceremony UUID prefixes to full ids: what an article editor does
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

/**
 * Turn bare mentions (`see miadi-chronicle:550`) into links, `[raw](raw)`, so a
 * markdown renderer hands them to the same link override as every other form.
 * Opt-in: a host that has always shown bare mentions as text keeps doing so.
 *
 * Never touched: code, comments and directives (findTextReferences protects
 * them), any inline link, its text and destination whatever the scheme, any
 * `<scheme:…>` autolink, any `[label]: url` definition, and any `http(s)://`
 * or `www.` run a GFM renderer links itself. A mention must also begin a word:
 * after whitespace or opening punctuation. One forward pass over sorted
 * ranges, so a long line stays linear (jgwill/Miadi#713 review, F2 and F3).
 */
const SHIELDS = [
  /\[[^[\]\n]{0,1000}\]\([^()\n]{0,2000}(?:\([^()\n]{0,200}\)[^()\n]{0,2000})?\)/g,
  /<[A-Za-z][A-Za-z0-9+.-]{1,31}:[^<>\s]{0,2048}>/g,
  /^ {0,3}\[[^\]\n]{1,999}\]:[^\n]*/gm,
  /(?:https?:\/\/|www\.)[^\s<]{1,2048}/gi,
]
const OPENERS = new Set([" ", "\t", "\n", "\r", "(", "[", "{", '"', "'", "*", "_", "~", ">"])

export function linkBareReferences(markdown: string): string {
  const bare = findTextReferences(markdown).filter((ref) => ref.form === "bare")
  if (bare.length === 0) return markdown
  const shields = new RangeSet()
  for (const re of SHIELDS) shields.addSorted([...markdown.matchAll(re)].map((m) => [m.index!, m.index! + m[0].length] as [number, number]))
  // Brackets still open on the mention's line: a mention inside any link
  // text — nested, reference-style, or before a destination the shields do
  // not reach — is left as written. Counted in one forward walk (#713, V4).
  let walked = 0
  let depth = 0
  const openBefore = (position: number): number => {
    for (; walked < position; walked++) {
      const c = markdown[walked]
      if (c === "\n") depth = 0
      else if (c === "\\") walked++
      else if (c === "[") depth++
      else if (c === "]" && depth > 0) depth--
    }
    return depth
  }
  let out = ""
  let at = 0
  for (const ref of bare) {
    const before = ref.start === 0 ? " " : markdown[ref.start - 1]!
    if (openBefore(ref.start) > 0 || !OPENERS.has(before) || !shields.free(ref.start, ref.end)) continue
    out += markdown.slice(at, ref.start) + `[${ref.raw.replace(/([\\[\]])/g, "\\$1")}](${ref.raw})`
    at = ref.end
  }
  return out + markdown.slice(at)
}
