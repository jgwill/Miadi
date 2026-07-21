/**
 * The relate operation — records the three-identity relation on both sides
 * and appends the artefact's AGENTS.md back-link. No copying, no content.
 */

import { appendBackLink, type ArtefactIdentity } from "./artefact.js"
import type { EpisodeIdentity } from "./episode.js"
import { parseIssueRef, issueUrlFromRef, readLegacyHch } from "./legacy-hch.js"
import {
  newArtefactWeave,
  newEpisodeWeave,
  readArtefactWeave,
  readEpisodeWeave,
  upsertEpisodeLink,
  upsertInquiry,
  writeArtefactWeave,
  writeEpisodeWeave,
  WeaveError,
} from "./weave.js"

export type IssueSeedSource = "flag" | "created" | "artefact-weave" | "legacy-hch"

export interface RelateInput {
  artefact: ArtefactIdentity
  episode: EpisodeIdentity
  /** Explicit owner/repo#N — from --issue or a just-created issue. */
  issue?: string
  issueUrl?: string
  issueSource?: IssueSeedSource
  /** Repo assumed when legacy .hch knows only an issue id. */
  fallbackRepo: string
  now?: () => Date
  dryRun?: boolean
}

export interface RelateResult {
  artefact: string
  artefactDir: string
  episodePath: string
  episodeDir: string
  issue?: string
  issue_url?: string
  issueSource?: IssueSeedSource
  backLinkAppended: boolean
  diagnostics: string[]
  dryRun: boolean
}

export async function relate(input: RelateInput): Promise<RelateResult> {
  const diagnostics: string[] = []
  const relatedAt = (input.now?.() ?? new Date()).toISOString()

  let issue = input.issue
  let issueUrl = input.issueUrl
  let issueSource = input.issueSource ?? (input.issue ? "flag" : undefined)
  if (issue && !parseIssueRef(issue)) {
    throw new WeaveError(`invalid issue reference '${issue}' — expected owner/repo#N`)
  }
  if (issue && !issueUrl) {
    issueUrl = issueUrlFromRef(parseIssueRef(issue)!)
  }

  const artefactWeave =
    (await readArtefactWeave(input.artefact.dir)) ?? newArtefactWeave(input.artefact.dir)

  if (!issue && artefactWeave.issue) {
    issue = artefactWeave.issue
    issueUrl = artefactWeave.issue_url
    issueSource = "artefact-weave"
  }
  if (!issue) {
    const seed = await readLegacyHch(input.artefact.dir, input.fallbackRepo)
    if (seed) {
      diagnostics.push(...seed.diagnostics)
      if (seed.issue) {
        issue = seed.issue
        issueUrl = seed.issue_url
        issueSource = "legacy-hch"
      }
    }
  }
  if (!issue) {
    diagnostics.push(
      "no GitHub issue is woven yet — pass --issue owner/repo#N or use 'inquire' to create one",
    )
  }

  if (issue) {
    artefactWeave.issue = issue
    artefactWeave.issue_url = issueUrl
  }
  upsertEpisodeLink(artefactWeave, {
    path: input.episode.path,
    number: input.episode.number,
    related_at: relatedAt,
  })

  let backLinkAppended = false
  if (!input.dryRun) {
    await writeArtefactWeave(input.artefact.dir, artefactWeave)

    const episodeWeave =
      (await readEpisodeWeave(input.episode.dir)) ??
      newEpisodeWeave({
        number: input.episode.number,
        slug: input.episode.slug,
        path: input.episode.path,
      })
    upsertInquiry(episodeWeave, {
      artefact: input.artefact.name,
      issue,
      issue_url: issueUrl,
      related_at: relatedAt,
    })
    await writeEpisodeWeave(input.episode.dir, episodeWeave)

    backLinkAppended = await appendBackLink(input.artefact.dir, {
      episodeAbsPath: input.episode.dir,
      issue,
    })
  }

  return {
    artefact: input.artefact.name,
    artefactDir: input.artefact.dir,
    episodePath: input.episode.path,
    episodeDir: input.episode.dir,
    issue,
    issue_url: issueUrl,
    issueSource,
    backLinkAppended,
    diagnostics,
    dryRun: input.dryRun === true,
  }
}
