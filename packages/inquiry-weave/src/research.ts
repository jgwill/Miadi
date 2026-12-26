/**
 * Save a research report as an inquiry artefact: a new folder on the shelf
 * holding the validated report, its inquiry issue, and the folder committed
 * and pushed in the shelf's own repository. The folder records who it belongs
 * to and who may see it. Weaving it into an episode afterwards is the door's
 * work (`weaveEpisodeInquiry`), unchanged.
 *
 * The same owner saving the same bytes again gets the folder already saved.
 */

import { createHash, randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { prepareResearchReport, type ResearchBibliography } from "@miadi/research-report"
import { scaffoldVessel, type ArtefactIdentity } from "./artefact.js"
import { openArtefactIssue, type OpenArtefactIssueResult } from "./artefact-issue.js"
import { findIssueNaming, GITHUB_ISSUE_BODY_LIMIT, shelfCredentialSource, shelfGhEnv } from "./issue.js"
import { normalizeSlug } from "./mint.js"
import { landShelf, type ShelfLanding } from "./open.js"
import { openToGroup } from "./shared-files.js"
import {
  ARTEFACT_VISIBILITIES,
  newArtefactWeave,
  readArtefactWeave,
  writeArtefactWeave,
  WeaveError,
  type ArtefactOwner,
  type ArtefactVisibility,
  type ArtefactWeave,
} from "./weave.js"

export const RESEARCH_REPORT_FILE = "report.md"
export { citationStyleSchema, researchReportTemplate, ResearchReportValidationError } from "@miadi/research-report"

export interface SaveResearchInput {
  inquiryRoot: string
  /** owner/repo the inquiry issue is created in. */
  repo: string
  title: string
  markdown: string
  /** Optional portable citation manifest. Source keys are rendered before the report is saved. */
  bibliography?: ResearchBibliography | undefined
  owner: ArtefactOwner
  /** Default `private`. `published` is refused: only the public-inquiry route reaches it. */
  visibility?: ArtefactVisibility
  circle?: string
  /** Default `deep_research_report`. */
  kind?: string
  via?: string
  refs?: string[]
  /** Labels for the issue. Default `inquiry`. */
  labels?: string[]
  /** false: leave the folder uncommitted. */
  land?: boolean
  dryRun?: boolean
  now?: () => Date
  env?: NodeJS.ProcessEnv
}

/**
 * Each step of a delivery, so a failure part way says what exists and what is
 * owed (jgwill/Miadi#1260). A step that failed never undoes the one before it:
 * the report stays saved, and saving the same report again (or
 * `resumeSavedResearch` from the folder) picks up from the first step owed.
 */
export interface ResearchDeliverySteps {
  /** The report and its record are on the shelf: written now, or found from before. */
  saved: { state: "saved" | "existing" | "would-save"; path: string; sha256: string; bytes: number }
  /**
   * created: opened now. reconciled: an issue already open on GitHub that names the
   * folder, recorded now instead of a second one. recorded: already in .weave.yaml.
   * failed: none could be opened or found, and none was created.
   */
  issue: {
    state: "created" | "reconciled" | "recorded" | "failed" | "would-create"
    issue?: string
    issue_url?: string
    /** Where gh's credential came from, by name. */
    credential?: string
    observed?: string
  }
  committed: { state: "committed" | "already-committed" | "owed" | "skipped" | "would-commit"; sha?: string; observed: string }
  pushed: { state: "pushed" | "owed" | "skipped" | "would-push"; observed: string }
  /** Weaving is asked for separately (an approved request); this says whether it has happened. */
  woven: { state: "woven" | "not-woven"; episodes: Array<{ path: string; number?: number }> }
}

export interface SaveResearchResult {
  /** `saved`, `existing` (the same owner saved these bytes before), or `dry-run`. */
  status: "saved" | "existing" | "dry-run"
  artefact: string
  artefactDir: string
  sha256: string
  bytes: number
  report: { first_line?: string; last_line?: string; bibliography?: NonNullable<ArtefactWeave["source"]>["bibliography"] }
  visibility: ArtefactVisibility
  issue?: string
  issue_url?: string
  issueStatus?: OpenArtefactIssueResult["status"] | "reconciled" | "failed"
  shelf: ShelfLanding
  steps: ResearchDeliverySteps
  /** True when the issue is recorded and the folder is pushed. */
  complete: boolean
  /** What to do when it is not complete. */
  next?: string
}

/** A failure after the report was written: what was saved travels with it, so a receipt can still be written. */
export class ResearchDeliveryError extends Error {
  constructor(
    message: string,
    readonly partial: { artefact: string; artefactDir: string; sha256: string; bytes: number },
  ) {
    super(message)
  }
}

export function sha256Of(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

export function researchArtefactName(title: string, date: Date, uuid: string = randomUUID()): string {
  const slug = normalizeSlug(title).slice(0, 60).replace(/-+$/, "") || "research"
  const yymmdd = date.toISOString().slice(2, 10).replace(/-/g, "")
  return `${slug}-${yymmdd}-${uuid}`
}

/** The issue body: who saved it and where, then the report, or its opening when the whole would not fit. */
export function researchIssueBody(input: { artefact: string; sha256: string; owner: ArtefactOwner; markdown: string }): string {
  const head = [
    `Research report saved on the inquiry shelf${input.owner.name ? ` for ${input.owner.name}` : ""}.`,
    "",
    `- Folder: \`${input.artefact}\``,
    `- File: \`${RESEARCH_REPORT_FILE}\`, sha256 \`${input.sha256}\``,
    "",
    "---",
    "",
  ].join("\n")
  const room = GITHUB_ISSUE_BODY_LIMIT - head.length
  if (input.markdown.length <= room) return head + input.markdown
  const note = `\n\n---\n\nThe report is longer than an issue holds. The whole of it is \`${RESEARCH_REPORT_FILE}\` in the folder.`
  const referencesAt = input.markdown.lastIndexOf("\n## References\n\n")
  const references = referencesAt >= 0 ? input.markdown.slice(referencesAt).trim() : ""
  const referencesInIssue = references.length && references.length <= room / 2 ? `\n\n${references}` : ""
  const excerptRoom = room - note.length - referencesInIssue.length
  const reportBody = referencesAt >= 0 ? input.markdown.slice(0, referencesAt) : input.markdown
  const excerpt = reportBody.slice(0, excerptRoom)
  const paragraph = excerpt.lastIndexOf("\n\n")
  return head + (paragraph > 0 ? excerpt.slice(0, paragraph) : excerpt) + note + referencesInIssue
}

/** The artefact on the shelf this owner already saved these bytes into, if any. */
export async function findSavedResearch(
  inquiryRoot: string,
  ownerId: string,
  sha256: string,
): Promise<{ artefact: ArtefactIdentity; weave: ArtefactWeave } | undefined> {
  if (!existsSync(inquiryRoot)) return undefined
  for (const entry of await readdir(inquiryRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const dir = join(inquiryRoot, entry.name)
    if (!existsSync(join(dir, ".weave.yaml"))) continue
    let weave: ArtefactWeave | undefined
    try {
      weave = await readArtefactWeave(dir)
    } catch {
      continue
    }
    if (weave?.source?.sha256 === sha256 && weave.owner?.person_id === ownerId) {
      return { artefact: { name: entry.name, dir }, weave }
    }
  }
  return undefined
}

export async function saveResearchArtefact(input: SaveResearchInput): Promise<SaveResearchResult> {
  const visibility = input.visibility ?? "private"
  if (!(ARTEFACT_VISIBILITIES as readonly string[]).includes(visibility)) {
    throw new WeaveError(`unknown visibility '${visibility}' (one of ${ARTEFACT_VISIBILITIES.join(", ")})`)
  }
  if (visibility === "published") {
    throw new WeaveError("an artefact is published only through the public-inquiry route, never when it is saved")
  }
  if (visibility === "circle" && !input.circle?.trim()) {
    throw new WeaveError("visibility 'circle' names the circle it is shared with")
  }
  if (!input.owner?.person_id?.trim()) throw new WeaveError("a research artefact needs its owner")
  if (!input.markdown.trim()) throw new WeaveError("the report is empty")
  const report = prepareResearchReport(input)

  const dryRun = input.dryRun === true
  const land = input.land !== false
  const sha256 = sha256Of(report.markdown)
  const bytes = Buffer.byteLength(report.markdown, "utf8")
  const labels = input.labels ?? ["inquiry"]

  const found = await findSavedResearch(input.inquiryRoot, input.owner.person_id, sha256)
  let artefact: ArtefactIdentity
  let status: SaveResearchResult["status"]
  if (found) {
    artefact = found.artefact
    status = "existing"
  } else {
    const date = (input.now ?? (() => new Date()))()
    const name = researchArtefactName(input.title, date)
    artefact = await scaffoldVessel(input.inquiryRoot, name, { dryRun })
    status = dryRun ? "dry-run" : "saved"
    if (!dryRun) {
      await writeFile(join(artefact.dir, RESEARCH_REPORT_FILE), report.markdown, { encoding: "utf8", flag: "wx" })
      try {
        const weave = newArtefactWeave(artefact.dir)
        weave.owner = { person_id: input.owner.person_id, ...(input.owner.name ? { name: input.owner.name } : {}) }
        weave.visibility = visibility
        if (visibility === "circle") weave.circle = input.circle!.trim()
        weave.source = {
          kind: input.kind ?? "deep_research_report",
          file: RESEARCH_REPORT_FILE,
          sha256,
          bytes,
          saved_at: date.toISOString(),
          ...(input.via ? { via: input.via } : {}),
          ...(input.refs?.length ? { refs: input.refs } : {}),
          ...(input.title.trim() ? { title: input.title.trim() } : {}),
          ...(report.bibliography ? { bibliography: report.bibliography } : {}),
        }
        await writeArtefactWeave(artefact.dir, weave)
      } catch (error) {
        throw new ResearchDeliveryError(
          `the report was written to ${artefact.dir} but its record could not be: ${(error as Error).message}`,
          { artefact: artefact.name, artefactDir: artefact.dir, sha256, bytes },
        )
      }
    }
  }

  // A closed umask must not close the report to the shelf's group. One saved closed before is opened now.
  if (!dryRun) await openToGroup(artefact.dir)

  // An artefact saved before whose issue or landing failed gets them now; one already recorded is reused.
  const issue = await issueStep({
    artefact,
    repo: input.repo,
    title: input.title.trim(),
    body: researchIssueBody({ artefact: artefact.name, sha256, owner: input.owner, markdown: report.markdown }),
    labels,
    dryRun,
    // A folder saved before may already have an issue on GitHub that its record missed.
    reconcile: found !== undefined,
    env: input.env ?? process.env,
  })

  const subject = `research ${artefact.name}: saved${issue.issue ? `, ${issue.issue}` : ""}`
  const body = ["Saved by inquiry-weave saveResearchArtefact.", "", ...(issue.issue ? [`Ref: ${issue.issue}`] : [])].join("\n")
  // The folder is committed and pushed even when its issue failed: the report reaches the
  // shelf's remote now, and the issue follows on the retry.
  let shelf: ShelfLanding
  try {
    shelf = land ? await landShelf(artefact, subject, body, dryRun) : { state: "skipped", observed: "landing not requested" }
  } catch (error) {
    shelf = { state: "owed", observed: `landing failed: ${(error as Error).message}` }
  }

  const weaveNow = dryRun ? undefined : await readArtefactWeave(artefact.dir).catch(() => undefined)
  const episodes = (weaveNow?.episodes ?? []).map((e) => ({ path: e.path, number: e.number }))
  const steps: ResearchDeliverySteps = {
    saved: { state: dryRun && !found ? "would-save" : found ? "existing" : "saved", path: artefact.dir, sha256, bytes },
    issue,
    ...landingSteps(shelf),
    woven: { state: episodes.length ? "woven" : "not-woven", episodes },
  }
  const complete = ["created", "reconciled", "recorded"].includes(issue.state) && steps.pushed.state === "pushed"
  const lines = report.markdown.split("\n").filter(line => line.trim())
  const bibliography = report.bibliography ?? weaveNow?.source?.bibliography
  return {
    status,
    artefact: artefact.name,
    artefactDir: artefact.dir,
    sha256,
    bytes,
    report: { first_line: lines[0]?.slice(0, 200), last_line: lines.at(-1)?.slice(0, 200), ...(bibliography ? { bibliography } : {}) },
    visibility: found ? (found.weave.visibility ?? "private") : visibility,
    issue: issue.issue,
    issue_url: issue.issue_url,
    issueStatus: issue.state === "created" ? "created" : issue.state === "reconciled" ? "reconciled" : issue.state === "recorded" ? "already-recorded" : issue.state === "failed" ? "failed" : "dry-run",
    shelf,
    steps,
    complete,
    ...(complete || dryRun ? {} : { next: nextOf(steps) }),
  }
}

/** The issue step: the recorded issue, else one on GitHub that names the folder, else a new one. Never throws. */
async function issueStep(input: {
  artefact: ArtefactIdentity
  repo: string
  title: string
  body: string
  labels: string[]
  dryRun: boolean
  reconcile: boolean
  env: NodeJS.ProcessEnv
}): Promise<ResearchDeliverySteps["issue"]> {
  const credential = shelfCredentialSource(input.env)
  const env = shelfGhEnv(input.env)
  try {
    const weave = await readArtefactWeave(input.artefact.dir)
    if (weave?.issue) return { state: "recorded", issue: weave.issue, issue_url: weave.issue_url }
    if (input.dryRun) return { state: "would-create" }
    if (input.reconcile) {
      const existing = await findIssueNaming(input.repo, input.artefact.name, { cwd: input.artefact.dir, env })
      if (existing) {
        const recorded = await openArtefactIssue({ artefact: input.artefact, repo: input.repo, issue: existing.issue, env })
        return { state: "reconciled", issue: recorded.issue, issue_url: recorded.issue_url, credential, observed: `found ${existing.issue} naming the folder on GitHub; recorded it, created none` }
      }
    }
    const created = await openArtefactIssue({
      artefact: input.artefact,
      repo: input.repo,
      title: input.title,
      body: input.body,
      labels: input.labels,
      force: true,
      env,
    })
    return { state: "created", issue: created.issue, issue_url: created.issue_url, credential }
  } catch (error) {
    const message = ((error as Error).message ?? String(error)).replace(/\b(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/g, "[redacted]")
    return { state: "failed", credential, observed: message.split("\n").filter((l) => l.trim()).slice(0, 3).join(" ").slice(0, 500) }
  }
}

function landingSteps(shelf: ShelfLanding): Pick<ResearchDeliverySteps, "committed" | "pushed"> {
  if (shelf.state === "skipped") {
    return { committed: { state: "skipped", observed: shelf.observed }, pushed: { state: "skipped", observed: shelf.observed } }
  }
  if (shelf.state === "would-land") {
    return { committed: { state: "would-commit", observed: shelf.observed }, pushed: { state: "would-push", observed: shelf.observed } }
  }
  const landing = shelf.landing
  if (!landing) return { committed: { state: "owed", observed: shelf.observed }, pushed: { state: "owed", observed: "not attempted" } }
  const already = landing.commit.state === "owed" && /already committed/.test(landing.commit.observed)
  const committed: ResearchDeliverySteps["committed"] =
    landing.commit.state === "committed"
      ? { state: "committed", ...(landing.commit.sha ? { sha: landing.commit.sha } : {}), observed: landing.commit.observed }
      : already
        ? { state: "already-committed", observed: landing.commit.observed }
        : { state: "owed", observed: landing.commit.observed }
  const pushed: ResearchDeliverySteps["pushed"] =
    landing.push.state === "pushed" ? { state: "pushed", observed: landing.push.observed } : { state: "owed", observed: landing.push.observed }
  return { committed, pushed }
}

function nextOf(steps: ResearchDeliverySteps): string {
  const owed = [
    steps.issue.state === "failed" ? `its issue (${steps.issue.observed ?? "failed"}; credential: ${steps.issue.credential})` : undefined,
    steps.committed.state === "owed" ? "its commit" : undefined,
    steps.pushed.state === "owed" ? "its push" : undefined,
  ].filter(Boolean)
  return (
    `The report is saved on the shelf (${steps.saved.path}, sha256 ${steps.saved.sha256}); owed: ${owed.join(", ")}. ` +
    "Saving the same report again, or inquiry-weave research resume with the folder's name, finds this folder, " +
    "records the one issue that names it or opens it once, and commits and pushes the folder. Nothing is saved twice."
  )
}

/**
 * Retry a delivery from its folder alone, without the report being sent again:
 * the report's bytes are read from the folder and checked against the sha256 its
 * record holds, then saved as their owner saved them, which finds the folder and
 * completes what is owed (jgwill/Miadi#1260).
 */
export async function resumeSavedResearch(input: {
  inquiryRoot: string
  repo: string
  artefact: string
  /** The issue's title when the record holds none (saved before 0.21.2). Default: the report's first heading. */
  title?: string
  land?: boolean
  dryRun?: boolean
  env?: NodeJS.ProcessEnv
}): Promise<SaveResearchResult> {
  const dir = join(input.inquiryRoot, input.artefact)
  const weave = await readArtefactWeave(dir)
  if (!weave?.owner?.person_id || !weave.source?.sha256) {
    throw new WeaveError(`${input.artefact} is not a saved research report: its .weave.yaml names no owner or source`)
  }
  const markdown = await readFile(join(dir, weave.source.file || RESEARCH_REPORT_FILE), "utf8")
  const sha256 = sha256Of(markdown)
  if (sha256 !== weave.source.sha256) {
    throw new WeaveError(`${input.artefact}: the report's sha256 is ${sha256}, its record says ${weave.source.sha256}; nothing was changed`)
  }
  const heading = /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim()
  const title = input.title?.trim() || weave.source.title || heading || input.artefact
  const visibility = weave.visibility ?? "private"
  if (visibility === "published") throw new WeaveError(`${input.artefact} is published; a published folder is not resumed here`)
  return saveResearchArtefact({
    inquiryRoot: input.inquiryRoot,
    repo: input.repo,
    title,
    markdown,
    owner: weave.owner,
    visibility,
    ...(weave.circle ? { circle: weave.circle } : {}),
    kind: weave.source.kind,
    ...(weave.source.via ? { via: weave.source.via } : {}),
    ...(weave.source.refs ? { refs: weave.source.refs } : {}),
    land: input.land,
    dryRun: input.dryRun,
    env: input.env,
  })
}
