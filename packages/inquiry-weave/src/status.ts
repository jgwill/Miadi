/**
 * Three-identity status report with sync freshness.
 *
 * episode.yaml is read-only here: parsed with yaml, observed through
 * @miadi/episodic-memory-schema's compatibility layer, and only ever the
 * source of warnings (e.g. an issue missing from issue_anchors).
 */

import { readFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { isAbsolute, join } from "node:path"
import { parse } from "yaml"
import { observeEpisodeYamlManifest } from "@miadi/episodic-memory-schema"
import type { WeaveEnv } from "./env.js"
import type { EpisodeIdentity } from "./episode.js"
import type { ArtefactIdentity } from "./artefact.js"
import { classifyFreshness, type Freshness } from "./sync.js"
import {
  readArtefactWeave,
  readEpisodeWeave,
  type EpisodeIdentityBlock,
  type RelatedIssue,
} from "./weave.js"

export interface InquiryStatus {
  artefact: string
  artefactDir: string
  artefactExists: boolean
  issue?: string
  issue_url?: string
  related_issues?: RelatedIssue[]
  freshness: Freshness
  diagnostics: string[]
}

export interface EpisodeStatusReport {
  kind: "episode"
  episode: EpisodeIdentityBlock
  episodeDir: string
  inquiries: InquiryStatus[]
  warnings: string[]
}

export interface ArtefactEpisodeStatus {
  path: string
  episodeDir: string
  episodeExists: boolean
  freshness: Freshness
  diagnostics: string[]
}

export interface ArtefactStatusReport {
  kind: "artefact"
  artefact: string
  artefactDir: string
  issue?: string
  issue_url?: string
  related_issues?: RelatedIssue[]
  episodes: ArtefactEpisodeStatus[]
  warnings: string[]
}

function episodeDirFromPath(chronicleRoot: string, path: string): string {
  return isAbsolute(path) ? path : join(chronicleRoot, path)
}

async function episodeYamlWarnings(episodeDir: string, issues: string[]): Promise<string[]> {
  const warnings: string[] = []
  const yamlPath = join(episodeDir, "episode.yaml")
  if (!existsSync(yamlPath)) return warnings
  const raw = await readFile(yamlPath, "utf8")
  for (const issue of issues) {
    if (!raw.includes(issue)) {
      warnings.push(
        `episode.yaml does not reference ${issue} — consider adding it to issue_anchors (manually; this package never rewrites episode.yaml)`,
      )
    }
  }
  try {
    const observation = observeEpisodeYamlManifest(parse(raw), {
      relativePath: "episode.yaml",
    })
    for (const diagnostic of observation.diagnostics) {
      if (diagnostic.level !== "info") {
        warnings.push(`episode.yaml (${diagnostic.level}): ${diagnostic.message}`)
      }
    }
  } catch {
    warnings.push("episode.yaml could not be parsed as YAML")
  }
  return warnings
}

export async function episodeStatus(
  env: WeaveEnv,
  episode: EpisodeIdentity,
): Promise<EpisodeStatusReport> {
  const weave = await readEpisodeWeave(episode.dir)
  const warnings: string[] = []
  if (!weave) {
    warnings.push("no inquiry/weave.yaml — nothing is related to this episode yet")
    return {
      kind: "episode",
      episode: { number: episode.number, slug: episode.slug, path: episode.path },
      episodeDir: episode.dir,
      inquiries: [],
      warnings,
    }
  }
  const inquiries: InquiryStatus[] = []
  for (const entry of weave.inquiries) {
    const artefactDir = join(env.inquiryRoot, entry.artefact)
    const artefactExists = existsSync(artefactDir)
    const freshness = await classifyFreshness(artefactDir, episode.dir, entry)
    inquiries.push({
      artefact: entry.artefact,
      artefactDir,
      artefactExists,
      issue: entry.issue,
      issue_url: entry.issue_url,
      ...(entry.related_issues?.length ? { related_issues: entry.related_issues } : {}),
      freshness: freshness.state,
      diagnostics: freshness.diagnostics,
    })
  }
  const wovenIssues = weave.inquiries
    .map((entry) => entry.issue)
    .filter((issue): issue is string => issue !== undefined)
  warnings.push(...(await episodeYamlWarnings(episode.dir, wovenIssues)))
  return {
    kind: "episode",
    episode: weave.episode,
    episodeDir: episode.dir,
    inquiries,
    warnings,
  }
}

export async function artefactStatus(
  env: WeaveEnv,
  artefact: ArtefactIdentity,
): Promise<ArtefactStatusReport> {
  const weave = await readArtefactWeave(artefact.dir)
  const warnings: string[] = []
  if (!weave) {
    warnings.push("no .weave.yaml — this artefact is not related to any episode yet")
    return {
      kind: "artefact",
      artefact: artefact.name,
      artefactDir: artefact.dir,
      episodes: [],
      warnings,
    }
  }
  const episodes: ArtefactEpisodeStatus[] = []
  for (const link of weave.episodes) {
    const episodeDir = episodeDirFromPath(env.chronicleRoot, link.path)
    const episodeExists = existsSync(episodeDir)
    if (!episodeExists) {
      episodes.push({
        path: link.path,
        episodeDir,
        episodeExists,
        freshness: "never-synced",
        diagnostics: ["episode directory not found under the chronicle root"],
      })
      continue
    }
    const episodeWeave = await readEpisodeWeave(episodeDir)
    const entry = episodeWeave?.inquiries.find((inquiry) => inquiry.artefact === artefact.name)
    if (!entry) {
      episodes.push({
        path: link.path,
        episodeDir,
        episodeExists,
        freshness: "never-synced",
        diagnostics: ["episode weave.yaml has no entry for this artefact (one-sided relation)"],
      })
      continue
    }
    const freshness = await classifyFreshness(artefact.dir, episodeDir, entry)
    episodes.push({
      path: link.path,
      episodeDir,
      episodeExists,
      freshness: freshness.state,
      diagnostics: freshness.diagnostics,
    })
  }
  return {
    kind: "artefact",
    artefact: weave.artefact,
    artefactDir: artefact.dir,
    issue: weave.issue,
    issue_url: weave.issue_url,
    ...(weave.related_issues?.length ? { related_issues: weave.related_issues } : {}),
    episodes,
    warnings,
  }
}
