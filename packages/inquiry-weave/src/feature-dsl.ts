/**
 * The feature scheme: the address of one feature a git repository has, the
 * thing an episode is meant to develop (jgwill/medicine-wheel#195, Guillaume,
 * take 261206063845 of Episode 587: an episode develops one feature in a day
 * or two, and a capability is reached through several features).
 *
 *   miadi-feature:<owner>/<repo>/<slug>
 *
 *   miadi-feature://jgwill/dotagents/musical-composition-review
 *
 * It names the repository mapping's node `feature:<owner>/<repo>#<slug>`
 * (`@medicine-wheel/developer-repository-mapping`), a row of the owner hub's
 * `features.jsonl` that realizes one platform capability and, since
 * jgwill/medicine-wheel#196, names the episodes that develop it. The slug is a
 * path segment here because `#` is the address's fragment, as in every other
 * scheme. `<slug>` is kebab-case, as the mapping requires.
 *
 * An address carries an identity and never a location. The door is
 * `/api/chronicle/open`, which sends the reader to the feature's page. The
 * grammar follows the other artefact schemes: `//` accepted on input and
 * dropped from the canonical form, `mc.*` options folded, control characters
 * refused because a reference is printed into terminals.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_FEATURE_SCHEME = "miadi-feature:"

export interface FeatureAddressParts {
  owner: string
  repo: string
  /** The feature's kebab-case slug, as the repository mapping writes it. */
  slug: string
}

export interface ParsedFeatureUri extends FeatureAddressParts {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: no `//`, options and fragment preserved. */
  canonical: string
  /** `<owner>/<repo>/<slug>`. */
  id: string
  /** The repository mapping's node id: `feature:<owner>/<repo>#<slug>`. */
  nodeId: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  fragment?: string
}

// [1]=path [2]=query [3]=fragment
const FEATURE_URI_RE = /^miadi-feature:(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i
/** A git owner or repository name, as GitHub and a host's bare repositories spell them. */
const OWNER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
/** The repository mapping's feature slug: kebab-case. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function isFeatureUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-feature:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** `<owner>/<repo>/<slug>`, or null when the parts are not an address. */
function partsOf(path: string): FeatureAddressParts | null {
  const segments = path.replace(/\/$/, "").split("/").map(safeDecode)
  if (segments.length !== 3) return null
  const [owner, repo, slug] = segments as [string, string, string]
  if (!OWNER_RE.test(owner) || !OWNER_RE.test(repo) || repo.endsWith(".git") || repo === "." || repo === "..") return null
  if (!SLUG_RE.test(slug) || slug.length > 100) return null
  return { owner, repo, slug }
}

/** The canonical address of a feature, without options. */
export function canonicalFeatureRef(parts: FeatureAddressParts): string {
  return `${MIADI_FEATURE_SCHEME}${parts.owner}/${parts.repo}/${parts.slug}`
}

/** The address as a person cites it in prose, with the `//` a terminal links: `miadi-feature://owner/repo/slug`. */
export function featureCitation(parts: FeatureAddressParts): string {
  return `${MIADI_FEATURE_SCHEME}//${parts.owner}/${parts.repo}/${parts.slug}`
}

/** The repository mapping's node id the address names: `feature:<owner>/<repo>#<slug>`. */
export function featureNodeIdOf(parts: FeatureAddressParts): string {
  return `feature:${parts.owner}/${parts.repo}#${parts.slug}`
}

/** The address of a repository mapping node id `feature:<owner>/<repo>#<slug>`, or null. */
export function featureRefOfNodeId(nodeId: string): string | null {
  const m = /^feature:([^/#\s]+)\/([^/#\s]+)#([^#\s]+)$/.exec(nodeId.trim())
  if (!m) return null
  const parts = partsOf(`${m[1]}/${m[2]}/${m[3]}`)
  return parts ? canonicalFeatureRef(parts) : null
}

export function parseFeatureUri(uri: string): ParsedFeatureUri | null {
  const trimmed = uri.trim()
  const m = FEATURE_URI_RE.exec(trimmed)
  if (!m || !m[1]) return null
  const parts = partsOf(m[1])
  if (!parts) return null

  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  for (const pair of (m[2] ?? "").split("&")) {
    if (!pair) continue
    const eq = pair.indexOf("=")
    const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
    const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
    if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
    else query[key] = value
  }
  const fragment = m[3] || undefined
  const params = [
    ...Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
    ...Object.entries(options).map(([k, v]) => `${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
  ]
  const canonical = canonicalFeatureRef(parts) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return {
    uri: trimmed,
    canonical,
    ...parts,
    id: `${parts.owner}/${parts.repo}/${parts.slug}`,
    nodeId: featureNodeIdOf(parts),
    query,
    options,
    ...(fragment ? { fragment } : {}),
  }
}

/** The feature's page on a Miadi front: `/features/<owner>/<repo>/<slug>`. */
export function featurePageRoute(parts: FeatureAddressParts): string {
  return `/features/${[parts.owner, parts.repo, parts.slug].map(encodeURIComponent).join("/")}`
}

/** Where a chip points: the host's open door, which sends the reader to the page. */
export function featureOpenRoute(parts: FeatureAddressParts): string {
  return `/api/chronicle/open?uri=${encodeURIComponent(canonicalFeatureRef(parts))}`
}

/** Every feature address in a text, as written, in order of first appearance. Code is not a reference. */
export function extractFeatureUris(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-feature:(?:\/\/)?[A-Za-z0-9._~/?=&%#+-]{1,512}/gi
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parseFeatureUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
