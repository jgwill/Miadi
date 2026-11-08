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
