/**
 * The tmux scheme: the address of one tmux session (jgwill/Miadi#968). Guillaume
 * cited the first one in a commit message, e7db5c7f:
 *
 *   miadi-tmux:<account>@<host>:<session>
 *
 *   miadi-tmux://mia@gaia:mino-t3-2611071211-fork1-t5-miadi-film-apt-2611071058
 *
 * tmux keeps one server per account on a host, so the three parts together are
 * what a session name means. The session is spelled the way tmux lets it be
 * spelled (tmux itself replaces `.` and `:` in a name), with a first character
 * that cannot read as a flag or as tmux's `=` target prefix. Every part is
 * checked here because a reference is printed into terminals and read back from
 * them, and whatever opens one hands the session name to tmux.
 *
 * An address names a session and acts on nothing: it does not say the session is
 * alive, and opening one starts no ssh and types into no pane. The grammar
 * follows the other schemes: `//` accepted on input and dropped from the
 * canonical form, `mc.*` options folded, control characters refused.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_TMUX_SCHEME = "miadi-tmux:"

export interface TmuxAddressParts {
  /** The Unix account whose tmux server holds the session. */
  account: string
  /** The host, lowercased. A short name or a full one: compare with `tmuxHostMatches`. */
  host: string
  session: string
}

export interface ParsedTmuxUri extends TmuxAddressParts {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: no `//`, options and fragment preserved. */
  canonical: string
  /** `<account>@<host>:<session>`. */
  id: string
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  fragment?: string
}

// [1]=account@host:session [2]=query [3]=fragment
const TMUX_URI_RE = /^miadi-tmux:(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i
const ACCOUNT_RE = /^[A-Za-z_][A-Za-z0-9_-]{0,31}$/
const HOST_RE = /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,62})(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,62}))*$/
const SESSION_RE = /^[A-Za-z0-9_][A-Za-z0-9_+~-]{0,199}$/

export function isTmuxUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-tmux:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/**
 * `<account>@<host>:<session>`, or null when the parts are not an address. Nothing is percent-decoded here: an encoded separator is not a separator.
 *
 * `<account>@<host>/<session>` is the same address. Written after `//` it is the spelling a URL parser
 * reads (Qt, a browser, Python's urlsplit): `//mia@eury:t3` makes `t3` a port, which they refuse, while
 * `//mia@eury/t3` is a user, a host and a path. Guillaume clicked `miadi-tmux://mia@eury/t3-…` and the door
 * read it as a chronicle reference (jgwill/Miadi#968). Neither a host nor a session can hold a `/` or a `:`.
 */
function partsOf(path: string): TmuxAddressParts | null {
  const at = path.indexOf("@")
  const separator = path.slice(at + 1).search(/[:/]/)
  if (at < 1 || separator < 0) return null
  const colon = at + 1 + separator
  const account = path.slice(0, at)
  const host = path.slice(at + 1, colon)
  const session = path.slice(colon + 1)
  if (!ACCOUNT_RE.test(account) || !HOST_RE.test(host) || !SESSION_RE.test(session)) return null
  return { account, host: host.toLowerCase(), session }
}

/** The canonical address of a session, without options. */
export function canonicalTmuxRef(parts: TmuxAddressParts): string {
  return `${MIADI_TMUX_SCHEME}${parts.account}@${parts.host}:${parts.session}`
}

/** The address as a person cites it in prose, with the `//` a terminal links. */
export function tmuxCitation(parts: TmuxAddressParts): string {
  return `${MIADI_TMUX_SCHEME}//${parts.account}@${parts.host}:${parts.session}`
}

export function parseTmuxUri(uri: string): ParsedTmuxUri | null {
  const trimmed = uri.trim()
  const m = TMUX_URI_RE.exec(trimmed)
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
  const canonical = canonicalTmuxRef(parts) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return {
    uri: trimmed,
    canonical,
    ...parts,
    id: `${parts.account}@${parts.host}:${parts.session}`,
    query,
    options,
    ...(fragment ? { fragment } : {}),
  }
}

/** A host name and its full name are one host: `gaia` and `gaia.example.net`. */
export function tmuxHostMatches(host: string, thisHost: string): boolean {
  const first = (name: string) => name.trim().toLowerCase().split(".")[0] ?? ""
  return first(host) !== "" && first(host) === first(thisHost)
}

/**
 * The session in the cockpit of the host that holds it, full screen: an address
 * names one session, so it opens on that session's own page. The cockpit reads
 * `full` from its URL (Miadi lib/tide-view-url.ts), and leaving full screen
 * there drops it.
 */
export function tmuxCockpitRoute(parts: TmuxAddressParts): string {
  return `/tide?${new URLSearchParams({ mux: "tmux", session: parts.session, full: "1" }).toString()}`
}

/** Where a chip points: the host's open door, which decides who is sent where. */
export function tmuxOpenRoute(parts: TmuxAddressParts): string {
  return `/api/chronicle/open?uri=${encodeURIComponent(canonicalTmuxRef(parts))}`
}

/** Every tmux address in a text, as written, in order of first appearance. Code is not a reference. */
export function extractTmuxUris(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-tmux:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,512}/gi
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parseTmuxUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
