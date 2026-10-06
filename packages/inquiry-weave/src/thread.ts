/**
 * An inquiry's thread: the GitHub issue the inquiry is followed in.
 *
 * `openArtefactThread` creates that issue from the folder and records it in
 * the folder's `.weave.yaml`, the record every reader of the weave uses: the
 * episode room, the episode door, `status`, `relate`. It needs no episode.
 * When the folder is later woven into an episode, `relate` (and the door's
 * attach or sync) carries the thread into the episode's `inquiry/weave.yaml`.
 *
 * It does the job `issue_add` in fn_github_issue.sh did for an inquiry folder.
 * That function leaves `.hch/issue_<N>.env`, which is a side file of one CLI
 * and not read by anything as a record. Ref: jgwill/Miadi#722.
 */

import type { ArtefactIdentity } from "./artefact.js"
import { createIssue } from "./issue.js"
import { issueBodyFromArtefact } from "./issue-content.js"
import { newArtefactWeave, readArtefactWeave, writeArtefactWeave } from "./weave.js"

export interface OpenThreadInput {
  artefact: ArtefactIdentity
  /** owner/repo the issue is created in. */
  repo: string
  /** Defaults to the folder's absolute path, as `inquire` and `issue_add` title it. */
  title?: string
  /** Defaults to the folder's text documents (the body `inquire` derives). */
  body?: string
  dryRun?: boolean
  env?: NodeJS.ProcessEnv
}

export interface OpenThreadResult {
  artefact: string
  artefactDir: string
  /** `created`, `already-recorded` (nothing was created), or `dry-run`. */
  status: "created" | "already-recorded" | "dry-run"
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
