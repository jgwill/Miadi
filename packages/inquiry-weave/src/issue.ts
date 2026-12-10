/** GitHub issue creation through the authenticated `gh` CLI. */

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { issueRefFromUrl, formatIssueRef, issueUrlFromRef, parseIssueRef } from "./issue-ref.js"

const execFileAsync = promisify(execFile)

export class IssueCreationError extends Error {}

export interface IssueCreationInput {
  title: string
  body: string
  repo: string
  /** Labels the repository already has; gh refuses one it does not. */
  labels?: string[]
  /** Working directory for the `gh` process. */
  cwd: string
  env?: NodeJS.ProcessEnv
}

/** GitHub refuses an issue body longer than this many characters. */
export const GITHUB_ISSUE_BODY_LIMIT = 65_536

export interface CreatedIssue {
  issue: string
  issue_url: string
  stdout: string
}

export async function createIssue(input: IssueCreationInput): Promise<CreatedIssue> {
  const env = input.env ?? process.env
  const gh = env.INQUIRY_WEAVE_GH_BIN?.trim() || "gh"
  if (input.body.length > GITHUB_ISSUE_BODY_LIMIT) {
    throw new IssueCreationError(
      `issue body is ${input.body.length} characters; GitHub accepts at most ${GITHUB_ISSUE_BODY_LIMIT}`,
    )
  }
  const labels = (input.labels ?? []).flatMap((label) => ["--label", label])
  let stdout: string
  try {
    const result = await execFileAsync(
      gh,
      ["issue", "create", "--repo", input.repo, "--title", input.title, "--body", input.body, ...labels],
      { cwd: input.cwd, env: { ...env }, maxBuffer: 16 * 1024 * 1024 },
    )
    stdout = result.stdout
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message: string }
    throw new IssueCreationError(
      `gh issue create failed (is 'gh' installed and authenticated?): ${failure.stderr || failure.stdout || failure.message}`,
    )
  }
  const urlMatch = /https:\/\/github\.com\/[^\s]+\/issues\/\d+/.exec(stdout)
  const fromUrl = urlMatch ? issueRefFromUrl(urlMatch[0]) : undefined
  if (fromUrl) {
    return { issue: formatIssueRef(fromUrl), issue_url: issueUrlFromRef(fromUrl), stdout }
  }
  throw new IssueCreationError(`could not parse issue reference from gh output:\n${stdout}`)
}

/** What `gh issue view` reports about one issue. */
export interface IssueView {
  number: number
  title: string
  state: string
  url: string
  body?: string
  author?: { login?: string }
  createdAt?: string
  updatedAt?: string
  labels?: Array<{ name: string }>
  comments?: Array<{ author?: { login?: string }; body?: string; createdAt?: string; url?: string }>
}

function ghBin(env: NodeJS.ProcessEnv): string {
  return env.INQUIRY_WEAVE_GH_BIN?.trim() || "gh"
}

async function runGh(args: string[], cwd: string, env: NodeJS.ProcessEnv, what: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync(ghBin(env), args, { cwd, env: { ...env }, maxBuffer: 16 * 1024 * 1024 })
    return stdout
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message: string }
    throw new IssueCreationError(
      `gh ${what} failed (is 'gh' installed and authenticated?): ${failure.stderr || failure.stdout || failure.message}`,
    )
  }
}

/** One issue (owner/repo#N) with its comments, through `gh issue view`. */
export async function viewIssue(ref: string, options: { cwd: string; env?: NodeJS.ProcessEnv }): Promise<IssueView> {
  const parsed = parseIssueRef(ref)
  if (!parsed) throw new IssueCreationError(`invalid issue reference '${ref}' — expected owner/repo#N`)
  const stdout = await runGh(
    [
      "issue", "view", String(parsed.number), "--repo", `${parsed.owner}/${parsed.repo}`,
      "--json", "number,title,body,url,state,labels,createdAt,updatedAt,author,comments",
    ],
    options.cwd,
    options.env ?? process.env,
    "issue view",
  )
  try {
    return JSON.parse(stdout) as IssueView
  } catch {
    throw new IssueCreationError(`gh issue view answered something other than JSON:\n${stdout}`)
  }
}

/**
 * Add one line to the end of an issue's body, unless the body already holds it.
 * Answers whether the body changed.
 */
export async function appendToIssueBody(
  ref: string,
  line: string,
  options: { cwd: string; env?: NodeJS.ProcessEnv; unlessIncludes?: string },
): Promise<boolean> {
  const parsed = parseIssueRef(ref)
  if (!parsed) throw new IssueCreationError(`invalid issue reference '${ref}' — expected owner/repo#N`)
  const view = await viewIssue(ref, options)
  const body = (view.body ?? "").trimEnd()
  if (body.includes(line.trim())) return false
  if (options.unlessIncludes && body.includes(options.unlessIncludes)) return false
  await runGh(
    ["issue", "edit", String(parsed.number), "--repo", `${parsed.owner}/${parsed.repo}`, "--body", `${body}\n${line}\n`],
    options.cwd,
    options.env ?? process.env,
    "issue edit",
  )
  return true
}

/** Add a comment to one issue (owner/repo#N); answers the comment's URL when gh prints it. */
export async function commentOnIssue(
  ref: string,
  body: string,
  options: { cwd: string; env?: NodeJS.ProcessEnv },
): Promise<{ url?: string; stdout: string }> {
  const parsed = parseIssueRef(ref)
  if (!parsed) throw new IssueCreationError(`invalid issue reference '${ref}' — expected owner/repo#N`)
  const stdout = await runGh(
    ["issue", "comment", String(parsed.number), "--repo", `${parsed.owner}/${parsed.repo}`, "--body", body],
    options.cwd,
    options.env ?? process.env,
    "issue comment",
  )
  return { url: /https:\/\/github\.com\/\S+/.exec(stdout)?.[0], stdout }
}


// ── the shelf's GitHub identity (jgwill/Miadi#1260) ─────────────────────────

/**
 * The variable that names the token gh uses for the inquiry shelf's issues.
 * When it is set, gh gets it as GH_TOKEN for those calls only. When it is not,
 * gh uses its own store (~/.config/gh: hosts.yml or the system keyring), which
 * a service cannot read while the keyring is locked: after a reboot, until
 * someone signs in on the host's screen, gh then sends no token and GitHub
 * answers HTTP 401 (B02, 2026-12-09).
 */
export const SHELF_GITHUB_TOKEN_ENV = "MIADI_INQUIRY_GITHUB_TOKEN"
/** The GitHub account the shelf's issues are expected to be opened as. */
export const SHELF_GITHUB_USER_ENV = "MIADI_INQUIRY_GITHUB_USER"

/** The environment gh runs in for the shelf: MIADI_INQUIRY_GITHUB_TOKEN as GH_TOKEN when it is set. */
export function shelfGhEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const token = env[SHELF_GITHUB_TOKEN_ENV]?.trim()
  return token ? { ...env, GH_TOKEN: token } : { ...env }
}

/** Where the credential gh uses for the shelf comes from, by name. Never its value. */
export function shelfCredentialSource(env: NodeJS.ProcessEnv = process.env): string {
  if (env[SHELF_GITHUB_TOKEN_ENV]?.trim()) return SHELF_GITHUB_TOKEN_ENV
  if (env.GH_TOKEN?.trim()) return "GH_TOKEN"
  if (env.GITHUB_TOKEN?.trim()) return "GITHUB_TOKEN"
  return "gh's own store (hosts.yml or the system keyring)"
}

export interface ShelfGithubIdentity {
  /** ok: the account answers and may push to the repository. */
  state: "ok" | "unauthenticated" | "wrong_account" | "no_push" | "unavailable"
  repo: string
  /** The variable or store the credential comes from, never the credential. */
  credential: string
  login?: string
  expected?: string
  push?: boolean
  observed: string
  checked_at: string
}

/** The first line of a gh failure, without anything that could be a credential. */
function ghFailureLine(error: unknown): string {
  const failure = error as { stdout?: string; stderr?: string; message?: string; code?: string | number }
  const text = (failure.stderr || failure.stdout || failure.message || String(error)).trim()
  return (text.split("\n").find((l) => l.trim()) ?? text).replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/g, "[redacted]").slice(0, 300)
}

/**
 * Who gh is for the shelf, read from GitHub: the account its credential belongs
 * to and whether that account may push to the shelf's repository. Two reads,
 * nothing written, and the credential itself is never read or printed.
 */
export async function shelfGithubIdentity(input: {
  repo: string
  env?: NodeJS.ProcessEnv
  cwd?: string
  timeoutMs?: number
  now?: () => Date
}): Promise<ShelfGithubIdentity> {
  const env = input.env ?? process.env
  const ghEnv = shelfGhEnv(env)
  const expected = env[SHELF_GITHUB_USER_ENV]?.trim() || undefined
  const base = {
    repo: input.repo,
    credential: shelfCredentialSource(env),
    ...(expected ? { expected } : {}),
    checked_at: (input.now ?? (() => new Date()))().toISOString(),
  }
  const opts = { cwd: input.cwd, env: ghEnv, timeout: input.timeoutMs ?? 20_000, maxBuffer: 1024 * 1024 }
  let login: string
  try {
    login = (await execFileAsync(ghBin(ghEnv), ["api", "user", "--jq", ".login"], opts)).stdout.trim()
  } catch (error) {
    const line = ghFailureLine(error)
    const state = /HTTP 401|authenticat|gh auth login/i.test(line) ? "unauthenticated" : "unavailable"
    return { ...base, state, observed: `gh api user: ${line}` }
  }
  if (expected && login !== expected) {
    return { ...base, state: "wrong_account", login, observed: `gh answers as ${login}, not ${expected}` }
  }
  let push: boolean
  try {
    push = (await execFileAsync(ghBin(ghEnv), ["api", `repos/${input.repo}`, "--jq", ".permissions.push"], opts)).stdout.trim() === "true"
  } catch (error) {
    return { ...base, state: "unavailable", login, observed: `gh api repos/${input.repo}: ${ghFailureLine(error)}` }
  }
  return push
    ? { ...base, state: "ok", login, push, observed: `${login} may push to ${input.repo}` }
    : { ...base, state: "no_push", login, push, observed: `${login} may not push to ${input.repo}` }
}

interface ListedIssue {
  number: number
  url: string
  body?: string
}

/**
 * The issue in repo whose body names this text (an artefact's folder name), if
 * any: a search first, then the newest issues, so one opened seconds ago and not
 * yet indexed is still found. A gh failure throws: the caller then creates nothing.
 */
export async function findIssueNaming(
  repo: string,
  text: string,
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<{ issue: string; issue_url: string } | undefined> {
  const env = options.env ?? process.env
  const cwd = options.cwd ?? process.cwd()
  const fields = ["--json", "number,url,body"]
  const pick = (raw: string) => {
    const listed = JSON.parse(raw || "[]") as ListedIssue[]
    const hit = listed.filter((i) => typeof i.body === "string" && i.body.includes(text)).sort((a, b) => a.number - b.number)[0]
    const ref = hit ? issueRefFromUrl(hit.url) : undefined
    return ref ? { issue: formatIssueRef(ref), issue_url: issueUrlFromRef(ref) } : undefined
  }
  const searched = await runGh(
    ["issue", "list", "--repo", repo, "--state", "all", "--limit", "20", "--search", `"${text}" in:body`, ...fields],
    cwd,
    env,
    "issue list --search",
  )
  const found = pick(searched)
  if (found) return found
  const newest = await runGh(["issue", "list", "--repo", repo, "--state", "all", "--limit", "30", ...fields], cwd, env, "issue list")
  return pick(newest)
}
