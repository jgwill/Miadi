/**
 * The weave contract — the package's own explicit inquiry-metadata files.
 *
 * Episode side:  <episode>/inquiry/weave.yaml   (sync state lives here only)
 * Artefact side: <artefact>/.weave.yaml         (durable relations only, so a
 *                sync can copy it verbatim without a self-invalidating hash loop)
 */

import { mkdir, readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { basename, join } from "node:path"
import { parse, stringify } from "yaml"

export const WEAVE_VERSION = 1

export interface LastSync {
  at: string
  tree_sha256: string
  file_count: number
  bytes_total: number
}

/**
 * An issue that follows from the artefact's own issue without being it — the
 * actions an inquiry implies, kept in a second issue (kind `actions`). The
 * artefact's `issue` stays the inquiry: the issue whose body is the folder.
 */
export interface RelatedIssue {
  issue: string
  issue_url?: string
  kind?: string
  relation?: string
}

export interface InquiryEntry {
  artefact: string
  issue?: string
  issue_url?: string
  related_issues?: RelatedIssue[]
  related_at: string
  last_sync?: LastSync
}

export interface EpisodeIdentityBlock {
  number?: number
  slug?: string
  path: string
}

export interface EpisodeWeave {
  weave: number
  episode: EpisodeIdentityBlock
  inquiries: InquiryEntry[]
}

export interface ArtefactEpisodeLink {
  path: string
  number?: number
  related_at: string
}

/**
 * Who may see an artefact. Absent means `private`. `published` is reached only
 * through the public-inquiry route (jgwill/Miadi#809), never by this package.
 */
export const ARTEFACT_VISIBILITIES = ["private", "circle", "proposed", "published"] as const
export type ArtefactVisibility = (typeof ARTEFACT_VISIBILITIES)[number]

/** The person an artefact belongs to, as the server that saved it resolved them. */
export interface ArtefactOwner {
  person_id: string
  name?: string
}

/** The document an artefact was saved from, byte-for-byte in `file`. */
export interface ArtefactSource {
  kind: string
  file: string
  sha256: string
  bytes: number
  saved_at: string
  /** What saved it, e.g. `miadi-connector`. */
  via?: string
  /** Records the source came from, e.g. a connector inquiry id. */
  refs?: string[]
}

export interface ArtefactWeave {
  weave: number
  artefact: string
  issue?: string
  issue_url?: string
  related_issues?: RelatedIssue[]
  episodes: ArtefactEpisodeLink[]
  owner?: ArtefactOwner
  visibility?: ArtefactVisibility
  /** The circle an artefact is shared with when `visibility` is `circle`. */
  circle?: string
  source?: ArtefactSource
}

/** An artefact's visibility, `private` when none is recorded. */
export function artefactVisibility(weave: Pick<ArtefactWeave, "visibility"> | undefined): ArtefactVisibility {
  const v = weave?.visibility
  return v && (ARTEFACT_VISIBILITIES as readonly string[]).includes(v) ? v : "private"
}

/**
 * Projection of one woven relation — the registration seam for the future
 * `inquiry-weave register` toward medicine-wheel (see rispecs/). v0 exports
 * the shape only; nothing is transmitted anywhere.
 */
export interface WeaveRecord {
  weaveVersion: number
  artefact: { name: string; path: string }
  issue?: { ref: string; url?: string }
  episode: { number?: number; slug?: string; path: string }
  lastSync?: LastSync
}

export class WeaveError extends Error {}

export function episodeWeavePath(episodeDir: string): string {
  return join(episodeDir, "inquiry", "weave.yaml")
}

export function artefactWeavePath(artefactDir: string): string {
  return join(artefactDir, ".weave.yaml")
}

async function readWeaveFile<T extends { weave?: unknown }>(
  filePath: string,
): Promise<T | undefined> {
  if (!existsSync(filePath)) return undefined
  let parsed: unknown
  try {
    parsed = parse(await readFile(filePath, "utf8"))
  } catch (error) {
    throw new WeaveError(`unreadable weave file ${filePath}: ${(error as Error).message}`)
  }
  if (parsed === null || parsed === undefined) return undefined
  if (typeof parsed !== "object") {
    throw new WeaveError(`weave file ${filePath} is not a mapping`)
  }
  const version = (parsed as { weave?: unknown }).weave
  if (typeof version !== "number" || version > WEAVE_VERSION) {
    throw new WeaveError(
      `weave file ${filePath} has unsupported version ${String(version)} (this package supports <= ${WEAVE_VERSION})`,
    )
  }
  return parsed as T
}

export async function readEpisodeWeave(episodeDir: string): Promise<EpisodeWeave | undefined> {
  const weave = await readWeaveFile<EpisodeWeave>(episodeWeavePath(episodeDir))
  if (weave && !Array.isArray(weave.inquiries)) weave.inquiries = []
  return weave
}

export async function writeEpisodeWeave(episodeDir: string, weave: EpisodeWeave): Promise<void> {
  const filePath = episodeWeavePath(episodeDir)
  await mkdir(join(episodeDir, "inquiry"), { recursive: true })
  await writeFile(filePath, stringify(weave), "utf8")
}

export async function readArtefactWeave(artefactDir: string): Promise<ArtefactWeave | undefined> {
  const weave = await readWeaveFile<ArtefactWeave>(artefactWeavePath(artefactDir))
  if (weave && !Array.isArray(weave.episodes)) weave.episodes = []
  return weave
}

export async function writeArtefactWeave(
  artefactDir: string,
  weave: ArtefactWeave,
): Promise<void> {
  await writeFile(artefactWeavePath(artefactDir), stringify(weave), "utf8")
}

/** Merge an inquiry entry by artefact name, preserving fields already recorded. */
export function upsertInquiry(weave: EpisodeWeave, entry: InquiryEntry): InquiryEntry {
  const existing = weave.inquiries.find((inquiry) => inquiry.artefact === entry.artefact)
  if (!existing) {
    weave.inquiries.push(entry)
    return entry
  }
  existing.issue = entry.issue ?? existing.issue
  existing.issue_url = entry.issue_url ?? existing.issue_url
  existing.last_sync = entry.last_sync ?? existing.last_sync
  for (const related of entry.related_issues ?? []) upsertRelatedIssue(existing, related)
  return existing
}

/** Merge a related issue by its reference; a field given replaces the one recorded. */
export function upsertRelatedIssue(
  holder: { related_issues?: RelatedIssue[] },
  related: RelatedIssue,
): RelatedIssue {
  holder.related_issues ??= []
  const existing = holder.related_issues.find((entry) => entry.issue === related.issue)
  if (!existing) {
    holder.related_issues.push({ ...related })
    return related
  }
  existing.issue_url = related.issue_url ?? existing.issue_url
  existing.kind = related.kind ?? existing.kind
  existing.relation = related.relation ?? existing.relation
  return existing
}

/** Merge an episode link by path, preserving the original related_at. */
export function upsertEpisodeLink(
  weave: ArtefactWeave,
  link: ArtefactEpisodeLink,
): ArtefactEpisodeLink {
  const existing = weave.episodes.find((episode) => episode.path === link.path)
  if (!existing) {
    weave.episodes.push(link)
    return link
  }
  existing.number = link.number ?? existing.number
  return existing
}

export function toWeaveRecords(
  episodeWeave: EpisodeWeave,
  inquiryRoot: string,
): WeaveRecord[] {
  return episodeWeave.inquiries.map((entry) => ({
    weaveVersion: episodeWeave.weave,
    artefact: { name: entry.artefact, path: join(inquiryRoot, entry.artefact) },
    issue: entry.issue ? { ref: entry.issue, url: entry.issue_url } : undefined,
    episode: episodeWeave.episode,
    lastSync: entry.last_sync,
  }))
}

export function newEpisodeWeave(episode: EpisodeIdentityBlock): EpisodeWeave {
  return { weave: WEAVE_VERSION, episode, inquiries: [] }
}

export function newArtefactWeave(artefactDir: string): ArtefactWeave {
  return { weave: WEAVE_VERSION, artefact: basename(artefactDir), episodes: [] }
}
