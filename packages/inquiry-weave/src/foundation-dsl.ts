/**
 * miadi-foundation URI parsing — the address of a distributed foundation
 * packet (jgwill/Miadi#713, SPEC §10).
 *
 *   miadi-foundation:<slug>                      the packet
 *   miadi-foundation:<slug>/<file>               one file in it
 *   miadi-foundation:<slug>/synthesis.md#heading a place in that file
 *
 * Grounded in foundations/resource-addressing-and-terminal-hypermedia/, the
 * packet this scheme first names:
 *
 *  - The address is a NAME, never a location (Kahn & Wilensky 1995). The
 *    page on a web front, the file in `@miadi/foundations`, and the directory
 *    in a repo are locations a resolver chooses at render time, by audience.
 *    No base URL ever enters `canonical`.
 *  - ROOTLESS, as `miadi-chronicle:` is: `//` would make every RFC 3986
 *    parser read the slug as a host. `//` is accepted on input and
 *    normalized away.
 *  - Rendering options ride in `mc.*`, apart from the address, the same
 *    split Dexter makes between presentation specifications and anchors.
 *
 * Pure — no fs, no fetch, no React.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_FOUNDATION_SCHEME = "miadi-foundation:"

// [1]=slug [2]=`/file/path` or "" [3]=query [4]=fragment. The slug is a
// packet directory name; the scheme is case-insensitive, the slug is not
// (`hAWK` is a packet). Query and fragment refuse control characters, as the
// chronicle grammar does: a reference is printed into terminals
// (jgwill/Miadi#706 security review, F3).
const FOUNDATION_URI_RE =
  /^miadi-foundation:(?:\/\/)?([A-Za-z0-9][A-Za-z0-9._-]{0,127})((?:\/[A-Za-z0-9._~-]{1,128}){0,8})\/?(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

export interface ParsedFoundationUri {
  /** The full original URI, exactly as given. */
  uri: string
  /** Rootless, `mc.*` options and fragment preserved: what a caller should cite. */
  canonical: string
  /** The packet directory name. */
  slug: string
  /** A file inside the packet, e.g. "synthesis.md", when the address names one. */
  file?: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  /** A place inside the file, e.g. a heading anchor. */
  fragment?: string
}

export function isFoundationUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-foundation:/i.test(href)
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** The bare address: `miadi-foundation:<slug>[/<file>]`. */
export function canonicalFoundationRef(slug: string, file?: string): string {
  return `${MIADI_FOUNDATION_SCHEME}${slug}${file ? `/${file}` : ""}`
}

/** Parse one URI. Returns null on anything malformed or walking out of the packet — never throws. */
export function parseFoundationUri(uri: string): ParsedFoundationUri | null {
  const trimmed = uri.trim()
  const m = FOUNDATION_URI_RE.exec(trimmed)
  if (!m || !m[1]) return null
  const slug = m[1]
  const segments = m[2] ? m[2].slice(1).split("/") : []
  // `.` and `..` name no file in a packet; the slug may not hide one either.
  if (slug.includes("..") || segments.some((s) => s === "." || s === ".." || s.startsWith("."))) return null

  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  for (const pair of (m[3] ?? "").split("&")) {
    if (!pair) continue
    const eq = pair.indexOf("=")
    const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
    const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
    if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
    else query[key] = value
  }
  const file = segments.length > 0 ? segments.join("/") : undefined
  const fragment = m[4] || undefined

  const params = [
    ...Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
    ...Object.entries(options).map(([k, v]) => `${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
  ]
  const canonical =
    canonicalFoundationRef(slug, file) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")

  return { uri: trimmed, canonical, slug, ...(file ? { file } : {}), query, options, ...(fragment ? { fragment } : {}) }
}

/**
 * The web route of a packet or one of its files, relative to any front:
 * `/foundations/<slug>[/<file>][#fragment]`. The front is the host's choice.
 */
export function foundationRoute(parsed: Pick<ParsedFoundationUri, "slug" | "file" | "fragment">): string {
  const file = parsed.file ? `/${parsed.file.split("/").map(encodeURIComponent).join("/")}` : ""
  const fragment = parsed.fragment ? `#${encodeURI(parsed.fragment)}` : ""
  return `/foundations/${encodeURIComponent(parsed.slug)}${file}${fragment}`
}
