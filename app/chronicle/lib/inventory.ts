/**
 * Episode infrastructure-inventory loader (server-only).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §7. Two layers, two truths:
 *   - SCALAR: `<episode>/services-inventory.json` in the chronicle vessel —
 *     the census written down, provenance layer, source of truth.
 *   - RELATIONAL: the medicine wheel's service nodes (infra@0.1.0 facet
 *     shape) fetched from MW_API_URL — who binds what, who holds what, métis.
 * Either layer may be absent; absence is data, never an error (the DSL's
 * graceful-degradation rule). The renderer names the modality it achieved:
 * `relational` (both), `standalone` (vessel only), `wheel-only`, or `none`.
 */

import fs from "fs"
import path from "path"
import { chronicleRoot } from "./getManifest"

export interface InventoryPort {
  port: number
  proto?: string
  bind?: string
}

export interface InventoryEntry {
  name: string
  kind?: string
  unit_or_pid?: string | number
  ports?: InventoryPort[]
  source_tree?: string
  owner_user?: string
  smdf_files?: string[]
  episode_refs?: string[]
  modality?: string
  how_it_works?: string
  verified?: boolean | string
}

export interface WheelServiceNode {
  id: string
  name: string
  description?: string
  ports: InventoryPort[]
  metisNotes: string[]
}

export interface EpisodeInventory {
  /** Episode folder name the artifact was looked up under. */
  episode: string
  artifact: {
    found: boolean
    path?: string
    generatedAt?: string
    entries: InventoryEntry[]
  }
  wheel: {
    reachable: boolean
    url: string
    nodeCount: number
    nodes: WheelServiceNode[]
  }
  modality: "relational" | "standalone" | "wheel-only" | "none"
}

const MW_DEFAULT_URL = "http://127.0.0.1:8040"

export function wheelUrl(): string {
  return process.env.MW_API_URL ?? MW_DEFAULT_URL
}

function readArtifact(episode: string): EpisodeInventory["artifact"] {
  const file = path.join(chronicleRoot(), episode, "services-inventory.json")
  try {
    const stat = fs.statSync(file)
    const raw = JSON.parse(fs.readFileSync(file, "utf-8"))
    const entries = Array.isArray(raw) ? raw : []
    return {
      found: true,
      path: file,
      generatedAt: stat.mtime.toISOString().slice(0, 10),
      entries: entries.filter((e): e is InventoryEntry => !!e && typeof e.name === "string"),
    }
  } catch {
    // Missing or unparseable census: the reference degrades, the page lives.
    return { found: false, entries: [] }
  }
}

interface RawWheelNode {
  id?: unknown
  name?: unknown
  description?: unknown
  metadata?: { kind?: unknown; facet?: { ports?: unknown; metis?: { notes?: unknown } } }
}

async function readWheel(): Promise<EpisodeInventory["wheel"]> {
  const url = wheelUrl()
  const empty = { reachable: false, url, nodeCount: 0, nodes: [] as WheelServiceNode[] }
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)
    const res = await fetch(`${url}/api/nodes`, { signal: controller.signal, cache: "no-store" })
    clearTimeout(timer)
    if (!res.ok) return empty
    const body = (await res.json()) as { nodes?: RawWheelNode[] }
    const services = (body.nodes ?? []).filter((n) => n?.metadata?.kind === "service")
    const nodes: WheelServiceNode[] = services.map((n) => ({
      id: String(n.id ?? ""),
      name: String(n.name ?? n.id ?? ""),
      description: typeof n.description === "string" ? n.description : undefined,
      ports: Array.isArray(n.metadata?.facet?.ports)
        ? (n.metadata!.facet!.ports as InventoryPort[]).filter((p) => typeof p?.port === "number")
        : [],
      metisNotes: Array.isArray(n.metadata?.facet?.metis?.notes)
        ? (n.metadata!.facet!.metis!.notes as unknown[]).filter(
            (x): x is string => typeof x === "string",
          )
        : [],
    }))
    return { reachable: true, url, nodeCount: nodes.length, nodes }
  } catch {
    // Wheel down or unreachable from this host: standalone modality, not a 500.
    return empty
  }
}

/** Load both layers for one episode. Never throws. */
export async function loadEpisodeInventory(episode: string): Promise<EpisodeInventory> {
  const [artifact, wheel] = [readArtifact(episode), await readWheel()]
  const modality = artifact.found
    ? wheel.reachable
      ? "relational"
      : "standalone"
    : wheel.reachable
      ? "wheel-only"
      : "none"
  return { episode, artifact, wheel, modality }
}
