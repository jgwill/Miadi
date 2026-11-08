/**
 * Lineage as a reader sees it: each relation an episode declares, pointed at
 * the folder it names when the chronicle answers with exactly one.
 *
 * `resolveLineage` works over a catalog the caller already holds.
 * `readEpisodeLineage` answers the same question for one episode without
 * building the catalog: it lists the root's folder names, reads the one
 * manifest whose edges are asked for, and reads only the manifests its edges
 * resolve to, for their titles. Over a whole chronicle the two agree.
 *
 * A number or a slug that two folders claim resolves to neither. The chronicle
 * holds such collisions, and the folder name is the key
 * (`chronicle.episode-number-collision`), so an arbitrary pick would send the
 * reader to the wrong episode. The edge keeps its raw value and lists the
 * claimants in `candidates`, so a surface can offer the choice. A path carried
 * with the relation names one folder and settles the edge.
 */

import { join } from "node:path"
import { readdir, readFile } from "node:fs/promises"
import { parse } from "yaml"
import { observeEpisodeYamlManifest, type EpisodeManifestEntry } from "@miadi/episodic-memory-schema"
import type { CatalogFs } from "./catalog.js"
import { parseEpisodeName } from "./episode.js"

/** How a relation kind reads in a sentence: "E352 continues from E351". */
export const RELATION_LABELS: Readonly<Record<string, string>> = {
  "continues-from": "continues from",
  "branch-of": "branch of",
  "related-to": "relates to",
}

/** One lineage edge, ready to render. */
export interface LineageEdgeView {
  /** The relation kind as the manifest observation names it, e.g. `continues-from`. */
  kind: string
  /** The kind as words, e.g. "continues from". */
  label: string
  /** The raw target: an episode number, a slug, a title or a path. */
  targetValue: string
  /** The folder the edge points at, when exactly one answers. */
  targetName?: string
  /** That folder's title, or its slug when its manifest names none. */
  targetTitle?: string
  /** Why the two are related, as `episode.yaml` records it (`relation:`). */
  text?: string
  /** The folders that claim the target when more than one does, by name. */
  candidates?: string[]
}

/** What resolution needs to know of each episode in the chronicle. */
export type LineageCandidate = Pick<EpisodeManifestEntry, "name" | "number" | "slug" | "title">

type Relation = EpisodeManifestEntry["relations"][number]

/** Path hints are bare folders, absolute paths or `<folder>/episode.yaml`; the last segment naming a folder wins. */
function byPath<T extends LineageCandidate>(raw: string, byName: Map<string, T>): T | undefined {
  const segments = raw.split("/").filter(Boolean)
  for (let i = segments.length - 1; i >= 0; i--) {
    const hit = byName.get(segments[i]!)
    if (hit) return hit
  }
  return undefined
}

const titleOf = (target: LineageCandidate) => target.title ?? target.slug

function index<T extends LineageCandidate>(episodes: readonly T[]) {
  const byName = new Map<string, T>()
  const byNumber = new Map<number, T[]>()
  const bySlug = new Map<string, T[]>()
  for (const episode of episodes) {
    byName.set(episode.name, episode)
    if (episode.number !== undefined) byNumber.set(episode.number, [...(byNumber.get(episode.number) ?? []), episode])
    if (episode.slug) {
      const slug = episode.slug.toLowerCase()
      bySlug.set(slug, [...(bySlug.get(slug) ?? []), episode])
    }
  }
  return { byName, byNumber, bySlug }
}

function resolveOne<T extends LineageCandidate>(relation: Relation, lookup: ReturnType<typeof index<T>>): LineageEdgeView {
  const view: LineageEdgeView = {
    kind: relation.kind,
    label: RELATION_LABELS[relation.kind] ?? relation.kind.replace(/-/g, " "),
    targetValue: relation.target.value,
  }
  const text = typeof relation.metadata?.relation === "string" ? relation.metadata.relation.trim() : ""
  if (text) view.text = text

  const hint =
    (typeof relation.metadata?.path === "string" ? relation.metadata.path : undefined) ??
    (relation.target.kind === "path" ? relation.target.value : undefined)
  const pathHit = hint ? byPath(hint, lookup.byName) : undefined
  const hits = pathHit
    ? [pathHit]
    : relation.target.kind === "episode-number"
      ? lookup.byNumber.get(Number(relation.target.value)) ?? []
      : relation.target.kind === "slug"
        ? lookup.bySlug.get(relation.target.value.toLowerCase()) ?? []
        : []

  if (hits.length === 1) {
    view.targetName = hits[0]!.name
    const title = titleOf(hits[0]!)
    if (title !== undefined) view.targetTitle = title
  } else if (hits.length > 1) {
    view.candidates = hits.map((hit) => hit.name).sort()
  }
  return view
}

/**
 * One episode's lineage edges, each pointed at the folder it names when
 * exactly one in `episodes` answers.
 */
export function resolveLineage(
  entry: Pick<EpisodeManifestEntry, "relations">,
  episodes: readonly LineageCandidate[],
): LineageEdgeView[] {
  const lookup = index(episodes)
  return entry.relations.map((relation) => resolveOne(relation, lookup))
}

const nodeFs: CatalogFs = {
  readdir: (dir) => readdir(dir, { withFileTypes: true }),
  readFile: (path) => readFile(path, "utf8"),
}

export interface ReadEpisodeLineageOptions {
  fs?: CatalogFs
}

/** A manifest's observation, or undefined when it is missing or unreadable — as the catalog treats it. */
async function observe(fs: CatalogFs, chronicleRoot: string, name: string) {
  const relativePath = `${name}/episode.yaml`
  try {
    return observeEpisodeYamlManifest(parse(await fs.readFile(join(chronicleRoot, name, "episode.yaml"))), {
      relativePath,
    })
  } catch {
    return undefined
  }
}

/**
 * One episode's lineage, resolved against the chronicle, without building the
 * catalog. Equal to `resolveLineage(entry, catalog.episodes)` for the entry
 * `buildChronicleCatalog` would produce. An episode the root does not hold has
 * no edges.
 */
export async function readEpisodeLineage(
  chronicleRoot: string,
  episode: string,
  options: ReadEpisodeLineageOptions = {},
): Promise<LineageEdgeView[]> {
  const fs = options.fs ?? nodeFs
  const shelf: LineageCandidate[] = []
  for (const entry of await fs.readdir(chronicleRoot)) {
    if (!entry.isDirectory()) continue
    const parsed = parseEpisodeName(entry.name)
    if (parsed.number === undefined) continue
    shelf.push({ name: entry.name, number: parsed.number, slug: parsed.slug })
  }
  if (!shelf.some((candidate) => candidate.name === episode)) return []

  const observation = await observe(fs, chronicleRoot, episode)
  const edges = resolveLineage({ relations: observation?.relations ?? [] }, shelf)

  const titles = new Map<string, string | undefined>()
  for (const name of new Set(edges.flatMap((edge) => (edge.targetName ? [edge.targetName] : [])))) {
    titles.set(name, (await observe(fs, chronicleRoot, name))?.sourceMetadata.title)
  }
  for (const edge of edges) {
    const title = edge.targetName ? titles.get(edge.targetName) : undefined
    if (title !== undefined) edge.targetTitle = title
  }
  return edges
}
