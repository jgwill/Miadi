/**
 * Git worktrees of a checkout, for the PDE filesystem store.
 *
 * A decomposition made in a linked worktree of a configured workspace lives in
 * that worktree's own `.pde/`, which no `localPath` names. This module asks git
 * which worktrees a checkout has, so `fs-store.ts` can read their `.pde/` too.
 *
 * It imports node built-ins only. Phase 2 of
 * rispecs/pde/05-pde-lineages-and-phases.rispec.md moves the service layer into
 * `@miadi/pde-core/fs`, and this file can move with it unchanged.
 *
 * Ref: jgwill/Miadi#1150
 */

import fs from "fs"
import path from "path"
import { execFileSync } from "child_process"

/** One entry of `git worktree list --porcelain`. */
export interface GitWorktree {
  path: string // the worktree's path, as git reports it
  head: string | null // commit, null for a bare entry
  branch: string | null // short branch name ("feat/x"), null when detached or bare
  detached: boolean
  bare: boolean
  prunable: boolean // git reports that its directory is gone
}

/** The `.pde` of one linked worktree. The folder is not checked for existence. */
export interface WorktreePdeRoot {
  root: string
  worktree: string // the worktree's path
  branch: string | null
  head: string | null
}

const LIST_TTL_MS = 60_000
const GIT_TIMEOUT_MS = 2_000

const listCache = new Map<string, { at: number; list: GitWorktree[] }>()
const warned = new Set<string>()

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory()
  } catch {
    return false
  }
}

function realpathSafe(p: string): string {
  try {
    return fs.realpathSync(p)
  } catch {
    return path.resolve(p)
  }
}

/** Parse the output of `git worktree list --porcelain`: one block of lines per worktree. */
export function parseWorktreeList(porcelain: string): GitWorktree[] {
  const out: GitWorktree[] = []
  let current: GitWorktree | null = null
  for (const line of porcelain.split("\n")) {
    if (line.startsWith("worktree ")) {
      current = { path: line.slice("worktree ".length), head: null, branch: null, detached: false, bare: false, prunable: false }
      out.push(current)
    } else if (!current) {
      continue
    } else if (line.startsWith("HEAD ")) {
      current.head = line.slice("HEAD ".length).trim() || null
    } else if (line.startsWith("branch ")) {
      current.branch = line.slice("branch ".length).trim().replace(/^refs\/heads\//, "") || null
    } else if (line === "detached") {
      current.detached = true
    } else if (line === "bare") {
      current.bare = true
    } else if (line === "prunable" || line.startsWith("prunable ")) {
      current.prunable = true
    }
  }
  return out
}

/**
 * The worktrees of the repository that holds `dir`, the main one included.
 * Empty when `dir` is not in a git checkout, when git refuses it, or when git
 * does not answer in time. The answer is kept for a minute: one call starts git.
 */
export function listGitWorktrees(dir: string): GitWorktree[] {
  const key = path.resolve(dir)
  const now = Date.now()
  const hit = listCache.get(key)
  if (hit && now - hit.at < LIST_TTL_MS) return hit.list

  let list: GitWorktree[] = []
  if (isDir(key)) {
    try {
      const porcelain = execFileSync("git", ["-C", key, "worktree", "list", "--porcelain"], {
        encoding: "utf-8",
        timeout: GIT_TIMEOUT_MS,
        stdio: ["ignore", "pipe", "ignore"],
      })
      list = parseWorktreeList(porcelain)
    } catch (e) {
      // A folder with no `.git` is simply not a checkout. One that has it and still
      // fails (another owner, a timeout) is worth one line, once.
      if (fs.existsSync(path.join(key, ".git")) && !warned.has(key)) {
        warned.add(key)
        console.warn(`[pde/worktrees] git worktree list failed in ${key}: ${String((e as Error)?.message ?? e).split("\n")[0]}`)
      }
    }
  }
  listCache.set(key, { at: now, list })
  return list
}

/** Forget every kept answer, so the next call asks git again. */
export function clearWorktreeCache(): void {
  listCache.clear()
}

/**
 * The `.pde` of every other worktree of the repository that holds `localPath`.
 *
 * `localPath` may be a sub-folder of its checkout (a workspace configured at
 * `<repo>/some/folder`): each root is then `<worktree>/some/folder/.pde`.
 * The worktree that holds `localPath` itself is left out, and so are bare and
 * prunable entries.
 */
export function worktreePdeRoots(localPath: string): WorktreePdeRoot[] {
  const entries = listGitWorktrees(localPath)
    .filter((w) => !w.bare)
    .map((wt) => ({ wt, real: realpathSafe(wt.path) }))
  if (entries.length < 2) return []

  const here = realpathSafe(localPath)
  let home: { wt: GitWorktree; real: string } | null = null
  for (const entry of entries) {
    const holds = here === entry.real || here.startsWith(entry.real + path.sep)
    if (holds && (!home || entry.real.length > home.real.length)) home = entry
  }
  if (!home) return []

  const sub = path.relative(home.real, here)
  const homeReal = home.real
  return entries
    .filter((entry) => entry.real !== homeReal && !entry.wt.prunable)
    .map((entry) => ({
      root: path.join(entry.wt.path, sub, ".pde"),
      worktree: entry.wt.path,
      branch: entry.wt.branch,
      head: entry.wt.head,
    }))
}
