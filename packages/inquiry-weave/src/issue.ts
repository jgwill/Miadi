/** GitHub issue creation through the authenticated `gh` CLI. */

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { issueRefFromUrl, formatIssueRef, issueUrlFromRef } from "./issue-ref.js"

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
