/**
 * What the app answers about a capability address
 * (`miadi-capability:<owner>/<repo>/<kind>/<name>`, Episode 568's Capability
 * Registry): whether the registry holds it, its page, and, for a reader the
 * read tier admits, what its files say it is and the version released.
 *
 * The rows are `@miadi/relational-git-repository-mapper`'s: read from each
 * repository's default branch at a named commit, pending until a person
 * reads them. The registry is read tier on /api/repositories/capabilities,
 * so a statement reaches only a reader that route would answer.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { load as loadYaml } from "js-yaml"
import { readEpisodeCapabilities, type EpisodeCapabilityEntry } from "@miadi/episodic-memory-schema"
import { chronicleRoot } from "@/lib/chronicle-vessel"
import { findCapability } from "@miadi/relational-git-repository-mapper"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { capabilityPageRoute, type ParsedCapabilityUri } from "@/app/chronicle/lib/dsl"

export function capabilityInfoOf(parsed: ParsedCapabilityUri, options: { detail?: boolean } = {}): ArtefactInfo {
  const base = { kind: "capability" as const, id: parsed.id }
  let record: ReturnType<typeof findCapability>
  try {
    record = findCapability(parsed)
  } catch {
    // An unreadable host file is a registry that cannot answer: the chip stays unresolved.
    record = undefined
  }
  if (!record) return { ...base, exists: false }
  const version = record.impact?.package.version
  return {
    ...base,
    exists: true,
    title: record.capability.name,
    route: capabilityPageRoute(parsed),
    ...(options.detail && record.capability.statement ? { statement: record.capability.statement } : {}),
    ...(options.detail && version ? { release: version } : {}),
  }
}

// ── The episodes that hold a capability (Episode 568, EpisodeCapabilityHolding) ──


export interface CapabilityHolder {
  /** The episode's directory name. */
  episode: string
  number?: number
  relation: EpisodeCapabilityEntry["relation"]
  version?: string
  evidence?: string[]
}

const HOLDERS_TTL_MS = 10_000
const EPISODE_FOLDER = /-episode-0*(\d+)-/
let holders: { at: number; root: string; byAddress: Map<string, CapabilityHolder[]> } | null = null

/**
 * Every holding of a capability in the chronicle's manifests, newest episode
 * first, one per episode and version. Read from `$MIADI_CHRONICLE_ROOT` and
 * kept ten seconds. The caller filters by what its reader may see.
 */
export function capabilityHoldersOf(address: string): CapabilityHolder[] {
  const root = chronicleRoot()
  if (!root) return []
  if (!holders || holders.root !== root || Date.now() - holders.at > HOLDERS_TTL_MS) {
    const byAddress = new Map<string, CapabilityHolder[]>()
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
        if (!/(^|\n)capabilities:/.test(text)) continue
        const number = Number(EPISODE_FOLDER.exec(folder)?.[1])
        for (const c of readEpisodeCapabilities(loadYaml(text))) {
          const list = byAddress.get(c.capability) ?? []
          list.push({
            episode: folder,
            ...(Number.isFinite(number) ? { number } : {}),
            relation: c.relation,
            ...(c.version ? { version: c.version } : {}),
            ...(c.evidence ? { evidence: c.evidence } : {}),
          })
          byAddress.set(c.capability, list)
        }
      } catch {
        // An unreadable manifest holds nothing.
      }
    }
    holders = { at: Date.now(), root, byAddress }
  }
  return holders.byAddress.get(address) ?? []
}
