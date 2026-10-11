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
 * that repository is checked out on this host is a local map:
 * `MIADI_RISE_WORKSPACES` (JSON, `{ "owner/repo": "/path" }`), then
 * `config/stc-workspaces.json` (its `workspaces[].repository` → `localPath`),
 * then the `/workspace/repos/<owner>/<repo>` convention, then the checkouts
 * this host is known to keep. A host with no checkout opens the file on
 * GitHub. Grounding: foundations/resource-addressing-and-terminal-hypermedia/.
 */

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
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

/** The file on GitHub, at the pinned commit or on the default branch. */
export function riseGithubUrl(parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path" | "commit" | "fragment">, defaultBranch = "main"): string {
  const ref = parsed.commit ?? defaultBranch
  const path = parsed.path.split("/").map(encodeURIComponent).join("/")
  return `https://github.com/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/blob/${encodeURIComponent(ref)}/${path}${parsed.fragment ? `#${encodeURI(parsed.fragment)}` : ""}`
}

/** The checkouts this host keeps for repositories the workspace map may not list. */
export const KNOWN_RISE_WORKSPACES: Record<string, string> = {
  "jgwill/Miadi": "/a/src/Miadi",
  "jgwill/etc-claude-code": "/etc/claude-code",
  "jgwill/episodes": "/srv/miadi/episodes",
}

export interface RiseWorkspaceOptions {
  env?: NodeJS.ProcessEnv
  /** The `config/stc-workspaces.json` to read; default is the Miadi checkout's. */
  workspacesFile?: string
  /** The folder the `/workspace/repos/<owner>/<repo>` convention lives under. */
  reposRoot?: string
  known?: Record<string, string>
}

/**
 * Where `<owner>/<repo>` is checked out on this host, or null. Order:
 * `MIADI_RISE_WORKSPACES`, the stc workspaces map, `/workspace/repos`, the
 * known checkouts. A path is answered only when it exists.
 */
export function riseWorkspacePath(owner: string, repo: string, options: RiseWorkspaceOptions = {}): string | null {
  const env = options.env ?? process.env
  const key = `${owner}/${repo}`
  const candidates: string[] = []
  try {
    const fromEnv = env.MIADI_RISE_WORKSPACES ? (JSON.parse(env.MIADI_RISE_WORKSPACES) as Record<string, unknown>) : {}
    if (typeof fromEnv[key] === "string") candidates.push(fromEnv[key] as string)
  } catch {
    // an unreadable env map is no map
  }
  const file = options.workspacesFile ?? join(env.MIADI_SRC ?? "/a/src/Miadi", "config", "stc-workspaces.json")
  try {
    const doc = JSON.parse(readFileSync(file, "utf8")) as { workspaces?: Array<{ repository?: unknown; localPath?: unknown }> }
    for (const w of doc.workspaces ?? []) {
      if (w.repository === key && typeof w.localPath === "string") candidates.push(w.localPath)
    }
  } catch {
    // no map on this host
  }
  candidates.push(join(options.reposRoot ?? "/workspace/repos", owner, repo))
  const known = options.known ?? KNOWN_RISE_WORKSPACES
  if (known[key]) candidates.push(known[key]!)
  for (const candidate of candidates) if (existsSync(candidate)) return candidate
  return null
}

/** The file a spec address names on this host, or null when the repository is not checked out here. */
export function riseLocalPath(parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path">, options: RiseWorkspaceOptions = {}): string | null {
  const root = riseWorkspacePath(parsed.owner, parsed.repo, options)
  if (!root) return null
  const file = join(root, ...parsed.path.split("/"))
  return existsSync(file) ? file : null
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
