/**
 * What the app answers about a feature address
 * (`miadi-feature:<owner>/<repo>/<slug>`, jgwill/medicine-wheel#195): whether
 * the owner hub holds its row, its page, and, for a reader the read tier
 * admits, what the row says it is and its stage.
 *
 * The row is the hub's `features.jsonl` (`MIADI_REPOSITORY_MAPPING_HUB`), read
 * by `findFeature` in `@miadi/relational-git-repository-mapper`. The episodes
 * that develop a feature are named twice: by the row (`episodes`) and by each
 * episode's own `episode.yaml` (`features:`); the page shows both.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { load as loadYaml } from "js-yaml"
import { readEpisodeFeatures, type EpisodeFeatureEntry } from "@miadi/episodic-memory-schema"
import { chronicleRoot } from "@/lib/chronicle-vessel"
import { findFeature, type FeatureLookup } from "@miadi/relational-git-repository-mapper"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { featurePageRoute, type ParsedFeatureUri } from "@/app/chronicle/lib/dsl"

/** The hub's answer for an address; a hub that cannot be read is a hub that holds nothing. */
export async function featureLookupOf(parsed: Pick<ParsedFeatureUri, "owner" | "repo" | "slug">): Promise<FeatureLookup> {
  try {
    return await findFeature(parsed)
  } catch {
    return { hub: { state: "unreadable", hubs: [], errors: 1, warnings: 0 } }
  }
}

export async function featureInfoOf(parsed: ParsedFeatureUri, options: { detail?: boolean } = {}): Promise<ArtefactInfo> {
  const base = { kind: "feature" as const, id: parsed.id }
  const { record } = await featureLookupOf(parsed)
  if (!record) return { ...base, exists: false }
  const { feature } = record
  return {
    ...base,
    exists: true,
    title: feature.name,
    route: featurePageRoute(parsed),
    ...(options.detail && feature.statement ? { statement: feature.statement } : {}),
    ...(options.detail && feature.stage ? { stage: feature.stage.stage } : {}),
  }
}

// ── The episodes whose manifest names a feature (episode.yaml `features:`) ──

export interface FeatureHolder {
  /** The episode's directory name. */
  episode: string
  number?: number
  relation: EpisodeFeatureEntry["relation"]
  evidence?: string[]
}

const HOLDERS_TTL_MS = 10_000
const EPISODE_FOLDER = /-episode-0*(\d+)-/
let holders: { at: number; root: string; byAddress: Map<string, FeatureHolder[]> } | null = null

/**
 * Every episode whose manifest names a feature, newest episode first. Read
 * from `$MIADI_CHRONICLE_ROOT` and kept ten seconds. The caller filters by
 * what its reader may see.
 */
export function featureHoldersOf(address: string): FeatureHolder[] {
  const root = chronicleRoot()
  if (!root) return []
  if (!holders || holders.root !== root || Date.now() - holders.at > HOLDERS_TTL_MS) {
    const byAddress = new Map<string, FeatureHolder[]>()
    let folders: string[] = []
    try {
      folders = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && EPISODE_FOLDER.test(d.name)).map((d) => d.name)
    } catch {
      folders = []
    }
    for (const folder of folders.sort().reverse()) {
      const file = join(root, folder, "episode.yaml")
      if (!existsSync(file)) continue
      try {
        const text = readFileSync(file, "utf8")
        if (!/(^|\n)features:/.test(text)) continue
        const number = Number(EPISODE_FOLDER.exec(folder)?.[1])
        for (const f of readEpisodeFeatures(loadYaml(text))) {
          const list = byAddress.get(f.feature) ?? []
          list.push({
            episode: folder,
            ...(Number.isFinite(number) ? { number } : {}),
            relation: f.relation,
            ...(f.evidence ? { evidence: f.evidence } : {}),
          })
          byAddress.set(f.feature, list)
        }
      } catch {
        // An unreadable manifest holds nothing.
      }
    }
    holders = { at: Date.now(), root, byAddress }
  }
  return holders.byAddress.get(address) ?? []
}
