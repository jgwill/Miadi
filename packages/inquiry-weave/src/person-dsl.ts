/**
 * The person scheme: the address of one person of the factory (jgwill/Miadi#1058).
 * Guillaume, 2026-11-17, on how a draft names a person: "@Name Makes sense as well
 * as miadi-person:// address in the reference-ui grammar."
 *
 *   miadi-person:<node id>
 *
 *   miadi-person://node:human:1793984994409:gwdamn
 *
 * The node id is the wheel's id of the person, `node:<being>:<digits>:<suffix>`,
 * the same id the identity doors use. A name changes and two people can share
 * one, so the address carries the id and a page shows the name.
 *
 * An address names a person and grants nothing: it says nothing about them that
 * the text did not, and whoever resolves it decides what a reader may learn (a
 * name and whether they are human or an agent, never an email). The grammar
 * follows the other schemes: `//` accepted on input and dropped from the
 * canonical form, `mc.*` options folded, control characters refused.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_PERSON_SCHEME = "miadi-person:"

/** The wheel's person id: `node:human:1793984994409:gwdamn`, `node:agent:…`. */
export const PERSON_NODE_ID_RE = /^node:[a-z]+:\d+:[a-z0-9]+$/

export interface ParsedPersonUri {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: no `//`, options and fragment preserved. */
  canonical: string
  /** The person's node id. */
  id: string
  /** `human`, `agent`, as the id spells it. */
  being: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  fragment?: string
}

// [1]=node id [2]=query [3]=fragment
const PERSON_URI_RE = /^miadi-person:(?:\/\/)?([A-Za-z0-9:]{1,200})(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

export function isPersonUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-person:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** The canonical address of a person, without options. */
export function canonicalPersonRef(id: string): string {
  return `${MIADI_PERSON_SCHEME}${id}`
}

/** The address as a person cites it in prose, with the `//` a terminal links. */
export function personCitation(id: string): string {
  return `${MIADI_PERSON_SCHEME}//${id}`
}

export function parsePersonUri(uri: string): ParsedPersonUri | null {
  const trimmed = uri.trim()
  const m = PERSON_URI_RE.exec(trimmed)
  if (!m || !m[1]) return null
  const id = m[1].toLowerCase()
  if (!PERSON_NODE_ID_RE.test(id)) return null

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
  const canonical = canonicalPersonRef(id) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return {
    uri: trimmed,
    canonical,
    id,
    being: id.split(":")[1] ?? "",
    query,
    options,
    ...(fragment ? { fragment } : {}),
  }
}

/**
 * Where one person is read on a Miadi front: the identity door's record of them.
 * No page shows one person to a reader yet; an admin reads this record, anyone
 * else is refused by it, and `/api/chronicle/resolve` answers a signed-in reader
 * the name and being.
 */
export function personRecordRoute(id: string): string {
  return `/api/identity/people/${encodeURIComponent(id)}`
}

/** Every person address in a text, as written, in order of first appearance. Code is not a reference. */
export function extractPersonUris(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-person:(?:\/\/)?[A-Za-z0-9:?=&%#._~-]{1,512}/gi
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parsePersonUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
