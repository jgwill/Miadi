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
const DIRECTIVE_RE =
  /\{\{[ \t]*(miadi-chronicle:(?:\/\/)?[^|}\s]+)[ \t]*(?:\|[ \t]*([^}\n]*?))?[ \t]*\}\}/gi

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
  const OPTION_RE = /([A-Za-z0-9._~-]+)\s*=\s*(?:"([^"\n]*)"|([A-Za-z0-9._~/-]+))/g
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

function rewriteDirective(raw: string, uriGroup: string, optsGroup?: string): string {
  const parsed = parseMiadiChronicleUri(uriGroup)
  if (!parsed) return raw
  const options = parseOptionTail(optsGroup)
  const label = options.label || parsed.episodePath

  const params: string[] = []
  for (const [k, v] of Object.entries(parsed.query)) {
    params.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
  }
  // label rides along as mc.label even though it is also the link text, so
  // API consumers resolving the folded URI see the same display intent.
  for (const [k, v] of Object.entries({ ...parsed.options, ...options })) {
    params.push(`${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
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
      i % 2 === 1 ? part : part.replace(DIRECTIVE_RE, rewriteDirective),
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
