/**
 * What the chronicle checkout holds that is not committed yet, and since when, with the door or the
 * session that wrote it (jgwill/Miadi#1229). A reading: it commits nothing, takes no lock and stages
 * nothing. A file no door claims is listed as such, and stays for the person or the session who wrote it.
 */

import { execFile } from "node:child_process"
import { lstat, readFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { promisify } from "node:util"
import { checkoutGitDir, chronicleGitRoot, observeGit } from "./git-landing.js"
import { landingNow, listOwed, type LockHolder, type OwedLanding } from "./landing-ledger.js"

const run = promisify(execFile)

export type UncommittedState = "new" | "changed" | "deleted" | "conflict"

export interface UncommittedFile {
  /** From the checkout's root. */
  path: string
  /** The episode's folder name, when it is an episode's file. */
  episode?: string
  number?: number
  state: UncommittedState
  /** Someone staged it, and has not committed it. */
  staged: boolean
  /** When the file was last written. Absent for a deleted one. */
  since?: string
  bytes?: number
  /** The host account that owns the file: the only trace of its writer when no door claims it. */
  account?: string
  /** The door or session that wrote it. Absent: nobody claims it, and no landing will take it. */
  door?: string
  by?: string
  /** What the last landing said, and how many were tried. */
  owed?: { id: string; at: string; tries: number; observed?: string }
}

export interface UncommittedReport {
  at: string
  gitRoot: string
  /** The oldest first. */
  files: UncommittedFile[]
  /** Commits of this checkout that the origin does not hold. Null when git does not say. */
  unpushed: number | null
  /** Landings whose files are committed and whose push is still owed. */
  toPush: { door: string; by?: string; at: string; paths: string[]; observed?: string }[]
  /** Folders this account may not read: what they hold is not in the list. */
  unread: string[]
  /** The landing that runs now. */
  landing: LockHolder | null
}

/** The host's accounts by id. An account this file does not name keeps its number. */
async function accounts(): Promise<Map<number, string>> {
  const lines = (await readFile("/etc/passwd", "utf8").catch(() => "")).split("\n").map((line) => line.split(":"))
  return new Map(lines.filter((parts) => parts.length > 2).map(([name, , uid]) => [Number(uid), name]))
}

const CONFLICT = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"])

/** `git status --porcelain=v1 -z`: `XY path`, and a rename's older name as the next field. */
function parseStatus(raw: string): { path: string; state: UncommittedState; staged: boolean }[] {
  const fields = raw.split("\0")
  const out: { path: string; state: UncommittedState; staged: boolean }[] = []
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i]
    if (field.length < 4) continue
    const code = field.slice(0, 2)
    if (code[0] === "R" || code[0] === "C") i += 1
    const state = CONFLICT.has(code) ? "conflict" : code === "??" || code[0] === "A" ? "new" : code.includes("D") ? "deleted" : "changed"
    out.push({ path: field.slice(3), state, staged: code !== "??" && code[0] !== " " })
  }
  return out
}

export async function listUncommitted(chronicleRoot: string): Promise<UncommittedReport> {
  const gitRoot = await chronicleGitRoot(chronicleRoot)
  const shelf = relative(gitRoot, chronicleRoot)
  const { stdout, stderr } = await run("git", ["-C", gitRoot, "--no-optional-locks", "status", "--porcelain=v1", "-z", "-uall"], {
    timeout: 60_000,
    maxBuffer: 64 * 1024 * 1024,
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
  })
  const unread = [...stderr.matchAll(/could not open directory '([^']+)'/g)].map((m) => m[1].replace(/\/$/, ""))
  const gitDir = await checkoutGitDir(gitRoot)
  const owed = gitDir ? await listOwed(gitDir) : []
  const claims = new Map<string, OwedLanding>()
  for (const record of owed) for (const path of record.paths) claims.set(path, record)

  const names = await accounts()
  const files: UncommittedFile[] = []
  for (const entry of parseStatus(stdout)) {
    const inShelf = shelf ? entry.path.startsWith(`${shelf}/`) : true
    const folder = inShelf ? entry.path.slice(shelf ? shelf.length + 1 : 0).split("/") : []
    const number = folder.length > 1 ? /-episode-0*(\d+)/.exec(folder[0])?.[1] : undefined
    const stat = entry.state === "deleted" ? null : await lstat(join(gitRoot, entry.path)).catch(() => null)
    const claim = claims.get(entry.path)
    files.push({
      ...entry,
      ...(number ? { episode: folder[0], number: Number(number) } : {}),
      ...(stat ? { since: stat.mtime.toISOString(), bytes: stat.size, account: names.get(stat.uid) ?? String(stat.uid) } : {}),
      ...(claim
        ? {
            door: claim.door,
            ...(claim.by ? { by: claim.by } : {}),
            owed: { id: claim.id, at: claim.at, tries: claim.tries, ...(claim.last ? { observed: claim.last.observed } : {}) },
          }
        : {}),
    })
  }
  files.sort((a, b) => (a.since ?? "").localeCompare(b.since ?? "") || a.path.localeCompare(b.path))

  const open = new Set(files.map((file) => file.path))
  const ahead = await observeGit(gitRoot, ["rev-list", "--count", "origin/main..HEAD"])
  return {
    at: new Date().toISOString(),
    gitRoot,
    files,
    unpushed: ahead.ok && /^\d+$/.test(ahead.out) ? Number(ahead.out) : null,
    toPush: owed
      .filter((record) => !record.paths.some((path) => open.has(path)))
      .map((record) => ({ door: record.door, ...(record.by ? { by: record.by } : {}), at: record.at, paths: record.paths, ...(record.last ? { observed: record.last.observed } : {}) })),
    unread,
    landing: gitDir ? await landingNow(gitDir) : null,
  }
}
