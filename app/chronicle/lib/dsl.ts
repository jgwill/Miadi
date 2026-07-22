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

// Numbered groups (repo tsc target is ES6; named groups need ES2018):
// URI_RE      → [1]=path  [2]=query  [3]=fragment
// DIRECTIVE_RE → [1]=uri  [2]=opts
const URI_RE =
  /^miadi-chronicle:\/\/([A-Za-z0-9._~-]+(?:\/[A-Za-z0-9._~-]+)*)(?:\?([^#]*))?(?:#(.*))?$/

const DIRECTIVE_RE =
  /\{\{\s*(miadi-chronicle:\/\/[^|}\s]+)\s*(?:\|\s*([^}]*?))?\s*\}\}/g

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
  return typeof href === "string" && href.startsWith(MIADI_CHRONICLE_SCHEME)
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
      const key = decodeURIComponent(eq === -1 ? pair : pair.slice(0, eq))
      const value = eq === -1 ? "" : decodeURIComponent(pair.slice(eq + 1))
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

/**
 * Markdown pre-pass: rewrite each `{{ uri | opts }}` directive into a
 * standard markdown link, folding options into the URI as mc.* params:
 *   {{ miadi-chronicle://126 | show=card, label="Mila" }}
 *   → [Mila](miadi-chronicle://126?mc.show=card&mc.label=Mila)
 * Invalid URIs are left as literal text (graceful degradation).
 */
export function transformDirectives(markdown: string): string {
  return markdown.replace(DIRECTIVE_RE, (raw, uriGroup: string, optsGroup?: string) => {
    const parsed = parseMiadiChronicleUri(uriGroup)
    if (!parsed) return raw
    const options = parseOptionTail(optsGroup)
    const label = options.label || parsed.episodePath

    const params: string[] = []
    for (const [k, v] of Object.entries(parsed.query)) {
      params.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    }
    for (const [k, v] of Object.entries({ ...parsed.options, ...options })) {
      if (k === "label" && v === label) {
        // label is already the link text; still carried for API consumers
      }
      params.push(`${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    }

    const queryPart = params.length ? `?${params.join("&")}` : ""
    const fragmentPart = parsed.fragment ? `#${parsed.fragment}` : ""
    return `[${label}](miadi-chronicle://${parsed.episodePath}${queryPart}${fragmentPart})`
  })
}

/** Collect every chronicle reference (link-form hrefs must be added by caller). */
export function extractChronicleUris(markdown: string): string[] {
  const uris = new Set<string>()
  for (const d of findDirectives(markdown)) uris.add(d.uri)
  // Link form: [text](miadi-chronicle://…)
  const LINK_RE = /\]\((miadi-chronicle:\/\/[^)\s]+)\)/g
  for (const m of markdown.matchAll(LINK_RE)) uris.add(m[1])
  return [...uris]
}
