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
 *   - One landing at a time per checkout, whatever the process or the account, and
 *     what a landing could not finish is kept as owed (landing-ledger.ts): the next
 *     landing, by any door, commits those same files first.
 *   - A merge that conflicts is taken back, so the shared checkout is never left
 *     with another host's conflict markers in it.
 *   - Raw recordings and what `.gitignore` names are never landed: `keptOut` says so.
 *   - What is landed is opened to its folder's group first (shared-files.ts).
 *
 * Ref: jgwill/Miadi#621, jgwill/Miadi#501, jgwill/Miadi#1229.
 */

import { execFile } from "node:child_process"
import { existsSync, statSync } from "node:fs"
import { extname, isAbsolute, join, relative } from "node:path"
import { promisify } from "node:util"
import {
  isCheckoutPath,
  keepOwed,
  listOwed,
  noteOwed,
  settleOwed,
  takeLandingLock,
  type OwedLanding,
} from "./landing-ledger.js"
import { openToGroupWithin } from "./shared-files.js"

const exec = promisify(execFile)

export const GIT_TIMEOUT_MS = 30_000

export interface GitObservation {
  ok: boolean
  /** stdout, or stderr when stdout is empty, trimmed and capped at 500 chars (`maxOut` asks for more). */
  out: string
}

/** Run one git command under `gitRoot` and report what it said. Never throws. */
export async function observeGit(
  gitRoot: string,
  args: string[],
  options: { timeoutMs?: number; env?: NodeJS.ProcessEnv; maxOut?: number } = {},
): Promise<GitObservation> {
  const maxOut = options.maxOut ?? 500
  try {
    const { stdout, stderr } = await exec("git", ["-C", gitRoot, ...args], {
      env: { ...(options.env ?? process.env), GIT_TERMINAL_PROMPT: "0" },
      timeout: options.timeoutMs ?? GIT_TIMEOUT_MS,
      maxBuffer: 4 * 1024 * 1024,
    })
    return { ok: true, out: (stdout.trim() || stderr.trim()).slice(0, maxOut) }
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string; message?: string }
    return {
      ok: false,
      out: (err.stderr?.trim() || err.stdout?.trim() || err.message || String(error)).slice(0, maxOut),
    }
  }
}

/** Named files are files: a `*` or a `[` in an episode's file name never selects another one. */
const literalPaths = (): NodeJS.ProcessEnv => ({ ...process.env, GIT_LITERAL_PATHSPECS: "1" })

const GIT_LOCKED = /\.lock'?: File exists|cannot lock ref|Unable to create '[^']+\.lock'/i
const GIT_LOCKED_WAIT_MS = 10_000

/** A git command that writes. A seat's own `git` can hold the index for a moment: it is asked again until it is free. */
async function writeGit(gitRoot: string, args: string[]): Promise<GitObservation> {
  const until = Date.now() + GIT_LOCKED_WAIT_MS
  for (;;) {
    const result = await observeGit(gitRoot, args, { env: literalPaths() })
    if (result.ok || !GIT_LOCKED.test(result.out) || Date.now() >= until) return result
    await new Promise((resolve) => setTimeout(resolve, 200 + Math.floor(Math.random() * 200)))
  }
}

const gitDirs = new Map<string, string>()

/** The checkout's own git folder, where its landings keep their lock and what is owed. Null when there is none. */
export async function checkoutGitDir(gitRoot: string): Promise<string | null> {
  const known = gitDirs.get(gitRoot)
  if (known) return known
  const dir = await observeGit(gitRoot, ["rev-parse", "--absolute-git-dir"])
  if (!dir.ok || !dir.out) return null
  gitDirs.set(gitRoot, dir.out)
  return dir.out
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
  const mergeHead = join((await checkoutGitDir(gitRoot)) ?? join(gitRoot, ".git"), "MERGE_HEAD")
  if (existsSync(mergeHead)) {
    return { state: "refused", observed: "a merge is already in flight in this checkout; it is left to whoever started it", behind, ahead }
  }
  const merged = await observeGit(gitRoot, ["merge", "--no-edit", "origin/main"])
  if (merged.ok) return { state: "merged", observed: `git merge --no-edit origin/main: ${merged.out}`, behind, ahead }
  // This merge started here and conflicts: it is taken back, so nobody works among its markers.
  let taken = ""
  if (existsSync(mergeHead)) {
    const abort = await observeGit(gitRoot, ["merge", "--abort"])
    taken = abort.ok ? "; the merge was taken back" : `; git merge --abort: ${abort.out}`
  }
  return { state: "refused", observed: `git merge --no-edit origin/main refused: ${merged.out}${taken}`, behind, ahead }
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
  /** The door that wrote the files and who it wrote them for, kept with what is owed. */
  door?: string
  by?: string
  /** What the door already wrote down as owed, settled by this landing. */
  owed?: OwedLanding
}

export interface LandPathsResult {
  integration: IntegrationResult
  staged: string[]
  skipped: string[]
  /** Paths never landed: a raw recording, or what `.gitignore` names. */
  keptOut?: string[]
  commit: CommitOutcome
  push: PushOutcome
  /** What earlier landings owed and this one finished. */
  finished?: { door: string; paths: string[]; at: string }[]
}

const RAW_RECORDING = new Set([
  ".m4a", ".mp4", ".mov", ".wav", ".aac", ".flac", ".webm", ".ogg", ".oga", ".opus", ".amr", ".caf", ".aif", ".aiff", ".3gp", ".mkv", ".avi",
])

/**
 * A recording as a device made it. It travels by custody, never in history (the chronicle's
 * `.gitignore`, Episode 335). An `.mp3` is a rendered voice, except among captures. What a person put in
 * a `keep/` folder was promoted on purpose.
 */
export function isRawRecording(path: string): boolean {
  const parts = path.split("/")
  if (parts.includes("keep")) return false
  const extension = extname(path).toLowerCase()
  return RAW_RECORDING.has(extension) || (extension === ".mp3" && parts.includes("captures"))
}

const NOTHING_STAGED = /nothing to commit|no changes added to commit|nothing added to commit/i
const PUSH_REJECTED = /rejected|non-fast-forward|fetch first|failed to push/i

/** Stage exactly `paths` and commit exactly `paths`. Another seat's staged files stay as staged. */
async function commitPaths(gitRoot: string, paths: string[], subject: string, body: string): Promise<CommitOutcome & { done: boolean }> {
  for (const path of paths) await openToGroupWithin(gitRoot, path)
  const added = await writeGit(gitRoot, ["add", "--", ...paths])
  if (!added.ok) return { done: false, state: "owed", subject, observed: `git add -- ${paths.join(" ")}: ${added.out}` }

  // Nothing to commit for these paths is asked of git, not read from its message:
  // the message lists every other dirty file in the tree first, and observeGit keeps
  // only 500 characters, so on a busy tree "no changes added to commit" was cut off
  // and an already-landed vessel was reported as a refused commit.
  const nothing: CommitOutcome & { done: boolean } = { done: true, state: "owed", subject, observed: `nothing to commit for ${paths.join(" ")} (already committed)` }
  const pending = await observeGit(gitRoot, ["diff", "--cached", "--quiet", "--", ...paths], { env: literalPaths() })
  if (pending.ok) return nothing

  const committed = await writeGit(gitRoot, ["commit", "--quiet", "-m", subject, "-m", body, "--", ...paths])
  if (committed.ok) {
    const sha = await observeGit(gitRoot, ["rev-parse", "--short", "HEAD"])
    return {
      done: true,
      state: "committed",
      subject,
      sha: sha.ok ? sha.out : undefined,
      observed: `git commit -- ${paths.join(" ")}: ${sha.ok ? sha.out : committed.out || "committed"}`,
    }
  }
  return NOTHING_STAGED.test(committed.out) ? nothing : { done: false, state: "owed", subject, observed: `git commit refused: ${committed.out}` }
}

/** The named paths as they can be landed: there, not there, or never to be landed. */
async function sortPaths(gitRoot: string, paths: string[]): Promise<{ staged: string[]; skipped: string[]; keptOut: string[] }> {
  const skipped = paths.filter((path) => !existsSync(join(gitRoot, path)))
  const there = paths.filter((path) => !skipped.includes(path))
  const keptOut = there.filter(isRawRecording)
  const candidates = there.filter((path) => !keptOut.includes(path))
  if (candidates.length) {
    // One ignored name makes `git add` refuse every other one, so it is left out before. A tracked file is not ignored.
    const ignored = await observeGit(gitRoot, ["-c", "core.quotePath=false", "check-ignore", "--", ...candidates], { maxOut: Infinity })
    if (ignored.ok) keptOut.push(...candidates.filter((path) => ignored.out.split("\n").includes(path)))
  }
  return { staged: candidates.filter((path) => !keptOut.includes(path)), skipped, keptOut }
}

/** Commit what earlier landings could not, the oldest first. Each keeps its own subject. The push is the caller's. */
async function commitOwed(gitRoot: string, gitDir: string, except?: string): Promise<{ done: OwedLanding[]; left: { record: OwedLanding; observed: string }[] }> {
  const done: OwedLanding[] = []
  const left: { record: OwedLanding; observed: string }[] = []
  for (const record of await listOwed(gitDir)) {
    if (record.id === except) continue
    const { staged } = await sortPaths(gitRoot, record.paths)
    // Its files are gone, or were never to be landed: there is nothing left to owe.
    if (!staged.length) {
      await settleOwed(gitDir, record)
      continue
    }
    const commit = await commitPaths(gitRoot, staged, record.subject, record.body)
    if (commit.done) done.push(record)
    else left.push({ record, observed: commit.observed })
  }
  return { done, left }
}

/**
 * Integrate, commit what earlier landings owe, then stage and commit exactly `paths`, and push main.
 *
 * The files are written down as owed before anything is tried, and the record goes once they are
 * committed and pushed. A rejected push is a stop: fetch once more, integrate once more (the merge
 * touches only what the remote added), push once more, then report whatever the last push said.
 * Nothing is undone on the way out.
 */
export async function landPaths(input: LandPathsInput): Promise<LandPathsResult> {
  const { gitRoot } = input
  const dryRun = input.dryRun === true
  const wantPush = input.push !== false

  if (dryRun) {
    const integration = await integrateOrigin(gitRoot, { dryRun })
    const { staged, skipped, keptOut } = await sortPaths(gitRoot, input.paths)
    return {
      integration,
      staged,
      skipped,
      ...(keptOut.length ? { keptOut } : {}),
      commit: { state: "would-commit", subject: input.subject, observed: `would git add -- ${staged.join(" ")} and commit "${input.subject}"` },
      push: { state: wantPush ? "would-push" : "owed", observed: wantPush ? "would git push origin main" : "push not requested" },
    }
  }

  const gitDir = await checkoutGitDir(gitRoot)
  // A git folder that refuses the record costs the second try, never the landing.
  const mine = input.owed ?? (gitDir && input.paths.length ? await keepOwed(gitDir, {
    door: input.door ?? "a chronicle door",
    ...(input.by ? { by: input.by } : {}),
    paths: input.paths.filter(isCheckoutPath),
    subject: input.subject,
    body: input.body,
    ...(wantPush ? {} : { push: false }),
  }).catch(() => null) : null)
  const settle = async (landed: boolean, observed: string) => {
    if (!gitDir || !mine) return
    if (landed) await settleOwed(gitDir, mine)
    else await noteOwed(gitDir, mine, observed).catch(() => undefined)
  }

  const integration = await integrateOrigin(gitRoot)
  // A fetch that failed, or a merge that was refused, is not a reason to leave files uncommitted: a commit is
  // safer than an uncommitted file on a shared tree. The push reports the truth, and the rest stays owed.
  const { staged, skipped, keptOut } = await sortPaths(gitRoot, input.paths)
  const answer = { integration, staged, skipped, ...(keptOut.length ? { keptOut } : {}) }

  const earlier = gitDir ? await commitOwed(gitRoot, gitDir, mine?.id) : { done: [], left: [] }

  let commit: CommitOutcome & { done: boolean }
  if (staged.length) commit = await commitPaths(gitRoot, staged, input.subject, input.body)
  else {
    const why = keptOut.length ? `nothing of it is ever landed: ${keptOut.join(" ")}` : `none of the named paths exist: ${input.paths.join(" ")}`
    commit = { done: true, state: "owed", subject: input.subject, observed: why }
  }
  const { done, ...said } = commit

  let push: PushOutcome
  if (!done && !earlier.done.length) push = { state: "owed", observed: "not attempted: nothing was committed" }
  else if (!staged.length && !earlier.done.length) push = { state: "owed", observed: "nothing to push" }
  else if (!wantPush) push = { state: "owed", observed: "push not requested" }
  else push = await pushMain(gitRoot)

  const pushed = push.state === "pushed"
  await settle(!staged.length || (done && (pushed || !wantPush)), `${said.observed}; ${push.observed}`)
  if (gitDir) {
    for (const record of earlier.done) {
      if (pushed || record.push === false) await settleOwed(gitDir, record)
      else await noteOwed(gitDir, record, `committed; ${push.observed}`).catch(() => undefined)
    }
    for (const { record, observed } of earlier.left) await noteOwed(gitDir, record, observed).catch(() => undefined)
  }
  // The push above may have been for earlier files only: this landing's own answer stays its own.
  if (!done && pushed) push = { state: "owed", observed: "not attempted: nothing was committed" }
  return {
    ...answer,
    commit: said,
    push,
    ...(pushed && earlier.done.length ? { finished: earlier.done.map((record) => ({ door: record.door, paths: record.paths, at: record.at })) } : {}),
  }
}

/** Push main; on a rejected push, integrate once and push once more. */
export async function pushMain(gitRoot: string): Promise<PushOutcome> {
  const unpushed = await count(gitRoot, "origin/main..main")
  if (unpushed === 0) return { state: "pushed", observed: "origin/main already holds main (nothing to push)" }

  const first = await writeGit(gitRoot, ["push", "origin", "main"])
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
  const second = await writeGit(gitRoot, ["push", "origin", "main"])
  return second.ok
    ? { state: "pushed", observed: `git push origin main (after ${retryIntegration.state}): ${second.out || "ok"}`, retryIntegration }
    : { state: "rejected", observed: `git push origin main rejected twice: ${second.out}`, retryIntegration }
}

// One landing at a time per git root. Within this process the queue below keeps the order they
// came in (two mints would otherwise allocate the same number between the check and the mkdir);
// between processes the lock in the checkout's git folder does (jgwill/Miadi#1229).
const locks = new Map<string, Promise<unknown>>()

export async function withChronicleLock<T>(gitRoot: string, fn: () => Promise<T>, options: { waitMs?: number } = {}): Promise<T> {
  const previous = locks.get(gitRoot) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(async () => {
    const gitDir = await checkoutGitDir(gitRoot)
    if (!gitDir) return fn()
    const release = await takeLandingLock(gitDir, options)
    try {
      return await fn()
    } finally {
      await release().catch(() => undefined)
    }
  })
  locks.set(gitRoot, next)
  try {
    return await next
  } finally {
    if (locks.get(gitRoot) === next) locks.delete(gitRoot)
  }
}

// ── A door that wrote files ─────────────────────────────────────────────────

export interface LandWrittenInput {
  chronicleRoot: string
  /** The files the door wrote, by name: absolute, or from the checkout's root. Never a folder. */
  files: string[]
  /** The door, as a person recognizes it: "POST /api/chronicle/attention", "phone service". */
  door: string
  by?: string
  subject: string
  body: string
  /** How long the door waits for the answer, in ms. The landing goes on after it. Absent: until it is finished. */
  answerWithinMs?: number
}

export type WrittenLanding =
  | { state: "landed"; sha?: string; keptOut?: string[] }
  /** Kept in the checkout and written down: the next landing takes it. `observed` says why. */
  | { state: "owed"; observed: string; keptOut?: string[] }
  /** Still going on when the door had to answer. Written down as owed until it is finished. */
  | { state: "landing"; observed: string }

/**
 * Land what a door has just written: exactly those files, committed and pushed on main. Never throws: the files
 * are on disk whatever happens, and a landing that cannot be made now is kept as owed for the next one.
 */
export async function landWritten(input: LandWrittenInput): Promise<WrittenLanding> {
  try {
    const gitRoot = await chronicleGitRoot(input.chronicleRoot)
    const paths = [...new Set(input.files.map((file) => (isAbsolute(file) ? relative(gitRoot, file) : file)))]
    const wrong = paths.find((path) => !isCheckoutPath(path) || isFolder(join(gitRoot, path)))
    if (wrong !== undefined) return { state: "owed", observed: `${wrong || "."} is not one file of this checkout: nothing was landed` }
    if (!paths.length) return { state: "owed", observed: "no file was named" }

    const gitDir = await checkoutGitDir(gitRoot)
    const what = { door: input.door, ...(input.by ? { by: input.by } : {}), paths, subject: input.subject, body: input.body }
    // Written down first: whatever happens after this line, the next landing knows these files.
    const owed = gitDir ? await keepOwed(gitDir, what).catch(() => undefined) : undefined
    const later = async (observed: string): Promise<WrittenLanding> => {
      if (gitDir && owed) await noteOwed(gitDir, owed, observed).catch(() => undefined)
      return { state: "owed", observed }
    }
    const run = withChronicleLock(gitRoot, async (): Promise<WrittenLanding> => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return later(preflight.message ?? "the chronicle checkout is not ready")
      const result = await landPaths({ gitRoot, ...what, owed })
      const kept = result.keptOut ? { keptOut: result.keptOut } : {}
      // Another landing may have taken these files while this one waited: committed and pushed is what counts.
      const committed = result.commit.state === "committed" || /\(already committed\)$/.test(result.commit.observed)
      if (committed && result.push.state === "pushed") return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}), ...kept }
      return { state: "owed", observed: `${result.commit.observed}; ${result.push.observed}`, ...kept }
    }).catch((error) => later(messageOf(error)))
    return input.answerWithinMs === undefined ? await run : await within(run, input.answerWithinMs)
  } catch (error) {
    return { state: "owed", observed: messageOf(error) }
  }
}

export interface OwedLandings {
  /** What this landing committed and pushed. */
  finished: { door: string; paths: string[]; at: string }[]
  /** What is still owed after it. */
  left: OwedLanding[]
  /** Why, when something is left. */
  observed?: string
}

/** Try what earlier landings owe again, without waiting for the next door. Never throws. */
export async function landOwed(chronicleRoot: string): Promise<OwedLandings> {
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot)
    const gitDir = await checkoutGitDir(gitRoot)
    if (!gitDir || !(await listOwed(gitDir)).length) return { finished: [], left: [] }
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return { finished: [], left: await listOwed(gitDir), observed: preflight.message }
      const result = await landPaths({ gitRoot, paths: [], subject: "", body: "" })
      const left = await listOwed(gitDir)
      return { finished: result.finished ?? [], left, ...(left.length ? { observed: left[0].last?.observed ?? result.push.observed } : {}) }
    })
  } catch (error) {
    return { finished: [], left: [], observed: messageOf(error) }
  }
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** The landing's answer when it comes in time. It goes on after it either way. */
async function within(run: Promise<WrittenLanding>, ms: number): Promise<WrittenLanding> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<WrittenLanding>((resolve) => {
    timer = setTimeout(() => resolve({ state: "landing", observed: "the commit is being made; it is kept as owed until it is pushed" }), ms)
  })
  try {
    return await Promise.race([run, late])
  } finally {
    clearTimeout(timer)
  }
}

function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}
