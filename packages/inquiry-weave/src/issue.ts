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
  /** Working directory for the `gh` process. */
  cwd: string
  env?: NodeJS.ProcessEnv
}

export interface CreatedIssue {
  issue: string
  issue_url: string
  stdout: string
}

export async function createIssue(input: IssueCreationInput): Promise<CreatedIssue> {
  const env = input.env ?? process.env
  const gh = env.INQUIRY_WEAVE_GH_BIN?.trim() || "gh"
  let stdout: string
  try {
    const result = await execFileAsync(
      gh,
      ["issue", "create", "--repo", input.repo, "--title", input.title, "--body", input.body],
      { cwd: input.cwd, env: { ...env } },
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

/** What `gh issue view` reports about one thread. */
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
