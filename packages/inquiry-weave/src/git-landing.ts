/**
 * Git landing for a Chronicle vessel — fetch, integrate, path-limited add,
 * commit, push — on a working tree other seats are editing at the same time.
 *
 * Rules this module keeps, each paid for in /srv/miadi/episodes:
 *
 *   - `main` only moves forward. `.githooks/reference-transaction` refuses any
 *     non-fast-forward move of `refs/heads/main`, so a rebase (which moves main
 *     sideways) is never attempted. Divergence is integrated with a merge, or
 *     refused; never with a rewind.
 *   - Nothing here runs `stash`, `reset`, `checkout --`, `clean`, or `add .`.
 *     Another seat's dirty files are either untouched or the reason the door
 *     stops; git itself refuses a merge that would overwrite a dirty file,
 *     before touching anything.
 *   - The commit is path-limited twice: `git add -- <paths>` stages only the
 *     vessel files, and `git commit -- <paths>` commits only those, leaving any
 *     path another seat had staged exactly as staged.
 *   - Every step reports what git actually said (`observed`), the way
 *     voice-mcp's closing.ts `observe()` does. A refusal is data, not a throw.
 *
 * Ref: jgwill/Miadi#621, jgwill/Miadi#501.
 */

import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"
import { promisify } from "node:util"

const exec = promisify(execFile)

export const GIT_TIMEOUT_MS = 30_000

export interface GitObservation {
  ok: boolean
  /** stdout, or stderr when stdout is empty, trimmed and capped at 500 chars. */
  out: string
}

/** Run one git command under `gitRoot` and report what it said. Never throws. */
export async function observeGit(
  gitRoot: string,
  args: string[],
  options: { timeoutMs?: number; env?: NodeJS.ProcessEnv } = {},
): Promise<GitObservation> {
  try {
    const { stdout, stderr } = await exec("git", ["-C", gitRoot, ...args], {
      env: { ...(options.env ?? process.env), GIT_TERMINAL_PROMPT: "0" },
      timeout: options.timeoutMs ?? GIT_TIMEOUT_MS,
      maxBuffer: 4 * 1024 * 1024,
    })
    return { ok: true, out: (stdout.trim() || stderr.trim()).slice(0, 500) }
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string }
    return {
      ok: false,
      out: (err.stderr?.trim() || err.stdout?.trim() || err.message || String(error)).slice(0, 500),
    }
  }
}

/** The git root that holds the chronicle — measured, never assumed one level up. */
export async function chronicleGitRoot(chronicleRoot: string): Promise<string> {
  const top = await observeGit(chronicleRoot, ["rev-parse", "--show-toplevel"])
  if (!top.ok || !top.out) {
    throw new Error(`${chronicleRoot} is not inside a git repository: ${top.out}`)
  }
  return top.out
}

export type ChroniclePreflightCode = "chronicle_not_main" | "chronicle_busy"

export interface ChroniclePreflight {
  ok: boolean
  branch: string
  code?: ChroniclePreflightCode
  message?: string
}

/**
 * The tree must be on `main` with no merge or rebase in flight. A tree in the
 * middle of someone else's operation is theirs to finish; the door reports and
 * waits.
 */
export async function preflightChronicle(gitRoot: string): Promise<ChroniclePreflight> {
  const branch = await observeGit(gitRoot, ["rev-parse", "--abbrev-ref", "HEAD"])
  if (!branch.ok) {
    return { ok: false, branch: "", code: "chronicle_busy", message: `git cannot read HEAD: ${branch.out}` }
  }
  if (branch.out !== "main") {
    return {
      ok: false,
      branch: branch.out,
      code: "chronicle_not_main",
      message: `the chronicle checkout is on '${branch.out}', not main — the door only lands on main`,
    }
  }
  const gitDir = await observeGit(gitRoot, ["rev-parse", "--git-dir"])
  const dir = gitDir.ok ? (gitDir.out.startsWith("/") ? gitDir.out : join(gitRoot, gitDir.out)) : join(gitRoot, ".git")
  for (const marker of ["rebase-merge", "rebase-apply", "MERGE_HEAD", "CHERRY_PICK_HEAD"]) {
    if (existsSync(join(/*turbopackIgnore: true*/ dir, marker))) {
      return {
        ok: false,
        branch: branch.out,
        code: "chronicle_busy",
        message: `${marker} is present under ${dir} — another operation is in flight; the door does not resolve it`,
      }
    }
  }
  return { ok: true, branch: branch.out }
}

export type IntegrationState =
  | "up-to-date"
  | "fast-forwarded"
  | "merged"
  | "refused"
  | "fetch-failed"
  | "would-integrate"

export interface IntegrationResult {
  state: IntegrationState
  /** What git said, step by step. */
  observed: string
  /** Commits on origin/main not on main before integration. */
  behind: number
  /** Commits on main not on origin/main before integration. */
  ahead: number
}

async function count(gitRoot: string, range: string): Promise<number> {
  const result = await observeGit(gitRoot, ["rev-list", "--count", range])
  return result.ok && /^\d+$/.test(result.out) ? Number(result.out) : -1
}

/**
 * Fetch origin/main and bring it into main without ever rewinding.
 *
 *   origin/main ⊆ main            → up-to-date
 *   main ⊆ origin/main            → merge --ff-only
 *   diverged                      → merge --no-edit (a merge commit is the
 *                                   price of a tree that forbids rewinds)
 *
 * `dryRun` fetches and measures but moves nothing.
 */
export async function integrateOrigin(
  gitRoot: string,
  options: { dryRun?: boolean; allowMerge?: boolean } = {},
): Promise<IntegrationResult> {
  const fetched = await observeGit(gitRoot, ["fetch", "origin", "main", "--quiet"])
  if (!fetched.ok) {
    return { state: "fetch-failed", observed: `git fetch origin main: ${fetched.out}`, behind: -1, ahead: -1 }
  }
  const behind = await count(gitRoot, "main..origin/main")
  const ahead = await count(gitRoot, "origin/main..main")
  if (behind === 0) {
    return { state: "up-to-date", observed: `main is up to date with origin/main (ahead ${ahead})`, behind, ahead }
  }
  if (options.dryRun) {
    return {
      state: "would-integrate",
      observed: `main is behind origin/main by ${behind} (ahead ${ahead}); would ${ahead === 0 ? "fast-forward" : "merge"}`,
      behind,
      ahead,
    }
  }
  if (ahead === 0) {
    const ff = await observeGit(gitRoot, ["merge", "--ff-only", "origin/main"])
    return ff.ok
      ? { state: "fast-forwarded", observed: `git merge --ff-only origin/main: ${ff.out}`, behind, ahead }
      : { state: "refused", observed: `git merge --ff-only origin/main refused: ${ff.out}`, behind, ahead }
  }
  if (options.allowMerge === false) {
    return {
      state: "refused",
      observed: `main and origin/main have diverged (behind ${behind}, ahead ${ahead}) and merging is disabled`,
      behind,
      ahead,
    }
  }
  const merged = await observeGit(gitRoot, ["merge", "--no-edit", "origin/main"])
  return merged.ok
    ? { state: "merged", observed: `git merge --no-edit origin/main: ${merged.out}`, behind, ahead }
    : { state: "refused", observed: `git merge --no-edit origin/main refused: ${merged.out}`, behind, ahead }
}

/** Directory names origin/main holds under `subdir` — what other hosts have pushed. */
export async function originTreeNames(
  gitRoot: string,
  subdir: string,
): Promise<{ ok: boolean; names: string[]; observed: string }> {
  const result = await observeGit(gitRoot, ["ls-tree", "--name-only", `origin/main:${subdir}`])
  if (!result.ok) return { ok: false, names: [], observed: `git ls-tree origin/main:${subdir}: ${result.out}` }
  return { ok: true, names: result.out.split("\n").filter(Boolean), observed: `origin/main:${subdir} read` }
}

export interface CommitOutcome {
  state: "committed" | "owed" | "would-commit"
  subject: string
  sha?: string
  observed: string
}

export interface PushOutcome {
  state: "pushed" | "rejected" | "owed" | "would-push"
  observed: string
  /** Present when a rejected push led to a second integration attempt. */
  retryIntegration?: IntegrationResult
}

export interface LandPathsInput {
  gitRoot: string
  /** Paths relative to gitRoot. Missing ones are skipped and reported. */
  paths: string[]
  subject: string
  body: string
  dryRun?: boolean
  /** Skip the push (commit only). */
  push?: boolean
}

export interface LandPathsResult {
  integration: IntegrationResult
  staged: string[]
  skipped: string[]
  commit: CommitOutcome
  push: PushOutcome
}

const NOTHING_STAGED = /nothing to commit|no changes added to commit|nothing added to commit/i
const PUSH_REJECTED = /rejected|non-fast-forward|fetch first|failed to push/i

/**
 * Integrate, stage exactly `paths`, commit exactly `paths`, push main.
 *
 * A rejected push is a stop: fetch once more, integrate once more (the merge
 * touches only what the remote added), push once more, then report whatever
 * the last push said. Nothing is undone on the way out.
 */
export async function landPaths(input: LandPathsInput): Promise<LandPathsResult> {
  const { gitRoot } = input
  const dryRun = input.dryRun === true
  const wantPush = input.push !== false

  const integration = await integrateOrigin(gitRoot, { dryRun })

  const staged: string[] = []
  const skipped: string[] = []
  for (const path of input.paths) {
    if (existsSync(join(gitRoot, path))) staged.push(path)
    else skipped.push(path)
  }

  if (dryRun) {
    return {
      integration,
      staged,
      skipped,
      commit: { state: "would-commit", subject: input.subject, observed: `would git add -- ${staged.join(" ")} and commit "${input.subject}"` },
      push: { state: wantPush ? "would-push" : "owed", observed: wantPush ? "would git push origin main" : "push not requested" },
    }
  }

  if (integration.state === "refused" || integration.state === "fetch-failed") {
    // A fetch that failed is not a reason to refuse a commit — the number check
    // already said what it could see. A refused integration is: main cannot be
    // pushed until it is, so the vessel would be committed onto a branch that
    // cannot land. Commit anyway (the files are real and a commit is safer than
    // uncommitted files on a shared tree), and let the push report the truth.
  }

  if (staged.length === 0) {
    return {
      integration,
      staged,
      skipped,
      commit: { state: "owed", subject: input.subject, observed: `none of the named paths exist: ${input.paths.join(" ")}` },
      push: { state: "owed", observed: "nothing to push" },
    }
  }

  const added = await observeGit(gitRoot, ["add", "--", ...staged])
  if (!added.ok) {
    return {
      integration,
      staged,
      skipped,
      commit: { state: "owed", subject: input.subject, observed: `git add -- ${staged.join(" ")}: ${added.out}` },
      push: { state: "owed", observed: "not attempted: nothing was committed" },
    }
  }

  // Nothing to commit for these paths is asked of git, not read from its message:
  // the message lists every other dirty file in the tree first, and observeGit keeps
  // only 500 characters, so on a busy tree "no changes added to commit" was cut off
  // and an already-landed vessel was reported as a refused commit.
  const pending = await observeGit(gitRoot, ["diff", "--cached", "--quiet", "--", ...staged])
  if (pending.ok) {
    const commit: CommitOutcome = {
      state: "owed",
      subject: input.subject,
      observed: `nothing to commit for ${staged.join(" ")} (already committed)`,
    }
    if (!wantPush) return { integration, staged, skipped, commit, push: { state: "owed", observed: "push not requested" } }
    return { integration, staged, skipped, commit, push: await pushMain(gitRoot) }
  }

  const committed = await observeGit(gitRoot, [
    "commit",
    "--quiet",
    "-m",
    input.subject,
    "-m",
    input.body,
    "--",
    ...staged,
  ])
  let commit: CommitOutcome
  if (committed.ok) {
    const sha = await observeGit(gitRoot, ["rev-parse", "--short", "HEAD"])
    commit = {
      state: "committed",
      subject: input.subject,
      sha: sha.ok ? sha.out : undefined,
      observed: `git commit -- ${staged.join(" ")}: ${sha.ok ? sha.out : committed.out || "committed"}`,
    }
  } else if (NOTHING_STAGED.test(committed.out)) {
    commit = { state: "owed", subject: input.subject, observed: `nothing to commit for ${staged.join(" ")} (already committed)` }
  } else {
    return {
      integration,
      staged,
      skipped,
      commit: { state: "owed", subject: input.subject, observed: `git commit refused: ${committed.out}` },
      push: { state: "owed", observed: "not attempted: nothing was committed" },
    }
  }

  if (!wantPush) {
    return { integration, staged, skipped, commit, push: { state: "owed", observed: "push not requested" } }
  }

  const push = await pushMain(gitRoot)
  return { integration, staged, skipped, commit, push }
}

/** Push main; on a rejected push, integrate once and push once more. */
export async function pushMain(gitRoot: string): Promise<PushOutcome> {
  const unpushed = await count(gitRoot, "origin/main..main")
  if (unpushed === 0) return { state: "pushed", observed: "origin/main already holds main (nothing to push)" }

  const first = await observeGit(gitRoot, ["push", "origin", "main"])
  if (first.ok) return { state: "pushed", observed: `git push origin main: ${first.out || "ok"}` }
  if (!PUSH_REJECTED.test(first.out)) {
    return { state: "rejected", observed: `git push origin main: ${first.out}` }
  }

  const retryIntegration = await integrateOrigin(gitRoot)
  if (retryIntegration.state === "refused" || retryIntegration.state === "fetch-failed") {
    return {
      state: "rejected",
      observed: `git push origin main rejected (${first.out}); integration then ${retryIntegration.state}: ${retryIntegration.observed}`,
      retryIntegration,
    }
  }
  const second = await observeGit(gitRoot, ["push", "origin", "main"])
  return second.ok
    ? { state: "pushed", observed: `git push origin main (after ${retryIntegration.state}): ${second.out || "ok"}`, retryIntegration }
    : { state: "rejected", observed: `git push origin main rejected twice: ${second.out}`, retryIntegration }
}

// One door, one landing at a time per git root. Two mints racing inside one
// process would otherwise both allocate the same number between the check and
// the mkdir. Across processes the guard is mkdir's EEXIST and git's index lock.
const locks = new Map<string, Promise<unknown>>()

export async function withChronicleLock<T>(gitRoot: string, fn: () => Promise<T>): Promise<T> {
  const previous = locks.get(gitRoot) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(fn)
  locks.set(gitRoot, next)
  try {
    return await next
  } finally {
    if (locks.get(gitRoot) === next) locks.delete(gitRoot)
  }
}
