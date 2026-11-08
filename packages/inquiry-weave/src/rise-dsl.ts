/**
 * The RISE address — a specification, wherever its repository is checked out
 * (jgwill/Miadi#769, A4; Guillaume, 2026-10-10: "rise://<owner>/<repo>/<filepath>
 * that way we just have to wire something locally of where the repo is").
 *
 *   rise://<owner>/<repo>/<path>[@<commit>]
 *
 *   rise://jgwill/Miadi/rispecs/AGENTS.md
 *   rise://jgwill/llms-txt/llms-rise-framework.txt@27cf18f
 *   rise://jgwill/episodes/miadi-chronicle/2026-10-10-episode-552-x/rispecs/what-an-episode-holds/SPEC.md
 *
 * The address names the repository and the file, never a host path. Where
 * that repository is checked out on this host is a local map, read by the
 * server-only `rise-workspaces.ts` (exported from the package root, never from
 * `./references`, which stays free of Node so a browser can take it). A host
 * with no checkout opens the file on GitHub.
 * Grounding: foundations/resource-addressing-and-terminal-hypermedia/.
 */

import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const RISE_SCHEME = "rise:"

export interface ParsedRiseUri {
  uri: string
  canonical: string
  owner: string
  repo: string
  /** Repository-relative path, forward slashes, no leading slash. */
  path: string
  /** A commit, tag or branch the address pins. */
  commit?: string
  query: Record<string, string>
  options: Record<string, string>
  fragment?: string
}

const NAME = "[A-Za-z0-9][A-Za-z0-9._-]{0,99}"
// [1]=owner [2]=repo [3]=path [4]=commit [5]=query [6]=fragment
const RISE_URI_RE = new RegExp(
  `^rise:(?:\\/\\/)?(${NAME})\\/(${NAME})\\/((?:[A-Za-z0-9._~-]{1,128}\\/){0,16}[A-Za-z0-9._~-]{1,128})(?:@([A-Za-z0-9._\\/-]{1,80}))?(?:\\?([^#\\u0000-\\u001f\\u007f-\\u009f]*))?(?:#([^\\u0000-\\u001f\\u007f-\\u009f]*))?$`,
  "i",
)

export function isRiseUri(href: string | undefined): boolean {
  return typeof href === "string" && /^rise:/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export function canonicalRiseRef(owner: string, repo: string, path: string, commit?: string): string {
  return `${RISE_SCHEME}//${owner}/${repo}/${path}${commit ? `@${commit}` : ""}`
}

export function parseRiseUri(uri: string): ParsedRiseUri | null {
  const trimmed = uri.trim()
  const m = RISE_URI_RE.exec(trimmed)
  if (!m || !m[1] || !m[2] || !m[3]) return null
  const [, owner, repo, path, commit] = m
  const segments = path!.split("/")
  if (segments.some((s) => s === "." || s === ".." || s.startsWith("."))) return null
  if (owner!.includes("..") || repo!.includes("..")) return null
  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  for (const pair of (m[5] ?? "").split("&")) {
    if (!pair) continue
    const eq = pair.indexOf("=")
    const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
    const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
    if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
    else query[key] = value
  }
  const fragment = m[6] || undefined
  const params = [
    ...Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
    ...Object.entries(options).map(([k, v]) => `${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
  ]
  const canonical = canonicalRiseRef(owner!, repo!, path!, commit) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return { uri: trimmed, canonical, owner: owner!, repo: repo!, path: path!, ...(commit ? { commit } : {}), query, options, ...(fragment ? { fragment } : {}) }
}

/** The wheel node id a spec address names: `rise:<owner>/<repo>/<path>` (no commit: one node per file). */
export function riseNodeId(parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path">): string {
  return `rise:${parsed.owner}/${parsed.repo}/${parsed.path}`
}

/** Repositories whose remote is not GitHub: `jgwill/episodes` lives on gaia (`/srv/git/jgwill/episodes.git`). */
export const RISE_REPOS_WITHOUT_GITHUB: ReadonlySet<string> = new Set(["jgwill/episodes"])

/** The file on GitHub, at the pinned commit or at HEAD of the default branch; null when the repository has no GitHub page. */
export function riseGithubUrl(parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path" | "commit" | "fragment">, defaultRef = "HEAD"): string | null {
  if (RISE_REPOS_WITHOUT_GITHUB.has(`${parsed.owner}/${parsed.repo}`)) return null
  const ref = parsed.commit ?? defaultRef
  const path = parsed.path.split("/").map(encodeURIComponent).join("/")
  return `https://github.com/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/blob/${encodeURIComponent(ref)}/${path}${parsed.fragment ? `#${encodeURI(parsed.fragment)}` : ""}`
}

/** Every `rise:` address in a text, as written, in order of first appearance; code is skipped. */
export function extractRiseUris(text: string): string[] {
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  const re = /(?<![\w/?=&%.~+:@#!-])rise:(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,600}/gi
  const seen = new Set<string>()
  const out: string[] = []
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parseRiseUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
