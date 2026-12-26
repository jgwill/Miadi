/**
 * The Chronicle catalog — the root enumerator (jgwill/Miadi#506, #507).
 *
 * `buildChronicleCatalog` walks the chronicle root on disk into a
 * `ChronicleManifest` (the shared, filesystem-free read-model owned by
 * `@miadi/episodic-memory-schema`). `registerChronicleManifest` projects that
 * manifest into medicine-wheel as the `chronicle_root` parent plus one
 * `chronicle_episode` node per episode — the exact nodes the app `/chronicle`
 * surface and forgewright read.
 *
 * This module owns the *catalog of episodes*. It never imports
 * `@miadi/musical-composition-to-episode` (a single composition is a single episode's
 * concern); the dependency edge stays
 * `schema ← inquiry-weave ← musical-composition-to-episode`.
 */

import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse } from "yaml"
import {
  linkEpisodeCaptures,
  observeChronicleManifest,
  observeEpisodeYamlManifest,
  type ChronicleManifest,
  type ChronicleManifestEntryInput,
  type CompatibilityDiagnostic,
} from "@miadi/episodic-memory-schema"
import { buildEpisodeCaptureIndex } from "./captures.js"
import { parseEpisodeName } from "./episode.js"
import {
  registerChronicleRootNode,
  registerEpisodeNode,
  type EpisodeNodeOutcome,
} from "./episode-node.js"

const EPISODE_YAML = "episode.yaml"

/** Minimal, injectable filesystem seam — mirrors the transport seams elsewhere. */
export interface CatalogFs {
  readdir: (dir: string) => Promise<Array<{ name: string; isDirectory: () => boolean }>>
  readFile: (path: string) => Promise<string>
}

const nodeFs: CatalogFs = {
  readdir: (dir) => readdir(dir, { withFileTypes: true }),
  readFile: (path) => readFile(path, "utf8"),
}

export interface BuildCatalogOptions {
  series?: string
  /** Whose episodes these are. Default: the first universe. */
  universe?: { id: string | null; first: boolean }
  fs?: CatalogFs
  /** When provided, stamps the manifest's `generatedAt`. */
  now?: () => Date
  /**
   * Also walk each episode's `captures/` folder and attach its bundles.
   * Opt-in: a caller listing episode titles should not pay for a walk into
   * folders it will not read.
   */
  captures?: boolean
}

/**
 * Walk the chronicle root into a ChronicleManifest. Read-only, non-destructive.
 *
 * A directory is an episode when its name yields an episode number
 * (`YYYY-MM-DD-episode-NNN-slug` or any `episode-NNN`). Episodes without a
 * structured `episode.yaml` (the older `script.md` era) are still catalogued,
 * as name-only entries — the manifest tolerates both metadata eras.
 *
 * An episode.yaml that is *present but unreadable* (malformed YAML, permissions)
 * is a different fact from one that was never written: the episode still
 * catalogues by name, and a `chronicle.episode-yaml-unreadable` warning names
 * the file. Degrading to name-only in silence loses a title and a whole lineage
 * block with no trace — measured on episode 311, whose goal scalar had a key
 * spliced into it.
 */
export async function buildChronicleCatalog(
  chronicleRoot: string,
  options: BuildCatalogOptions = {},
): Promise<ChronicleManifest> {
  const fs = options.fs ?? nodeFs
  const entries = await fs.readdir(chronicleRoot)
  const inputs: ChronicleManifestEntryInput[] = []
  const readDiagnostics: CompatibilityDiagnostic[] = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const parsed = parseEpisodeName(entry.name)
    if (parsed.number === undefined) continue

    const relativePath = `${entry.name}/${EPISODE_YAML}`
    let observation: ChronicleManifestEntryInput["observation"]
    try {
      const raw = await fs.readFile(join(chronicleRoot, entry.name, EPISODE_YAML))
      observation = observeEpisodeYamlManifest(parse(raw), { relativePath })
    } catch (error) {
      observation = undefined
      // A missing episode.yaml is the older era, not a fault. Anything else is.
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        readDiagnostics.push({
          level: "warning",
          code: "chronicle.episode-yaml-unreadable",
          message: `episode.yaml is present but could not be observed (${String((error as Error).message).split("\n")[0]}); the episode is catalogued by name only, so its title, status and lineage are absent`,
          path: relativePath,
        })
      }
    }

    inputs.push({
      name: entry.name,
      number: parsed.number,
      slug: parsed.slug,
      date: parsed.date,
      observation,
    })
  }

  const manifest = observeChronicleManifest(inputs, { series: options.series, universe: options.universe, now: options.now })

  // Capture bundles are attached the way story forms are: enumerated here,
  // shaped by the schema, keyed on the episode folder. Opt-in, because a
  // caller listing episode titles should not pay for a walk into every
  // captures/ folder it will not read.
  const withCaptures = options.captures === true
    ? {
        ...manifest,
        episodes: linkEpisodeCaptures(
          manifest.episodes,
          await buildEpisodeCaptureIndex(chronicleRoot, { diagnostics: readDiagnostics }),
        ),
      }
    : manifest

  if (readDiagnostics.length === 0) return withCaptures
  return { ...withCaptures, diagnostics: [...withCaptures.diagnostics, ...readDiagnostics] }
}

export interface RegisterChronicleManifestOptions {
  fetchImpl?: typeof fetch
  /** Register only these folder names (else every episode in the manifest). */
  only?: readonly string[]
}

export interface RegisterChronicleManifestResult {
  mwUrl: string
  root: EpisodeNodeOutcome
  episodes: EpisodeNodeOutcome[]
  registered: number
  alreadyRegistered: number
  pending: number
}

function episodeCardName(episode: ChronicleManifest["episodes"][number]): string {
  const label = episode.number !== undefined ? `Episode ${episode.number}` : episode.name
  return episode.title ? `${label} — ${episode.title}` : label
}

/**
 * Project a manifest into medicine-wheel: the `chronicle_root` parent, then one
 * `chronicle_episode` node per episode. Each registration preflights and never
 * overwrites, so re-running is safe. Fail-open — a node that cannot reach the
 * wheel is reported `pending`, never thrown.
 */
export async function registerChronicleManifest(
  mwUrl: string,
  manifest: ChronicleManifest,
  options: RegisterChronicleManifestOptions = {},
): Promise<RegisterChronicleManifestResult> {
  const only = options.only ? new Set(options.only) : undefined

  const root = await registerChronicleRootNode(
    mwUrl,
    { episodeCount: manifest.episodes.length },
    { fetchImpl: options.fetchImpl },
  )

  const episodes: EpisodeNodeOutcome[] = []
  for (const episode of manifest.episodes) {
    if (only && !only.has(episode.name)) continue
    const description = [episode.date, episode.status].filter(Boolean).join(" · ")
    episodes.push(
      await registerEpisodeNode(
        mwUrl,
        { episodeName: episode.name, name: episodeCardName(episode), description },
        { fetchImpl: options.fetchImpl },
      ),
    )
  }

  const count = (state: EpisodeNodeOutcome["state"]) =>
    episodes.filter((e) => e.state === state).length

  return {
    mwUrl,
    root,
    episodes,
    registered: count("registered"),
    alreadyRegistered: count("already-registered"),
    pending: count("pending"),
  }
}
