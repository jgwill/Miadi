/**
 * What a reader may know about an artefact address: a notebook, a prototype,
 * a decomposition, a tracing resource (`miadi-notebook:`, `miadi-prototype:`,
 * `miadi-pde:`, `miadi-tracing:`)
 * or a spec (`rise://`), read from the wheel node behind it and from this
 * host's checkouts (jgwill/Miadi#769). Server-only.
 *
 * The answer names the holder episode and a title, and never an editing
 * address, a provider project id or a host path. The open door is what the
 * reader follows; this module says where it lands.
 */

import {
  artefactNodeId,
  canonicalArtefactRef,
  canonicalRiseRef,
  riseGithubUrl,
  riseNodeId,
  type ParsedArtefactUri,
  type ParsedRiseUri,
} from "@miadi/inquiry-weave/references"
import { resolveDoorContext } from "@miadi/inquiry-weave"
import { notebookUrl, pdeTitleOf, readEpisodePdes } from "@miadi/episodic-memory-schema"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { load as loadYaml } from "js-yaml"
import { getFsDecomposition } from "@/lib/pde/fs-store"
import { chronicleRoot } from "./getManifest"

const EPISODE_NUMBER = /-episode-0*(\d+)(?:-|$)/

function episodeOf(folder: unknown): { name: string; number?: number } | undefined {
  if (typeof folder !== "string" || !folder) return undefined
  const m = EPISODE_NUMBER.exec(folder)
  return { name: folder, ...(m ? { number: Number(m[1]) } : {}) }
}

async function readNode(id: string): Promise<{ name?: string; metadata?: Record<string, unknown> } | null> {
  const wheelUrl = resolveDoorContext({ chronicleRoot: chronicleRoot() }).wheelUrl
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 4_000)
    const response = await fetch(`${wheelUrl.replace(/\/+$/, "")}/api/nodes/${encodeURIComponent(id)}`, { headers: { accept: "application/json" }, signal: controller.signal, cache: "no-store" })
    clearTimeout(timer)
    if (!response.ok) return null
    const body = (await response.json()) as { node?: { name?: string; metadata?: Record<string, unknown> } } | null
    return body?.node ?? null
  } catch {
    // An unreachable wheel names nothing; the chip renders unresolved.
    return null
  }
}

// ── Decompositions (jgwill/Miadi#778) ──────────────────────────────────────

const DECLARED_TTL_MS = 10_000
let declared: { at: number; byUuid: Map<string, string> } | null = null

/** The episode whose `pdes:` (or `root_pde:`) names a uuid: a PDE kept in a repository has no episode folder of its own. */
function declaringEpisode(uuid: string): string | undefined {
  if (!declared || Date.now() - declared.at > DECLARED_TTL_MS) {
    const byUuid = new Map<string, string>()
    const root = chronicleRoot()
    let folders: string[] = []
    try {
      folders = readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && EPISODE_NUMBER.test(d.name)).map((d) => d.name)
    } catch {
      folders = []
    }
    for (const folder of folders) {
      const file = join(root, folder, "episode.yaml")
      if (!existsSync(file)) continue
      try {
        const text = readFileSync(file, "utf8")
        if (!/(^|\n)(pdes|root_pde):|miadi-pde:/.test(text)) continue
        for (const entry of readEpisodePdes(loadYaml(text))) if (!byUuid.has(entry.uuid)) byUuid.set(entry.uuid, folder)
      } catch {
        // An unreadable manifest declares nothing.
      }
    }
    declared = { at: Date.now(), byUuid }
  }
  return declared.byUuid.get(uuid)
}

/** The PDE on this host's disk and the episode holding it: by folder first, by declaration otherwise. */
async function pdeOf(uuid: string): Promise<{ title?: string; holder?: string; onDisk: boolean }> {
  const found = await getFsDecomposition(uuid).catch(() => null)
  const title = found ? pdeTitleOf(found.event.decomposition) : undefined
  const holder = found?.episode ?? declaringEpisode(uuid)
  return { onDisk: found !== null, ...(title ? { title } : {}), ...(holder ? { holder } : {}) }
}

const titleOf = (name: unknown): string | undefined => (typeof name === "string" ? name.replace(/^(?:Notebook|Prototype|Trace|Prompt|Session|Dataset|Score config|Spec) — /, "") : undefined)

/**
 * The info behind an artefact address. `visible` is the set of episode folders
 * the viewer may see: an artefact held by an episode outside it does not
 * resolve for that viewer (jgwill/Miadi#712). A decomposition's title is
 * answered only when `signedIn` (jgwill/Miadi#778).
 */
export async function artefactInfoOf(parsed: ParsedArtefactUri, visible: ReadonlySet<string> | null, options: { signedIn?: boolean } = {}): Promise<ArtefactInfo> {
  if (parsed.kind === "pde") {
    // A decomposition's title is for signed-in readers; a visitor learns that it exists and where (Guillaume, 2026-10-14).
    const route = `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}`
    const pde = await pdeOf(parsed.id)
    const holder = episodeOf(pde.holder)
    if (holder && visible !== null && !visible.has(holder.name)) return { kind: "pde", id: parsed.id, route, exists: false }
    return { kind: "pde", id: parsed.id, route, exists: pde.onDisk || holder !== undefined, ...(pde.title && options.signedIn ? { title: pde.title } : {}), ...(holder ? { episode: holder } : {}) }
  }
  const node = await readNode(artefactNodeId(parsed))
  const holder = episodeOf(node?.metadata?.episode_path)
  const hidden = holder !== undefined && visible !== null && !visible.has(holder.name)
  const base = { kind: parsed.kind, id: parsed.id, route: `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}` }
  if (hidden) return { ...base, exists: false }
  const title = titleOf(node?.name)
  // A notebook opens by its id alone; a prototype and a tracing resource open through what the node holds.
  const exists = parsed.kind === "notebook" ? true : node !== null
  return {
    ...base,
    exists,
    ...(title ? { title } : {}),
    ...(holder ? { episode: holder } : {}),
    ...(parsed.tracing ? { resource: parsed.tracing.resource, domain: parsed.tracing.domain, ...(parsed.tracing.version !== undefined ? { version: parsed.tracing.version } : {}) } : {}),
  }
}

/** The info behind a spec address: the node when an episode holds it; the address resolves on GitHub regardless. */
export async function riseInfoOf(parsed: ParsedRiseUri, visible: ReadonlySet<string> | null): Promise<ArtefactInfo> {
  const node = await readNode(riseNodeId(parsed))
  const holder = episodeOf(node?.metadata?.episode_path)
  const hidden = holder !== undefined && visible !== null && !visible.has(holder.name)
  const title = (typeof node?.metadata?.title === "string" ? (node.metadata.title as string) : undefined) ?? titleOf(node?.name)
  return {
    kind: "rise",
    id: `${parsed.owner}/${parsed.repo}/${parsed.path}`,
    exists: true,
    route: `/api/chronicle/open?uri=${encodeURIComponent(canonicalRiseRef(parsed.owner, parsed.repo, parsed.path, parsed.commit))}`,
    ...(title && !hidden ? { title } : {}),
    ...(holder && !hidden ? { episode: holder } : {}),
  }
}

/** Where the open door sends a reader for an artefact address, or null when nothing can be opened. */
export async function artefactOpenLocation(parsed: ParsedArtefactUri, visible: ReadonlySet<string> | null): Promise<string | null> {
  if (parsed.kind === "notebook") return notebookUrl(parsed.id)
  if (parsed.kind === "pde") {
    const pde = await pdeOf(parsed.id)
    if (pde.holder && visible !== null && !visible.has(pde.holder)) return null
    if (pde.onDisk) return `/pde/${encodeURIComponent(parsed.id)}`
    return pde.holder ? `/chronicle/${encodeURIComponent(pde.holder)}#pdes` : null
  }
  const node = await readNode(artefactNodeId(parsed))
  if (!node) return null
  const holder = episodeOf(node.metadata?.episode_path)
  if (holder && visible !== null && !visible.has(holder.name)) return null
  if (parsed.kind === "prototype") {
    const url = node.metadata?.public_url
    if (typeof url === "string" && /^https:\/\//.test(url)) return url
  }
  return holder ? `/chronicle/${encodeURIComponent(holder.name)}#${parsed.kind === "prototype" ? "prototypes" : "tracing"}` : null
}

/**
 * Where the open door sends a reader for a spec: the episode room's file door
 * when the spec lives in the chronicle vessel, GitHub otherwise (the chronicle
 * index when the repository has no GitHub page). This host's checkout is for
 * terminals, never a browser.
 */
export function riseOpenLocation(parsed: ParsedRiseUri): string {
  if (parsed.owner === "jgwill" && parsed.repo === "episodes") {
    const m = /^miadi-chronicle\/([^/]+)\/(.+)$/.exec(parsed.path)
    if (m) return `/chronicle/${encodeURIComponent(m[1]!)}?file=${encodeURIComponent(m[2]!)}`
  }
  return riseGithubUrl(parsed) ?? "/chronicle"
}

