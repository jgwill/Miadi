/**
 * Save a research report as an inquiry artefact: a new folder on the shelf
 * holding the report byte-for-byte, its inquiry issue, and the folder committed
 * and pushed in the shelf's own repository. The folder records who it belongs
 * to and who may see it. Weaving it into an episode afterwards is the door's
 * work (`weaveEpisodeInquiry`), unchanged.
 *
 * The same owner saving the same bytes again gets the folder already saved.
 */

import { createHash, randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { scaffoldVessel, type ArtefactIdentity } from "./artefact.js"
import { openArtefactIssue, type OpenArtefactIssueResult } from "./artefact-issue.js"
import { GITHUB_ISSUE_BODY_LIMIT } from "./issue.js"
import { normalizeSlug } from "./mint.js"
import { landShelf, type ShelfLanding } from "./open.js"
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

export interface SaveResearchInput {
  inquiryRoot: string
  /** owner/repo the inquiry issue is created in. */
  repo: string
  title: string
  markdown: string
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

export interface SaveResearchResult {
  /** `saved`, `existing` (the same owner saved these bytes before), or `dry-run`. */
  status: "saved" | "existing" | "dry-run"
  artefact: string
  artefactDir: string
  sha256: string
  bytes: number
  visibility: ArtefactVisibility
  issue?: string
  issue_url?: string
  issueStatus?: OpenArtefactIssueResult["status"]
  shelf: ShelfLanding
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
  return head + input.markdown.slice(0, room - note.length) + note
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

  const dryRun = input.dryRun === true
  const land = input.land !== false
  const sha256 = sha256Of(input.markdown)
  const bytes = Buffer.byteLength(input.markdown, "utf8")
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
      await writeFile(join(artefact.dir, RESEARCH_REPORT_FILE), input.markdown, { encoding: "utf8", flag: "wx" })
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
      }
      await writeArtefactWeave(artefact.dir, weave)
    }
  }

  // An artefact saved before whose issue or landing failed gets them now; one already recorded is reused.
  const issue = await openArtefactIssue({
    artefact,
    repo: input.repo,
    title: input.title.trim(),
    body: researchIssueBody({ artefact: artefact.name, sha256, owner: input.owner, markdown: input.markdown }),
    labels,
    force: true,
    dryRun,
    env: input.env,
  })

  const subject = `research ${artefact.name}: saved${issue.issue ? `, ${issue.issue}` : ""}`
  const body = ["Saved by inquiry-weave saveResearchArtefact.", "", ...(issue.issue ? [`Ref: ${issue.issue}`] : [])].join("\n")
  const shelf: ShelfLanding = land
    ? await landShelf(artefact, subject, body, dryRun)
    : { state: "skipped", observed: "landing not requested" }

  return {
    status,
    artefact: artefact.name,
    artefactDir: artefact.dir,
    sha256,
    bytes,
    visibility: found ? (found.weave.visibility ?? "private") : visibility,
    issue: issue.issue,
    issue_url: issue.issue_url,
    issueStatus: issue.status,
    shelf,
  }
}
