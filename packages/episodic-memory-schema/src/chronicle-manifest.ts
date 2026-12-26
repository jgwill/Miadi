/**
 * The chronicle catalog — a list-of-episodes zone the app `/chronicle` surface
 * and forgewright read identically (jgwill/Miadi#506, #507).
 *
 * Filesystem-free, like the rest of this package: it observes already-collected
 * per-episode inputs (a folder name, and — when the episode is structured — its
 * observed `episode.yaml`) and assembles the manifest. The enumerator that walks
 * the chronicle root on disk and produces these inputs lives in
 * `@miadi/inquiry-weave` (`catalog.ts`); this module only shapes and validates
 * what it is handed, so the app and forgewright never fork the read-side.
 */

import { universeEpisodeNodeId } from "./universe.js"
import type {
  CompatibilityDiagnostic,
  EpisodeObservation,
  EpisodeRelation,
} from "./observation.js"
import type { CaptureManifestEntry } from "./adapters/episode-capture.js"
import type { StoryManifestEntry } from "./story-library-manifest.js"

/** The medicine-wheel parent every chronicle episode node hangs under. */
export const CHRONICLE_PARENT_NODE_ID = "chronicle:miadi-chronicle"
export const CHRONICLE_SERIES = "miadi-chronicle"

/**
 * The medicine-wheel projection id for one episode.
 * Mirrors `@miadi/inquiry-weave`'s `episodeNodeId` — the shared convention both
 * the writer and the readers key on. Keyed on the folder name, never the number
 * (numbers collide; folder names do not).
 */
export function chronicleEpisodeNodeId(name: string): string {
  return `chronicle:${name}`
}

/** One row of the chronicle catalog, as both renderers consume it. */
export interface EpisodeManifestEntry {
  /** Folder basename — the true key. */
  name: string
  /** Medicine-wheel node id, `chronicle:<name>`. */
  nodeId: string
  /** Path relative to the chronicle root, `<name>/episode.yaml`. */
  relativePath: string
  /** Episode number when parseable from the folder name; may collide. */
  number?: number
  slug?: string
  date?: string
  title?: string
  status?: string
  type?: string
  /** Lineage edges (`continues_from` / `relates_to` / `branch_of`) when structured. */
  relations: EpisodeRelation[]
  /** True when a structured `episode.yaml` was observed (vs. name-only). */
  structured: boolean
  /** The episode's cover image, vessel-relative (`episode.yaml` `cover:`). jgwill/Miadi#743. */
  cover?: string
  /**
   * Published book/story form(s) for this episode, attached by `linkStoryForms`
   * from a `StoryLibraryManifest`. Absent when the episode has no published story.
   */
  stories?: StoryManifestEntry[]
  /**
   * Capture bundles inside this episode's `captures/` folder, attached by
   * `linkEpisodeCaptures`. Absent when the episode has no captures — unlike
   * `stories`, the key is the episode folder itself, so there is no ambiguous
   * number to resolve and no way for a capture to attach to the wrong vessel.
   */
  captures?: CaptureManifestEntry[]
}

/**
 * Attach capture bundles to the episodes that hold them.
 *
 * `byFolder` is keyed on the episode's folder basename, which is the true key
 * everywhere in this manifest. An entry for a folder the manifest does not
 * carry is ignored rather than inventing an episode.
 */
export function linkEpisodeCaptures(
  episodes: readonly EpisodeManifestEntry[],
  byFolder: ReadonlyMap<string, CaptureManifestEntry[]>,
): EpisodeManifestEntry[] {
  return episodes.map((episode) => {
    const captures = byFolder.get(episode.name)
    if (captures === undefined || captures.length === 0) return episode
    return { ...episode, captures: [...captures] }
  })
}

/** What the enumerator collects per folder before manifest assembly. */
export interface ChronicleManifestEntryInput {
  name: string
  number?: number
  slug?: string
  date?: string
  /** Present when the episode carried a structured `episode.yaml`. */
  observation?: EpisodeObservation
}

export interface ChronicleManifest {
  zone: "chronicle"
  series: string
  /** Medicine-wheel parent node id all entries hang under. */
  parentNodeId: string
  generatedAt?: string
  episodes: EpisodeManifestEntry[]
  diagnostics: CompatibilityDiagnostic[]
}

export interface ObserveChronicleManifestOptions {
  series?: string
  parentNodeId?: string
  /** Whose episodes these are. Default: the first universe, whose nodes keep the form they have (jgwill/Miadi#1264). */
  universe?: { id: string | null; first: boolean }
  /** When provided, stamps `generatedAt`; omit for a deterministic manifest. */
  now?: () => Date
}

function readStringField(fields: Record<string, unknown>, key: string): string | undefined {
  const value = fields[key]
  return typeof value === "string" && value.trim() !== "" ? value : undefined
}

/**
 * Assemble a ChronicleManifest from per-episode inputs.
 *
 * Non-destructive and compatibility-first: name-only episodes (the older
 * `script.md` era) are catalogued alongside structured ones; observation
 * diagnostics are lifted and path-scoped; number collisions are reported as an
 * `info` diagnostic, never dropped. Output is ordered by folder name so the
 * manifest is stable across runs.
 */
export function observeChronicleManifest(
  inputs: readonly ChronicleManifestEntryInput[],
  options: ObserveChronicleManifestOptions = {},
): ChronicleManifest {
  const series = options.series ?? CHRONICLE_SERIES
  const universe = options.universe ?? { id: null, first: true }
  const parentNodeId = options.parentNodeId ?? (universe.first ? CHRONICLE_PARENT_NODE_ID : universeEpisodeNodeId(universe, series))
  const diagnostics: CompatibilityDiagnostic[] = []

  const episodes: EpisodeManifestEntry[] = inputs.map((input) => {
    const obs = input.observation
    const entry: EpisodeManifestEntry = {
      name: input.name,
      nodeId: universeEpisodeNodeId(universe, input.name),
      relativePath: `${input.name}/episode.yaml`,
      number: input.number,
      slug: input.slug,
      date: input.date ?? obs?.sourceMetadata.date,
      title: obs?.sourceMetadata.title,
      status: obs?.sourceMetadata.status,
      type: obs ? readStringField(obs.unmappedFields, "type") : undefined,
      relations: obs?.relations ?? [],
      structured: obs !== undefined,
    }
    const cover = obs ? readStringField(obs.unmappedFields, "cover") : undefined
    if (cover) entry.cover = cover
    if (obs) {
      for (const d of obs.diagnostics) {
        diagnostics.push({ ...d, path: d.path ?? input.name })
      }
    }
    return entry
  })

  const byNumber = new Map<number, string[]>()
  for (const e of episodes) {
    if (e.number === undefined) continue
    const names = byNumber.get(e.number) ?? []
    names.push(e.name)
    byNumber.set(e.number, names)
  }
  for (const [num, names] of byNumber) {
    if (names.length > 1) {
      diagnostics.push({
        level: "info",
        code: "chronicle.episode-number-collision",
        message: `episode number ${num} is shared by ${names.length} folders; the folder name is the key (${names.join(", ")})`,
      })
    }
  }

  episodes.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

  const manifest: ChronicleManifest = {
    zone: "chronicle",
    series,
    parentNodeId,
    episodes,
    diagnostics,
  }
  if (options.now) manifest.generatedAt = options.now().toISOString()
  return manifest
}
