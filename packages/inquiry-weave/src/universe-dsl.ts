/**
 * The universe scheme: the address of a universe, of one of its series, and of
 * an episode in it (jgwill/Miadi#1264, `rispecs/several-universes/SPEC.md`, V9
 * to V13).
 *
 *   miadi-universe://<name>                      the universe
 *   miadi-universe://<name>/<n>                  an episode of its first series
 *   miadi-universe://<name>/<series>             a series
 *   miadi-universe://<name>/<series>/<n>         an episode of that series
 *
 * The universe's id stands in place of its name, and works on any machine. A
 * series starts with a letter and an episode with a digit (`12`, or its folder
 * `2030-01-02-episode-012-…`), so the two are never read for one another. What
 * follows the episode is what follows it in `miadi-chronicle:`
 * (`rispecs/miadi-chronicle-dsl/SPEC.md` §15), read by the same parser.
 *
 * The universe is the authority of the address, so the canonical form keeps its
 * `//`, where the other schemes drop it. `miadi-chronicle://587` is not one of
 * these: it is an episode of the Miadi Chronicle, for good.
 *
 * An address says which universe and never where it is, nor whether the reader
 * may open it. Pure: no fs, no fetch.
 */

import { isSeriesId, isUniverseId, isUniverseName } from "@miadi/episodic-memory-schema"
import { MIADI_CHRONICLE_SCHEME, OPTION_PREFIX, parseMiadiChronicleUri, type ParsedChronicleUri } from "./chronicle-dsl.js"

export const MIADI_UNIVERSE_SCHEME = "miadi-universe:"

/**
 * What someone with no place is told, and what an address that names nothing is
 * answered: the same words, so the answer never says which of the two it is (V3).
 */
export const NOTHING_OPEN_TO_YOU =
  "Nothing here is open to you. Either this address does not exist, or you have no place in it. If someone invited you, ask them."

export interface UniverseAddressParts {
  /** Its name, or its id. */
  universe: string
  series?: string
  /** The episode and what follows it: `12`, `12/chapter-02`. */
  episodePath?: string
}

export interface ParsedUniverseUri extends UniverseAddressParts {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: `//` kept, options and fragment preserved. */
  canonical: string
  /** The address without scheme, options or fragment: `<universe>/<series>/12`. */
  id: string
  /** The episode part as `miadi-chronicle:` reads it, its query, options and fragment included. */
  episode?: ParsedChronicleUri
  query: Record<string, string>
  options: Record<string, string>
  fragment?: string
}

// [1]=universe [2]=path [3]=query [4]=fragment
const UNIVERSE_URI_RE = /^miadi-universe:(?:\/\/)?([a-z0-9-]{1,63})(?:\/([^?#\s\u0000-\u001f\u007f-\u009f]{0,400}))?(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

export function isUniverseUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-universe:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

const idOf = (parts: UniverseAddressParts) => [parts.universe, parts.series, parts.episodePath].filter(Boolean).join("/")

/** The address, as it is written in prose and stored: `miadi-universe://<name>/<series>/<n>`. */
export function canonicalUniverseRef(parts: UniverseAddressParts): string {
  return `${MIADI_UNIVERSE_SCHEME}//${idOf(parts)}`
}

/** Parse one URI. Returns null on anything malformed, never throws. */
export function parseUniverseUri(uri: string): ParsedUniverseUri | null {
  const trimmed = uri.trim()
  const m = UNIVERSE_URI_RE.exec(trimmed)
  if (!m) return null
  // The authority of an address has no case, and a link opener lowers it.
  const universe = m[1]!.toLowerCase()
  if (!isUniverseName(universe) && !isUniverseId(universe)) return null

  const segments = (m[2] ?? "").replace(/\/$/, "").split("/")
  const series = isSeriesId(segments[0]) ? segments.shift() : undefined
  const episodePath = segments.join("/")
  if (episodePath && !/^\d/.test(episodePath)) return null

  const tail = `${m[3] ? `?${m[3]}` : ""}${m[4] ? `#${m[4]}` : ""}`
  const episode = episodePath ? parseMiadiChronicleUri(`${MIADI_CHRONICLE_SCHEME}${episodePath}${tail}`) : null
  if (episodePath && !episode) return null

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
  const fragment = m[4] || undefined
  const parts: UniverseAddressParts = { universe, ...(series ? { series } : {}), ...(episodePath ? { episodePath } : {}) }
  // An episode's canonical spelling, chapter number named and query included, is the chronicle parser's.
  const params = [
    ...Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
    ...Object.entries(options).map(([k, v]) => `${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
  ]
  const canonical = episode
    ? `${canonicalUniverseRef({ universe, series })}/${episode.canonical.slice(MIADI_CHRONICLE_SCHEME.length)}`
    : canonicalUniverseRef(parts) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return { uri: trimmed, canonical, ...parts, id: idOf(parts), ...(episode ? { episode } : {}), query, options, ...(fragment ? { fragment } : {}) }
}

/** Its page on a Miadi front: `/universes/<universe>/<series>/<n>`. */
export function universePageRoute(parts: UniverseAddressParts): string {
  return `/universes/${idOf(parts).split("/").map(encodeURIComponent).join("/")}`
}

/** Where a chip points: the host's open door, which says when nothing is open to the reader. */
export function universeOpenRoute(parts: UniverseAddressParts): string {
  return `/api/chronicle/open?uri=${encodeURIComponent(canonicalUniverseRef(parts))}`
}

/** Every universe address in a text, as written, in order of first appearance. Code is not a reference. */
export function extractUniverseUris(text: string): string[] {
  const seen = new Set<string>()
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-universe:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+-]{1,512}/gi
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (parseUniverseUri(raw)) seen.add(raw)
  }
  return [...seen]
}
