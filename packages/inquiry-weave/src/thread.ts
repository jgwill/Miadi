/**
 * An inquiry's thread: the GitHub issue the inquiry is followed in.
 *
 * `openArtefactThread` creates that issue from the folder and records it in
 * the folder's `.weave.yaml`, the record every reader of the weave uses: the
 * episode room, the episode door, `status`, `relate`. It needs no episode.
 * When the folder is later woven into an episode, `relate` (and the door's
 * attach or sync) carries the thread into the episode's `inquiry/weave.yaml`.
 *
 * `viewArtefactThread` and `commentOnArtefactThread` read and answer that
 * thread by the folder alone: the issue number comes from `.weave.yaml`.
 *
 * Together they do for an inquiry folder what `issue_add`, `issue_info` and
 * `issue_comment` in fn_github_issue.sh did. Those leave `.hch/` side files,
 * which nothing reads as a record. Ref: jgwill/Miadi#722.
 */

import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ArtefactIdentity } from "./artefact.js"
import { formatIssueRef, issueRefFromUrl, issueUrlFromRef, parseIssueRef } from "./issue-ref.js"
import { commentOnIssue, createIssue, viewIssue, type IssueView } from "./issue.js"
import { issueBodyFromArtefact } from "./issue-content.js"
import { newArtefactWeave, readArtefactWeave, writeArtefactWeave, WeaveError } from "./weave.js"

export interface OpenThreadInput {
  artefact: ArtefactIdentity
  /** owner/repo the issue is created in. */
  repo: string
  /** Defaults to the folder's absolute path, as `inquire` and `issue_add` title it. */
  title?: string
  /** Defaults to the folder's text documents (the body `inquire` derives). */
  body?: string
  /** An issue that already exists (owner/repo#N): recorded, nothing is created. */
  issue?: string
  /** Create even when a CLI side file names an issue for this folder. */
  force?: boolean
  dryRun?: boolean
  env?: NodeJS.ProcessEnv
}

export interface OpenThreadResult {
  artefact: string
  artefactDir: string
  /** `created`, `recorded` (an existing issue, given), `already-recorded` (nothing changed), or `dry-run`. */
  status: "created" | "recorded" | "already-recorded" | "dry-run"
  repo: string
  title: string
  issue?: string
  issue_url?: string
  bodyBytes?: number
  /** Episodes the folder is already woven into; each still needs `relate` to carry the thread. */
  episodes: Array<{ path: string; number?: number }>
  dryRun: boolean
}

export async function openArtefactThread(input: OpenThreadInput): Promise<OpenThreadResult> {
  const weave = await readArtefactWeave(input.artefact.dir)
  const title = input.title?.trim() || input.artefact.dir
  const base = {
    artefact: input.artefact.name,
    artefactDir: input.artefact.dir,
    repo: input.repo,
    title,
    episodes: (weave?.episodes ?? []).map((e) => ({ path: e.path, number: e.number })),
    dryRun: input.dryRun === true,
  }
  // One folder, one thread: a recorded issue is never duplicated.
  if (weave?.issue) {
    return { ...base, status: "already-recorded", issue: weave.issue, issue_url: weave.issue_url }
  }
  if (input.issue !== undefined) {
    const ref = parseIssueRef(input.issue)
    if (!ref) throw new WeaveError(`invalid issue reference '${input.issue}' — expected owner/repo#N`)
    const issue = formatIssueRef(ref)
    const issue_url = issueUrlFromRef(ref)
    if (input.dryRun) return { ...base, status: "dry-run", issue, issue_url }
    const next = weave ?? newArtefactWeave(input.artefact.dir)
    next.issue = issue
    next.issue_url = issue_url
    await writeArtefactWeave(input.artefact.dir, next)
    return { ...base, status: "recorded", issue, issue_url }
  }
  // A folder `issue_add` already gave an issue would get a second one.
  if (!input.force) {
    const named = await issuesNamedBySideFiles(input.artefact.dir)
    if (named.length > 0) {
      const list = named.map((n) => `${n.issue} (${n.file})`).join(", ")
      throw new WeaveError(
        `${input.artefact.name} already has an issue named by a CLI side file: ${list}. ` +
          `Record it with --issue ${named[0].issue}, or pass --force to create another.`,
      )
    }
  }
  const body = input.body ?? (await issueBodyFromArtefact(input.artefact.dir))
  const bodyBytes = Buffer.byteLength(body, "utf8")
  if (input.dryRun) return { ...base, status: "dry-run", bodyBytes }

  const created = await createIssue({ title, body, repo: input.repo, cwd: input.artefact.dir, env: input.env })
  const next = weave ?? newArtefactWeave(input.artefact.dir)
  next.issue = created.issue
  next.issue_url = created.issue_url
  await writeArtefactWeave(input.artefact.dir, next)
  return { ...base, status: "created", issue: created.issue, issue_url: created.issue_url, bodyBytes }
}

/** Issues that `.hch/issue_<N>.env` files (fn_github_issue.sh's issue_add) name, newest number first. */
export async function issuesNamedBySideFiles(artefactDir: string): Promise<Array<{ issue: string; file: string }>> {
  let names: string[]
  try {
    names = (await readdir(join(artefactDir, ".hch"))).filter((n) => /^issue_\d*\.env$/.test(n))
  } catch {
    return []
  }
  const found = new Map<string, { issue: string; file: string; number: number }>()
  for (const name of names) {
    const text = await readFile(join(artefactDir, ".hch", name), "utf8").catch(() => "")
    const url = /^issue_url=\s*"?(\S+?)"?\s*$/m.exec(text)?.[1]
    const ref = url ? issueRefFromUrl(url) : undefined
    if (ref) found.set(formatIssueRef(ref), { issue: formatIssueRef(ref), file: `.hch/${name}`, number: ref.number })
  }
  return [...found.values()].sort((a, b) => b.number - a.number).map(({ issue, file }) => ({ issue, file }))
}

/** The thread a folder's .weave.yaml records, or a WeaveError that says how to give it one. */
async function recordedThread(artefact: ArtefactIdentity) {
  const weave = await readArtefactWeave(artefact.dir)
  if (!weave?.issue) {
    throw new WeaveError(
      `${artefact.name} has no thread recorded in .weave.yaml — run 'inquiry-weave issue' in the folder to create one`,
    )
  }
  return { weave, issue: weave.issue }
}

export interface ThreadView {
  artefact: string
  artefactDir: string
  issue: string
  episodes: Array<{ path: string; number?: number }>
  thread: IssueView
}

export async function viewArtefactThread(
  artefact: ArtefactIdentity,
  env?: NodeJS.ProcessEnv,
): Promise<ThreadView> {
  const { weave, issue } = await recordedThread(artefact)
  const thread = await viewIssue(issue, { cwd: artefact.dir, env })
  return {
    artefact: artefact.name,
    artefactDir: artefact.dir,
    issue,
    episodes: weave.episodes.map((e) => ({ path: e.path, number: e.number })),
    thread,
  }
}

export interface ThreadComment {
  artefact: string
  issue: string
  url?: string
  dryRun: boolean
  bodyBytes: number
}

export async function commentOnArtefactThread(
  artefact: ArtefactIdentity,
  body: string,
  options: { dryRun?: boolean; env?: NodeJS.ProcessEnv } = {},
): Promise<ThreadComment> {
  if (!body.trim()) throw new WeaveError("a comment needs a body (--body or --body-file)")
  const { issue } = await recordedThread(artefact)
  const base = { artefact: artefact.name, issue, dryRun: options.dryRun === true, bodyBytes: Buffer.byteLength(body, "utf8") }
  if (options.dryRun) return base
  const posted = await commentOnIssue(issue, body, { cwd: artefact.dir, env: options.env })
  return { ...base, url: posted.url }
}
