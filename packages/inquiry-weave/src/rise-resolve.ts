/**
 * Where a `rise://` address opens now (jgwill/Miadi#888).
 *
 * An address names a specification, not a branch, and a specification moves
 * through time: it is written on a pull request's branch (often in a fork),
 * it is merged into the default branch, and its branch may then be deleted.
 * The address has to keep opening it through all of that. So, in order:
 *
 *   1. `@commit` in the address    → that commit, as written (no lookup).
 *   2. the default branch          → when the path exists there; after a merge
 *                                    every address lands here.
 *   3. an open pull request        → the branch that carries the path, in the
 *                                    fork when the branch lives in one.
 *   4. a commit an episode recorded → the commit a chronicle episode stood on
 *                                    when it held the spec (`rispecs:`), which
 *                                    outlives a deleted branch.
 *   5. nothing                     → `url: null`, with what was looked at.
 *
 * A lookup that cannot reach GitHub is not a verdict: it opens the recorded
 * commit when there is one, else the default branch, marked `unverified`.
 * Grounding: foundations/resource-addressing-and-terminal-hypermedia/
 * (persistent identification, reference rot).
 */

import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import { readEpisodeRispecs } from "@miadi/episodic-memory-schema"
import { canonicalRiseRef, RISE_REPOS_WITHOUT_GITHUB, riseGithubUrl, type ParsedRiseUri } from "./rise-dsl.js"

export type RiseResolution = "pinned" | "default-branch" | "pull-request" | "recorded-commit" | "unverified" | "unresolved"

export interface RiseLocation {
  via: RiseResolution
  /** The page to open; null when nothing carries the path. */
  url: string | null
  /** The repository the page is in: a fork when a pull request's branch lives there. */
  repository?: string
  /** The branch or commit opened. */
  ref?: string
  pull?: { number: number; url: string; title?: string }
  /** The episode whose recorded commit was opened. */
  episode?: string
  /** What was looked at, in order: the readable answer when nothing is found. */
  checked: string[]
}

export interface RecordedRiseCommit {
  commit: string
  /** The episode folder that recorded it. */
  episode: string
}

export interface ResolveRiseOptions {
  fetchImpl?: typeof fetch
  /** A GitHub token: private repositories, and a rate limit that holds. */
  token?: string
  /** Commits chronicle episodes recorded for this address (`recordedRiseCommits`). */
  recorded?: RecordedRiseCommit[]
  /** Open pull requests looked at, newest first. Default 50. */
  pullLimit?: number
  apiBase?: string
  /** Per request. Default 4000 ms. */
  timeoutMs?: number
}

type Kind = "file" | "dir"

class Unreachable extends Error {}

function pathSegments(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/")
}

/** The GitHub page of a path at a ref: `tree` for a folder, `blob` for a file. */
export function riseGithubPageUrl(repository: string, ref: string, path: string, kind: Kind, fragment?: string): string {
  return `https://github.com/${repository}/${kind === "dir" ? "tree" : "blob"}/${pathSegments(ref)}/${pathSegments(path)}${fragment ? `#${encodeURI(fragment)}` : ""}`
}

export async function resolveRiseLocation(parsed: ParsedRiseUri, options: ResolveRiseOptions = {}): Promise<RiseLocation> {
  const base = `${parsed.owner}/${parsed.repo}`
  const checked: string[] = []
  if (parsed.commit) {
    return { via: "pinned", url: riseGithubUrl(parsed), repository: base, ref: parsed.commit, checked: [`the address pins ${parsed.commit}`] }
  }
  if (RISE_REPOS_WITHOUT_GITHUB.has(base)) {
    return { via: "unresolved", url: null, checked: [`${base} has no GitHub page`] }
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const api = (options.apiBase ?? "https://api.github.com").replace(/\/$/, "")
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" }
  if (options.token) headers.authorization = `Bearer ${options.token}`
  const recorded = options.recorded ?? []

  const get = async (route: string): Promise<{ status: number; body: unknown }> => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 4000)
    try {
      const response = await fetchImpl(`${api}${route}`, { headers, signal: controller.signal })
      const body = response.status === 204 ? null : await response.json().catch(() => null)
      return { status: response.status, body }
    } catch (error) {
      throw new Unreachable(error instanceof Error ? error.message : String(error))
    } finally {
      clearTimeout(timer)
    }
  }
  /** The kind of the path at a ref, or null when it is not there. Anything but 200 or 404 is unreachable. */
  const kindAt = async (repository: string, ref: string): Promise<Kind | null> => {
    const { status, body } = await get(`/repos/${repository}/contents/${pathSegments(parsed.path)}?ref=${encodeURIComponent(ref)}`)
    if (status === 404 || status === 422) return null
    if (status !== 200) throw new Unreachable(`GitHub answered ${status} for ${repository}@${ref}`)
    return Array.isArray(body) ? "dir" : "file"
  }

  try {
    const repo = await get(`/repos/${base}`)
    if (repo.status === 404) return { via: "unresolved", url: null, checked: [`${base} is not a repository GitHub shows`] }
    if (repo.status !== 200) throw new Unreachable(`GitHub answered ${repo.status} for ${base}`)
    const branch = String((repo.body as { default_branch?: unknown })?.default_branch || "main")

    checked.push(`${base}@${branch} (default branch)`)
    const onDefault = await kindAt(base, branch)
    if (onDefault) {
      return { via: "default-branch", url: riseGithubPageUrl(base, branch, parsed.path, onDefault, parsed.fragment), repository: base, ref: branch, checked }
    }

    const limit = Math.max(1, Math.min(options.pullLimit ?? 50, 100))
    const pulls = await get(`/repos/${base}/pulls?state=open&sort=updated&direction=desc&per_page=${limit}`)
    if (pulls.status !== 200) throw new Unreachable(`GitHub answered ${pulls.status} for the pull requests of ${base}`)
    for (const pull of (Array.isArray(pulls.body) ? pulls.body : []) as Array<Record<string, any>>) {
      const head = pull.head ?? {}
      const repository = typeof head.repo?.full_name === "string" ? head.repo.full_name : null
      const ref = typeof head.ref === "string" ? head.ref : null
      if (!repository || !ref) continue
      checked.push(`${repository}@${ref} (${base}#${pull.number})`)
      const kind = await kindAt(repository, ref)
      if (kind) {
        return {
          via: "pull-request",
          url: riseGithubPageUrl(repository, ref, parsed.path, kind, parsed.fragment),
          repository,
          ref,
          pull: { number: Number(pull.number), url: String(pull.html_url ?? `https://github.com/${base}/pull/${pull.number}`), ...(pull.title ? { title: String(pull.title) } : {}) },
          checked,
        }
      }
    }

    for (const entry of recorded) {
      checked.push(`${base}@${entry.commit} (recorded by ${entry.episode})`)
      const kind = await kindAt(base, entry.commit)
      if (kind) {
        return { via: "recorded-commit", url: riseGithubPageUrl(base, entry.commit, parsed.path, kind, parsed.fragment), repository: base, ref: entry.commit, episode: entry.episode, checked }
      }
    }
    return { via: "unresolved", url: null, checked }
  } catch (error) {
    if (!(error instanceof Unreachable)) throw error
    checked.push(`GitHub not reached: ${error.message}`)
    const first = recorded[0]
    if (first) {
      return { via: "unverified", url: riseGithubUrl({ ...parsed, commit: first.commit }), repository: base, ref: first.commit, episode: first.episode, checked }
    }
    return { via: "unverified", url: riseGithubUrl(parsed), repository: base, checked }
  }
}

/**
 * The commits chronicle episodes recorded for an address in their `rispecs:`,
 * newest episode first, one per commit. Episodes that cannot be read are skipped.
 */
export async function recordedRiseCommits(chronicleRoot: string, parsed: Pick<ParsedRiseUri, "owner" | "repo" | "path">): Promise<RecordedRiseCommit[]> {
  const ref = canonicalRiseRef(parsed.owner, parsed.repo, parsed.path)
  let folders: string[]
  try {
    folders = (await readdir(chronicleRoot, { withFileTypes: true })).filter((d) => d.isDirectory() && /-episode-\d+/.test(d.name)).map((d) => d.name)
  } catch {
    return []
  }
  folders.sort().reverse()
  const out: RecordedRiseCommit[] = []
  const seen = new Set<string>()
  for (const episode of folders) {
    let manifest: unknown
    try {
      manifest = parse(await readFile(join(chronicleRoot, episode, "episode.yaml"), "utf8"))
    } catch {
      continue
    }
    for (const entry of readEpisodeRispecs(manifest)) {
      if (entry.ref !== ref || !entry.commit || seen.has(entry.commit)) continue
      seen.add(entry.commit)
      out.push({ commit: entry.commit, episode })
    }
  }
  return out
}
