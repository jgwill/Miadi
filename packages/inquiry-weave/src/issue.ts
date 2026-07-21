/**
 * GitHub issue creation — delegated to the sourced functions in
 * fn_github_issue.sh (gh CLI wrappers), the successor of issue_add_V2.sh.
 *
 * The functions write their own `.hch/` cache in the cwd; this package treats
 * that as fn's private cache and records the issue identity into .weave.yaml
 * from the parsed stdout, so nothing downstream depends on `.hch`.
 */

import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import { promisify } from "node:util"
import { issueRefFromUrl, formatIssueRef, issueUrlFromRef, parseIssueRef } from "./legacy-hch.js"

const execFileAsync = promisify(execFile)

export const ISSUE_LIB_CANDIDATES = [
  "/a/src/scripts/fn_github_issue.sh",
  "/src/scripts/fn_github_issue.sh",
]

export class IssueCreationError extends Error {}

export function resolveIssueLib(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const override = env.INQUIRY_WEAVE_ISSUE_LIB
  if (override && override.trim() !== "") return override
  return ISSUE_LIB_CANDIDATES.find((candidate) => existsSync(candidate))
}

export interface IssueCreationInput {
  title: string
  body: string
  repo: string
  /** Working directory for issue_add — the artefact dir, so fn's .hch cache lands there. */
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
  const lib = resolveIssueLib(env)
  if (!lib || !existsSync(lib)) {
    throw new IssueCreationError(
      `fn_github_issue.sh not found (tried INQUIRY_WEAVE_ISSUE_LIB, ${ISSUE_LIB_CANDIDATES.join(", ")}). ` +
        `Install it or pass --no-issue and create the issue manually.`,
    )
  }
  let stdout: string
  try {
    const result = await execFileAsync(
      "bash",
      ["-c", '. "$0" && issue_add "$1" "$2" "$3"', lib, input.title, input.body, input.repo],
      { cwd: input.cwd, env: { ...env } },
    )
    stdout = result.stdout
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message: string }
    throw new IssueCreationError(
      `issue_add failed (is 'gh' installed and authenticated?): ${failure.stderr || failure.stdout || failure.message}`,
    )
  }
  // issue_add prints `* owner/repo#N` on success — authoritative capture.
  const refMatch = /\*\s+([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+#\d+)/.exec(stdout)
  const ref = refMatch ? parseIssueRef(refMatch[1]) : undefined
  if (ref) {
    return { issue: formatIssueRef(ref), issue_url: issueUrlFromRef(ref), stdout }
  }
  const urlMatch = /https:\/\/github\.com\/[^\s]+\/issues\/\d+/.exec(stdout)
  const fromUrl = urlMatch ? issueRefFromUrl(urlMatch[0]) : undefined
  if (fromUrl) {
    return { issue: formatIssueRef(fromUrl), issue_url: issueUrlFromRef(fromUrl), stdout }
  }
  throw new IssueCreationError(`could not parse issue reference from issue_add output:\n${stdout}`)
}
