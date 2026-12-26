/**
 * Chronicle episode identity: resolution, number allocation, scaffold.
 *
 * scaffoldEpisode() is deliberately one exported function so a future
 * passages `mkepisode` can own episode creation and this package keeps
 * consuming any pre-existing episode regardless of creator (see README
 * "Kinship").
 */

import { mkdir, readFile, readdir, writeFile } from "node:fs/promises"
import { existsSync, statSync } from "node:fs"
import { basename, isAbsolute, join, relative, resolve } from "node:path"
import { parse, stringify } from "yaml"

export interface EpisodeIdentity {
  number?: number
  slug?: string
  date?: string
  name: string
  dir: string
  /** Relative to the chronicle root when inside it, absolute otherwise. */
  path: string
}

export class EpisodeResolutionError extends Error {}

export class AmbiguousEpisodeError extends EpisodeResolutionError {
  constructor(
    ref: string,
    public readonly candidates: string[],
  ) {
    super(
      `episode number ${ref} is ambiguous in the chronicle (duplicates exist); ` +
        `pass a directory name or path instead. Candidates:\n  ${candidates.join("\n  ")}`,
    )
  }
}

const EPISODE_NAME_PATTERN = /^(\d{4}-\d{2}-\d{2})-episode-(\d+)-(.+)$/
const EPISODE_NUMBER_PATTERN = /episode-(\d+)/

export function parseEpisodeName(name: string): Pick<EpisodeIdentity, "number" | "slug" | "date"> {
  const full = EPISODE_NAME_PATTERN.exec(name)
  if (full) return { date: full[1], number: Number(full[2]), slug: full[3] }
  const partial = EPISODE_NUMBER_PATTERN.exec(name)
  if (partial) return { number: Number(partial[1]) }
  return {}
}

function identityFromDir(chronicleRoot: string, dir: string): EpisodeIdentity {
  const name = basename(dir)
  const inside = !relative(chronicleRoot, dir).startsWith("..")
  return {
    ...parseEpisodeName(name),
    name,
    dir,
    path: inside ? relative(chronicleRoot, dir) : dir,
  }
}

/**
 * Every directory-ish entry, symlinks included.
 *
 * `isDirectory()` is false for a symlink to a directory, so a symlinked episode
 * was invisible to resolution while being a perfectly ordinary episode to every
 * reader that opened it — and scaffolding then happily minted a SECOND directory
 * carrying the same number, manufacturing the ambiguity that nothing can repair.
 */
async function listEpisodeDirs(chronicleRoot: string): Promise<string[]> {
  const entries = await readdir(chronicleRoot, { withFileTypes: true })
  return entries
    .filter((entry) => {
      if (entry.isDirectory()) return true
      if (!entry.isSymbolicLink()) return false
      try {
        return statSync(join(chronicleRoot, entry.name)).isDirectory()
      } catch {
        return false // dangling link: nothing is there to be an episode
      }
    })
    .map((entry) => entry.name)
}

/**
 * Resolve an episode reference: a number ("126"), a directory name, or a path.
 */
export async function resolveEpisode(
  chronicleRoot: string,
  ref: string,
): Promise<EpisodeIdentity> {
  const trimmed = ref.trim()
  // `ep<NNN>` is the form the episode-addressing spec owns, and the one
  // `voice_resolve_episode` documents itself as accepting. This resolver took a bare
  // number or a path and rejected it outright — so an agent holding the canonical
  // address got `episode not found` from the verb and fell back to hand-rolling the
  // git and curl the verb exists to replace. Measured 2026-08-14 (ep325):
  // `status --episode ep325` failed while `--episode 325` resolved the same vessel.
  // Two resolvers in one platform must not disagree about the address.
  const numeric = /^ep(\d+)$/i.exec(trimmed)?.[1] ?? trimmed
  if (/^\d+$/.test(numeric)) {
    const wanted = Number(numeric)
    const matches = (await listEpisodeDirs(chronicleRoot)).filter(
      (name) => parseEpisodeName(name).number === wanted,
    )
    if (matches.length === 1) {
      return identityFromDir(chronicleRoot, join(chronicleRoot, matches[0]))
    }
    if (matches.length > 1) throw new AmbiguousEpisodeError(trimmed, matches.sort())
    throw new EpisodeResolutionError(
      `no episode numbered ${numeric} under ${chronicleRoot}`,
    )
  }
  const candidates = [
    isAbsolute(trimmed) ? trimmed : undefined,
    join(chronicleRoot, trimmed),
    resolve(trimmed),
  ].filter((candidate): candidate is string => candidate !== undefined)
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      return identityFromDir(chronicleRoot, resolve(candidate))
    }
  }
  throw new EpisodeResolutionError(`episode not found: ${ref} (looked under ${chronicleRoot})`)
}

export const EPISODE_MANIFEST_BASENAME = "episode.yaml"

/** Where an episode's manifest lives. Resolution is by directory; this is the file. */
export function episodeManifestPath(episodeDir: string): string {
  return join(episodeDir, EPISODE_MANIFEST_BASENAME)
}

/**
 * Whether an episode directory carries its manifest.
 *
 * resolveEpisode() answers by DIRECTORY NAME alone, so a folder made by hand
 * resolves — and holds its number — while lineage and app/chronicle read the
 * manifest and find nothing. Note which consumers are NOT in that list: the
 * medicine wheel derives its card from the directory name too, so registration
 * succeeds on a manifest-less vessel and the wheel then reports it healthy.
 * Consumers that need the manifest must ask this separately; the two questions
 * are not the same question, and the wheel answering yes is not evidence.
 */
export function hasEpisodeManifest(episodeDir: string): boolean {
  return existsSync(episodeManifestPath(episodeDir))
}

/**
 * The repair sentence, in one place so every consumer says it identically.
 * `mkepisode --adopt` (passages >= 0.2.0) writes the missing manifest in place,
 * keeping the directory's own date, number and slug.
 */
export function missingManifestRemedy(episodeDir: string): string {
  return (
    `${episodeManifestPath(episodeDir)} is missing — the directory resolves by name but carries no manifest, ` +
    `so lineage cannot be authored on it and /chronicle cannot render it. ` +
    `(The medicine wheel is NOT a manifest reader: it derives a card from the directory name, ` +
    `so this vessel can be registered and read healthy while staying unreadable to everything else.) ` +
    `Give it a manifest in place with: mkepisode --adopt -n <number> -t <title> -g <goal> -r <reference>`
  )
}

/**
 * The chronicle's sequence lives below this number. 999 to 1003 (2026-10-01 to 2026-11-20)
 * were minted above it while the sequence stood at 579; they stay taken, and they never set
 * the next number. Earned 2026-11-22: max+1 minted Episode 1004 where Guillaume expected 580
 * (jgwill/Miadi#1083). A jump inside the sequence is ordinary (170 to 241, 354 to 543), so the
 * boundary is a number, not a gap. `MIADI_EPISODE_SEQUENCE_CEILING` moves it.
 */
export const EPISODE_SEQUENCE_CEILING = 999

export function episodeSequenceCeiling(env: NodeJS.ProcessEnv = process.env): number {
  const raw = Number(env.MIADI_EPISODE_SEQUENCE_CEILING)
  return Number.isInteger(raw) && raw > 1 ? raw : EPISODE_SEQUENCE_CEILING
}

export interface EpisodeSequence {
  /** The highest number below the ceiling: the sequence's last episode. */
  end: number
  /** The highest number anywhere, below or above the ceiling. */
  max: number
  /** Numbers at or above the ceiling: a separate block, taken, never continued. */
  beyond: number[]
  /** end + 1: continues the sequence, never fills a hole. */
  next: number
  ceiling: number
}

/** The sequence the episode numbers form below the ceiling, and the number that continues it. */
export function episodeSequence(numbers: Iterable<number>, ceiling: number = episodeSequenceCeiling()): EpisodeSequence {
  const sorted = [...new Set([...numbers].filter((n) => Number.isInteger(n) && n > 0))].sort((a, b) => a - b)
  const below = sorted.filter((n) => n < ceiling)
  const end = below.length ? below[below.length - 1]! : 0
  const max = sorted.length ? sorted[sorted.length - 1]! : 0
  return { end, max, beyond: sorted.filter((n) => n >= ceiling), next: end + 1, ceiling }
}

/** The episode numbers in these names (`…-episode-<N>-…`). */
export function episodeNumbersOf(names: Iterable<string>): number[] {
  const numbers: number[] = []
  for (const name of names) {
    const match = EPISODE_NUMBER_PATTERN.exec(name)
    if (match) numbers.push(Number(match[1]))
  }
  return numbers
}

/** The number that continues the main sequence on disk (see `episodeSequence`). */
export async function allocateEpisodeNumber(chronicleRoot: string): Promise<number> {
  return episodeSequence(episodeNumbersOf(await listEpisodeDirs(chronicleRoot))).next
}

export interface ScaffoldEpisodeOptions {
  slug: string
  title?: string
  date?: string
  number?: number
  /** The series it belongs to (`resolveEnv().series`). Default: the Miadi Chronicle. */
  series?: string
  dryRun?: boolean
}

/** Local calendar date — an evening's episode belongs to that evening's date, not UTC's. */
export function localDateStamp(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export async function scaffoldEpisode(
  chronicleRoot: string,
  options: ScaffoldEpisodeOptions,
): Promise<EpisodeIdentity> {
  const number = options.number ?? (await allocateEpisodeNumber(chronicleRoot))
  const date = options.date ?? localDateStamp()
  const name = `${date}-episode-${String(number).padStart(3, "0")}-${options.slug}`
  const dir = join(chronicleRoot, name)
  if (options.dryRun) {
    return { number, slug: options.slug, date, name, dir, path: name }
  }
  if (existsSync(dir)) {
    throw new EpisodeResolutionError(`episode directory already exists: ${dir}`)
  }
  await mkdir(join(dir, "inquiry"), { recursive: true })
  // This episode.yaml is package-generated, so writing it is safe — the
  // package never rewrites hand-authored episode.yaml files.
  const manifest = {
    episode: number,
    title: options.title ?? options.slug,
    slug: options.slug,
    date,
    series: options.series ?? "miadi-chronicle",
    status: "scaffold",
    // Without this line the site shows the episode to everyone (jgwill/Miadi#950).
    audience: "community",
    issue_anchors: [],
    artifacts: [],
  }
  await writeFile(join(dir, "episode.yaml"), stringify(manifest), "utf8")
  return { number, slug: options.slug, date, name, dir, path: name }
}

/** Add provenance to a manifest this package just scaffolded. */
export async function anchorScaffoldIssue(
  episodeDir: string,
  issue: string,
): Promise<boolean> {
  const manifestPath = join(episodeDir, "episode.yaml")
  const parsed = parse(await readFile(manifestPath, "utf8")) as {
    status?: unknown
    issue_anchors?: unknown
  }
  if (parsed?.status !== "scaffold") return false
  if (parsed.issue_anchors !== undefined && !Array.isArray(parsed.issue_anchors)) {
    throw new EpisodeResolutionError(
      `generated episode manifest has a non-list issue_anchors field: ${manifestPath}`,
    )
  }
  const anchors = (parsed.issue_anchors ?? []) as unknown[]
  if (anchors.includes(issue)) return false
  anchors.push(issue)
  parsed.issue_anchors = anchors
  await writeFile(manifestPath, stringify(parsed), "utf8")
  return true
}
