/**
 * Where a `rise://` repository is checked out on this host — server-only
 * (reads the filesystem), exported from the package root and never from
 * `./references` (jgwill/Miadi#769, A4; review F1).
 *
 * Order: `MIADI_RISE_WORKSPACES` (JSON, `{ "owner/repo": "/path" }`), then
 * `config/stc-workspaces.json` (its `workspaces[].repository` → `localPath`),
 * then the `/workspace/repos/<owner>/<repo>` convention, then the checkouts
 * this host is known to keep. `KNOWN_HOST_PATHS` is the reverse map, for
 * manifests that cite a host path instead of an address.
 */

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { HostPathRepository } from "@miadi/episodic-memory-schema"
import type { ParsedRiseUri } from "./rise-dsl.js"

/** Host paths older manifests cite, read as the repository they are checkouts of (gaia's layout). */
export const KNOWN_HOST_PATHS: ReadonlyArray<HostPathRepository> = [
  { prefix: "/src/Miadi/", owner: "jgwill", repo: "Miadi" },
  { prefix: "/a/src/Miadi/", owner: "jgwill", repo: "Miadi" },
  { prefix: "/a/src/Miadi-18/", owner: "jgwill", repo: "Miadi" },
  { prefix: "/etc/claude-code/", owner: "jgwill", repo: "etc-claude-code" },
  { prefix: "/srv/miadi/episodes/", owner: "jgwill", repo: "episodes" },
]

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
    const doc = JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, "utf8")) as { workspaces?: Array<{ repository?: unknown; localPath?: unknown }> }
    for (const w of doc.workspaces ?? []) {
      if (w.repository === key && typeof w.localPath === "string") candidates.push(w.localPath)
    }
  } catch {
    // no map on this host
  }
  candidates.push(join(/*turbopackIgnore: true*/ options.reposRoot ?? "/workspace/repos", owner, repo))
  const known = options.known ?? KNOWN_RISE_WORKSPACES
  if (known[key]) candidates.push(known[key]!)
  for (const candidate of candidates) if (existsSync(candidate)) return candidate
  return null
}

/** The file a spec address names on this host, or null when the repository is not checked out here. */
export function riseLocalPath(parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path">, options: RiseWorkspaceOptions = {}): string | null {
  const root = riseWorkspacePath(parsed.owner, parsed.repo, options)
  if (!root) return null
  const file = join(/*turbopackIgnore: true*/ root, ...parsed.path.split("/"))
  return existsSync(file) ? file : null
}

