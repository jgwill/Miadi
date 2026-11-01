/**
 * The capability scheme: the address of one thing a git repository provides
 * to others (Episode 568's Capability Registry; the scheme decided by William
 * on 2026-11-01):
 *
 *   miadi-capability:<owner>/<repo>/<kind>/<name>
 *
 *   miadi-capability://jgwill/medicine-wheel/cli/mw
 *   miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check
 *   miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave
 *
 * `<kind>` is what the repository provides it as: `package`, `cli` and `skill`
 * are what `miadi-repomap scan` reads today. The grammar takes any lowercase
 * word, so a kind the registry adds later (an MCP tool, an API route, a
 * plugin) parses before it resolves. `<name>` is the capability's own name and
 * may hold `/`, as a scoped package does.
 *
 * An address carries an identity and never a location: the registry answers
 * which file it was read from, at which commit, and what it says. The door is
 * `/api/chronicle/open`, which sends the reader to the capability's page. The
 * grammar follows the other artefact schemes: `//` accepted on input and
 * dropped from the canonical form, `mc.*` options folded, control characters
 * refused because a reference is printed into terminals.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_CAPABILITY_SCHEME = "miadi-capability:"

export interface CapabilityAddressParts {
  owner: string
  repo: string
  /** `package`, `cli`, `skill`, … */
  kind: string
  /** The capability's own name; a scoped package keeps its `/`. */
  name: string
}

export interface ParsedCapabilityUri extends CapabilityAddressParts {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: no `//`, options and fragment preserved. */
  canonical: string
  /** `<owner>/<repo>/<kind>/<name>`. */
  id: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  fragment?: string
}

// [1]=path [2]=query [3]=fragment
const CAPABILITY_URI_RE = /^miadi-capability:(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i
/** A git owner or repository name, as GitHub and a host's bare repositories spell them. */
const OWNER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/
const KIND_RE = /^[a-z][a-z0-9-]{0,31}$/
/** One segment of a name: an npm name segment, a command, a skill name. */
const NAME_SEGMENT_RE = /^[A-Za-z0-9@._~+-]{1,214}$/

export function isCapabilityUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-capability:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** `<owner>/<repo>/<kind>/<name>`, or null when the parts are not an address. */
function partsOf(path: string): CapabilityAddressParts | null {
  const segments = path.replace(/\/$/, "").split("/").map(safeDecode)
  if (segments.length < 4) return null
  const [owner, repo, kindWord, ...nameSegments] = segments as [string, string, string, ...string[]]
  const kind = kindWord.toLowerCase()
  if (!OWNER_RE.test(owner) || !OWNER_RE.test(repo) || repo.endsWith(".git") || !KIND_RE.test(kind)) return null
  if (nameSegments.some((s) => !NAME_SEGMENT_RE.test(s) || s === "." || s === "..")) return null
  return { owner, repo, kind, name: nameSegments.join("/") }
}

/** The canonical address of a capability, without options. */
export function canonicalCapabilityRef(parts: CapabilityAddressParts): string {
  return `${MIADI_CAPABILITY_SCHEME}${parts.owner}/${parts.repo}/${parts.kind}/${parts.name}`
}

/** The address as a person cites it in prose, with the `//` a terminal links: `miadi-capability://owner/repo/kind/name`. */
export function capabilityCitation(parts: CapabilityAddressParts): string {
  return `${MIADI_CAPABILITY_SCHEME}//${parts.owner}/${parts.repo}/${parts.kind}/${parts.name}`
}

export function parseCapabilityUri(uri: string): ParsedCapabilityUri | null {
  const trimmed = uri.trim()
  const m = CAPABILITY_URI_RE.exec(trimmed)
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
  const canonical = canonicalCapabilityRef(parts) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return {
    uri: trimmed,
    canonical,
    ...parts,
    id: `${parts.owner}/${parts.repo}/${parts.kind}/${parts.name}`,
    query,
    options,
    ...(fragment ? { fragment } : {}),
  }
}

/** The capability's page on a Miadi front: `/capabilities/<owner>/<repo>/<kind>/<name>`. */
export function capabilityPageRoute(parts: CapabilityAddressParts): string {
  return `/capabilities/${[parts.owner, parts.repo, parts.kind, ...parts.name.split("/")].map(encodeURIComponent).join("/")}`
}

/** Where a chip points: the host's open door, which sends the reader to the page. */
export function capabilityOpenRoute(parts: CapabilityAddressParts): string {
  return `/api/chronicle/open?uri=${encodeURIComponent(canonicalCapabilityRef(parts))}`
}

/** Every capability address in a text, as written, in order of first appearance. Code is not a reference. */
export function extractCapabilityUris(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-capability:(?:\/\/)?[A-Za-z0-9._~/?=&%#+@-]{1,512}/gi
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parseCapabilityUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
