/**
 * Reading the relation back.
 *
 * `weave` writes `source_composition` into an episode.yaml and stops there. That
 * made the link write-only: the chronicle app could not show an episode the
 * compositions it came from, and nothing could tell the woven 65 from the unwoven.
 *
 * This module is the reader. It answers both directions from the same scan —
 * episode → compositions, and studio → woven | unwoven — and it is honest about
 * a link it cannot resolve, which is the common case for anything woven before
 * the studio had a name:
 *
 *   path: /data/data/com.termux/files/home/compositions-nyro/ep097-ceremony-agent-skills
 *
 * That is a real recorded provenance and it resolves on no host but the phone.
 * `resolvable: false` says so instead of dropping it.
 */

import { readdir, readFile, stat } from "node:fs/promises"
import { basename, join, resolve } from "node:path"

import { parse } from "yaml"

import {
  listStudio,
  resolveStudio,
  studioRelative,
  type CompositionRef,
  type StudioEnvOptions,
} from "./studio.js"

export interface EpisodeCompositionLink {
  /** Chronicle directory name, e.g. `2026-08-17-episode-335-…`. */
  episode: string
  episodeNumber?: number
  episodeTitle?: string
  /** Portable address when the block carries one, else the recorded path. */
  ref: string
  /** `studio_relative` as recorded, when present. */
  studioRelative?: string
  /** The absolute path the block recorded — kept verbatim, never repaired. */
  recordedPath?: string
  /** Absolute path on THIS host, when one could be found. */
  dir?: string
  /** False when nothing on this host answers to the recorded address. */
  resolvable: boolean
  classification?: string
  role?: string
  observedAt?: string
}

export interface StudioWeaveStatus {
  composition: CompositionRef
  /** Chronicle directory names this composition is linked from. */
  episodes: string[]
  woven: boolean
}

export interface LinkedOptions extends StudioEnvOptions {
  /** Defaults to `$MIADI_CHRONICLE_ROOT`, then the chronicle's usual home. */
  chronicleRoot?: string
}

const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"

export function resolveChronicleRoot(
  options: LinkedOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): string {
  const explicit = options.chronicleRoot?.trim()
  if (explicit) return resolve(explicit)
  const fromEnv = env.MIADI_CHRONICLE_ROOT?.trim()
  if (fromEnv) return resolve(fromEnv)
  return DEFAULT_CHRONICLE_ROOT
}

/**
 * Every composition link recorded anywhere in the chronicle.
 *
 * One pass over the episode manifests. Both the current block shape and the
 * pre-studio one are read; neither is rewritten.
 */
export async function readCompositionLinks(
  options: LinkedOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<EpisodeCompositionLink[]> {
  const chronicleRoot = resolveChronicleRoot(options, env)
  const { studioRoot } = resolveStudio(options, env)
  const links: EpisodeCompositionLink[] = []

  let entries: string[]
  try {
    entries = (await readdir(/*turbopackIgnore: true*/ chronicleRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return links
  }

  for (const name of entries) {
    const manifest = await readEpisodeManifest(join(chronicleRoot, name, "episode.yaml"))
    if (manifest === undefined) continue

    for (const block of blocksOf(manifest.source_composition)) {
      links.push(await describeLink(name, manifest, block, studioRoot))
    }
  }

  return links
}

/** The compositions one episode records, addressed however it recorded them. */
export async function compositionsForEpisode(
  episode: string,
  options: LinkedOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<EpisodeCompositionLink[]> {
  const chronicleRoot = resolveChronicleRoot(options, env)
  const { studioRoot } = resolveStudio(options, env)
  const name = basename(episode.replace(/\/+$/, ""))

  const manifest = await readEpisodeManifest(join(chronicleRoot, name, "episode.yaml"))
  if (manifest === undefined) return []

  const links: EpisodeCompositionLink[] = []
  for (const block of blocksOf(manifest.source_composition)) {
    links.push(await describeLink(name, manifest, block, studioRoot))
  }
  return links
}

/**
 * The studio, each composition marked woven or not.
 *
 * Matching is by resolved absolute directory first — the only comparison that
 * cannot be fooled by two spellings of one path — and falls back to the portable
 * ref, so a link written on one host matches a folder read on another.
 */
export async function studioWeaveStatus(
  options: LinkedOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): Promise<StudioWeaveStatus[]> {
  const [compositions, links] = await Promise.all([
    listStudio(options, env),
    readCompositionLinks(options, env),
  ])

  const byDir = new Map<string, string[]>()
  const byRef = new Map<string, string[]>()
  for (const link of links) {
    if (link.dir !== undefined) push(byDir, link.dir, link.episode)
    push(byRef, link.ref, link.episode)
    if (link.studioRelative !== undefined) push(byRef, link.studioRelative, link.episode)
  }

  return compositions.map((composition) => {
    const episodes = unique([
      ...(byDir.get(composition.dir) ?? []),
      ...(byRef.get(composition.ref) ?? []),
    ])
    return { composition, episodes, woven: episodes.length > 0 }
  })
}

async function describeLink(
  episodeName: string,
  manifest: Record<string, unknown>,
  block: Record<string, unknown>,
  studioRoot: string,
): Promise<EpisodeCompositionLink> {
  const recordedPath = stringOf(block.path)
  const recordedRef = stringOf(block.ref)
  const recordedRelative = stringOf(block.studio_relative)

  // Prefer a portable ref resolved against THIS host's studio; fall back to the
  // recorded absolute path, which may or may not exist here.
  let dir: string | undefined
  const relativeCandidate = recordedRelative ?? (recordedRef?.includes("/") ? recordedRef : undefined)
  if (relativeCandidate !== undefined) {
    const candidate = join(studioRoot, relativeCandidate)
    if (await exists(candidate)) dir = candidate
  }
  if (dir === undefined && recordedPath !== undefined && (await exists(recordedPath))) {
    dir = resolve(recordedPath)
  }

  const ref =
    recordedRef ??
    recordedRelative ??
    (recordedPath !== undefined ? studioRelative(recordedPath, studioRoot) ?? recordedPath : "(no path recorded)")

  return {
    episode: episodeName,
    episodeNumber: numberOf(manifest.episode),
    episodeTitle: stringOf(manifest.title),
    ref,
    studioRelative: recordedRelative ?? (dir !== undefined ? studioRelative(dir, studioRoot) : undefined),
    recordedPath,
    dir,
    resolvable: dir !== undefined,
    classification: stringOf(block.classification),
    role: stringOf(block.role),
    observedAt: stringOf(block.observed_at),
  }
}

async function readEpisodeManifest(
  path: string,
): Promise<Record<string, unknown> | undefined> {
  let raw: string
  try {
    raw = await readFile(path, "utf8")
  } catch {
    return undefined
  }
  try {
    const parsed = parse(raw)
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // A manifest that does not parse is not a link; it is a separate defect and
    // belongs to whoever owns that vessel, not to this reader.
  }
  return undefined
}

/** One episode may record one composition or several; both shapes are legal. */
function blocksOf(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    return value.filter(
      (entry): entry is Record<string, unknown> =>
        entry !== null && typeof entry === "object" && !Array.isArray(entry),
    )
  }
  if (value !== null && typeof value === "object") return [value as Record<string, unknown>]
  return []
}

async function exists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

function stringOf(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined
}

function numberOf(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const list = map.get(key)
  if (list === undefined) map.set(key, [value])
  else list.push(value)
}

function unique(values: string[]): string[] {
  return [...new Set(values)].sort()
}
